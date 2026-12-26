import { test, expect, expireTrial, popupUrl, seedChromeStorage, seedNotes, waitForPopupReady } from '../helpers/extension-playwright.js';

test('Quick Add accepts input while the only license check is pending', async ({ popupPage: p }) => {
  let checks = 0;
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  await p.route('**/check?*', async route => {
    checks++;
    await delayed;
    await route.fulfill({ json: { isPro: false }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await seedChromeStorage(p, { proUnlocked: false, settings: { quickAddMode: true, includeContext: false } });
  try {
    await p.reload();
    await expect(p.locator('#noteTitleInput')).toBeFocused();
    await p.locator('#noteTitleInput').fill('Before payment response');
    await expect.poll(() => checks).toBe(1);
  } finally {
    release();
  }
  await p.keyboard.press('Control+Enter');
  await expect(p.locator('.note-card-title')).toContainText('Before payment response');
  await p.waitForTimeout(300);
  expect(checks).toBe(1);
});

test('worker backs up unfinished edits after all popup pages close and preserves the last snapshot', async ({ popupPage: p, extensionId }) => {
  await p.locator('#newNoteBtn').click();
  await p.locator('#noteTitleInput').fill('Worker save');
  await p.locator('#noteContentEditor').fill('Last keystroke');
  await p.goto('chrome-extension://' + extensionId + '/privacy.html');
  await expect.poll(() => p.evaluate(async () => {
    const { notesBackupSnapshot } = await chrome.storage.local.get('notesBackupSnapshot');
    return notesBackupSnapshot ? JSON.parse(notesBackupSnapshot).notes[0]?.content : null;
  }), { timeout: 9000 }).toBe('Last keystroke');
  await p.evaluate(async () => {
    const db = await import('/storage/db.js');
    const [note] = await db.getAllNotes();
    await db.permanentDeleteNote(note.id);
    const backup = await import('/storage/backup.js');
    await backup.runAutoBackup();
  });
  await p.goto(popupUrl(extensionId));
  await waitForPopupReady(p);
  await p.locator('#settingsBtn').click();
  await expect(p.locator('#settingsModal')).toBeVisible();
  await expect(p.locator('#restoreLocalBackupBtn')).toBeVisible();
  // Restoring replaces notes, so it now uses the same two-step confirm as the
  // other destructive actions: the first click only arms it. A native dialog
  // could not be translated and can close a side panel out from under the user.
  const restore = p.locator('#restoreLocalBackupBtn');
  await restore.click();
  await expect(restore).toHaveClass(/btn-confirming/);
  await expect(p.locator('.note-card-preview')).toHaveCount(0);
  await restore.click();
  await expect(p.locator('.note-card-preview')).toHaveText('Last keystroke');
});

test('selection capture escapes markup, respects context preferences and targets a Pro folder', async ({ popupPage: p }) => {
  const result = await p.evaluate(async () => {
    const { saveSelection, selectionMenu } = await import('/shared/capture.js');
    const menu = await selectionMenu();
    const info = { selectionText: 'A <b>selection</b> & more', menuItemId: 'capture-folder:work', pageUrl: 'https://example.org/a' };
    const a = await saveSelection(info, { title: 'Source' });
    await chrome.storage.local.set({ settings: { includeContext: false } });
    const b = await saveSelection({ ...info, menuItemId: 'save-selection' }, {});
    return { a, b, menu };
  });
  expect(result.menu.some(m => m.id === 'capture-folder:work')).toBe(true);
  expect(result.a).toMatchObject({ content: 'A &lt;b&gt;selection&lt;/b&gt; &amp; more', reviewStatus: 'new',
    folderId: 'work', contextUrl: 'https://example.org/a', contextTitle: 'Source' });
  expect(result.b).toMatchObject({ folderId: null, contextUrl: null });
  await p.reload();
  await p.locator('#tab-inbox').click();
  await expect(p.locator('.note-card')).toHaveCount(2);
});

test('single-line selection keeps literal characters in preview and copy', async ({ popupPage: p }) => {
  const text = 'Ședință & buget <b>test</b> &amp;';
  await p.evaluate(async selectionText => {
    const { saveSelection, SAVE_SELECTION } = await import('/shared/capture.js');
    const note = await saveSelection({ selectionText, menuItemId: SAVE_SELECTION }, {});
    // A matching title suppresses the preview. Exercise the visible preview with a distinct title.
    const db = await import('/storage/db.js');
    await db.updateNote(note.id, { title: 'Selection' });
  }, text);
  await p.reload();
  const card = p.locator('.note-card');
  await expect(card).toHaveCount(1);
  await p.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: async (value: string) => { (window as any).copiedNote = value; }
    });
  });
  await card.hover();
  await card.locator('.btn-copy-note').click();
  await expect.poll(() => p.evaluate(() => (window as any).copiedNote)).toBeDefined();
  expect({
    preview: await card.locator('.note-card-preview').innerText(),
    copied: await p.evaluate(() => (window as any).copiedNote)
  }).toEqual({ preview: text, copied: `Selection\n\n${text}` });
});

test('capture menu follows new folders and hides them behind a PIN', async ({ popupPage: p }) => {
  const folder = await p.evaluate(async () => {
    const db = await import('/storage/db.js');
    const { saveSelection, selectionMenu } = await import('/shared/capture.js');
    const f = await db.createFolder('Research');
    const item = (await selectionMenu()).find(i => i.id === 'capture-folder:' + f.id);
    await saveSelection({ menuItemId: item.id, selectionText: 'New idea' });
    return f;
  });
  await p.reload();
  await p.locator('[data-folder-id="' + folder.id + '"]').click();
  await expect(p.locator('.note-card-title')).toContainText('New idea');
  await p.evaluate(() => chrome.storage.local.set({ pinHash: 'test-only' }));
  await expect(p.locator('#lockScreen')).toBeVisible();
  expect(await p.evaluate(async () => (await import('/shared/capture.js')).selectionMenu())).toHaveLength(1);
});

test('history follows a note through trash and is purged on permanent deletion', async ({ popupPage: p }) => {
  const result = await p.evaluate(async () => {
    const db = await import('/storage/db.js');
    const { id } = await db.createNote('First', 'Design');
    await db.updateNote(id, { content: 'Second' }, { clearDraft: true });
    await db.deleteNote(id);
    await db.restoreFromTrash(id);
    const restored = await db.getHistory(id);
    await db.deleteNote(id);
    await db.emptyTrash();
    return { restored, after: await db.getHistory(id) };
  });
  expect(result.restored).toMatchObject([{ content: 'First' }]);
  expect(result.after).toHaveLength(0);
});

test('free capture has no folder submenu and cannot exceed ten active notes', async ({ popupPage: p }) => {
  await expireTrial(p);
  await seedNotes(p, Array.from({ length: 9 }, (_, i) => ({ id: 'n' + i, title: 'Note ' + i })));
  const result = await p.evaluate(async () => {
    const { saveSelection, selectionMenu } = await import('/shared/capture.js');
    const info = { selectionText: 'Free note', menuItemId: 'save-selection' };
    const saved = await Promise.allSettled([saveSelection(info), saveSelection(info)]);
    return { menu: await selectionMenu(), saved: saved.map(s => s.status) };
  });
  expect(result.menu).toHaveLength(1);
  expect(result.saved.sort()).toEqual(['fulfilled', 'rejected']);
});

test('side panel updates live and prevents simultaneous edits', async ({ popupPage: p, extensionContext, extensionId }) => {
  const panel = await extensionContext.newPage();
  try {
    await panel.setViewportSize({ width: 320, height: 780 });
    await panel.goto(popupUrl(extensionId) + '?panel=1');
    await waitForPopupReady(panel);
    await expect(panel.locator('#panelBtn')).toBeHidden();
    await expect(p.locator('#panelBtn')).toBeVisible();
    await p.locator('#newNoteBtn').click();
    await p.locator('#noteTitleInput').fill('Panel sync');
    await p.keyboard.press('Control+Enter');
    await expect(panel.locator('.note-card-title')).toContainText('Panel sync');
    await panel.locator('.note-card-title').click();
    await expect(panel.locator('#noteTitleInput')).toHaveValue('Panel sync');
    await p.locator('.note-card-title').click();
    await expect(p.locator('#copyToast')).toContainText('another Quick Notes window');
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await panel.locator('#noteContentEditor').fill('From panel');
    await panel.keyboard.press('Control+Enter');
    await expect(p.locator('.note-card-preview')).toHaveText('From panel');
  } finally {
    await panel.close();
  }
});

test('tasks survive editing, search, JSON and Markdown export, history and restoration', async ({ popupPage: p }) => {
  await p.locator('#newNoteBtn').click();
  await p.locator('#noteTitleInput').fill('Weekly chores');
  await p.locator('#addTaskBtn').click();
  await p.locator('.task-text').first().fill('Groceries');
  await p.locator('.task-text').first().press('Enter');
  await p.locator('.task-text').last().fill('Laundry');
  await p.locator('.task-row [type=checkbox]').first().check();
  await p.keyboard.press('Control+Enter');
  await expect(p.locator('.task-count')).toHaveText('1/2 tasks done');
  await p.reload();
  await p.locator('#searchInput').fill('laundry');
  await expect(p.locator('.task-count')).toHaveText('1/2 tasks done');
  const data = await p.evaluate(async () => {
    const db = await import('/storage/db.js');
    return [await db.exportNotes('json'), await db.exportNotes('md'), await db.exportNotes('txt')];
  });
  expect(JSON.parse(data[0])[0].tasks).toEqual([{ text: 'Groceries', done: true }, { text: 'Laundry', done: false }]);
  for (const text of data.slice(1)) expect(text).toContain('- [x] Groceries\n- [ ] Laundry');
  await p.locator('.note-card-title').click();
  await p.locator('.task-row button').last().click();
  await p.locator('#noteTitleInput').fill('New name');
  await p.locator('#historyBtn').click();
  await expect(p.locator('.version').first()).toContainText('Weekly chores');
  await p.locator('.version button').first().click();
  await expect(p.locator('#noteTitleInput')).toHaveValue('Weekly chores');
  await expect(p.locator('#taskProgress')).toHaveText('1 of 2 done');
  await p.locator('#historyBtn').click();
  await expect(p.locator('.version').first()).toContainText('New name');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+Enter');
  await expect(p.locator('.task-count')).toHaveText('1/2 tasks done');
});

test('reminders use local time and exports/imports preserve lines and safe URLs', async ({ popupPage: p }) => {
  await p.locator('#newNoteBtn').click();
  await p.locator('#noteTitleInput').fill('Fresh title');
  await p.locator('#reminderBtn').click();
  await p.locator('.reminder-quick-btn[data-minutes="15"]').click();
  const value = await p.locator('#reminderDateTime').inputValue();
  const deltaMin = await p.evaluate((v) => (new Date(v).getTime() - Date.now()) / 60000, value);
  expect(deltaMin).toBeGreaterThan(13);
  expect(deltaMin).toBeLessThan(16);
  await p.locator('#setReminderBtn').click();
  await expect(p.locator('#reminderBar')).toBeVisible();
  await p.keyboard.press('Control+Enter');

  const check = await p.evaluate(async () => {
    const db = await import('/storage/db.js');
    const created = await db.createNote('Line one<br>Line two<div>Line three</div>', 'Multiline');
    const md = await db.exportNotes('md');
    const txt = await db.exportNotes('txt');
    await db.importNotes(JSON.stringify([
      { id: 'imp-bad', title: 'Bad', content: 'x', contextUrl: 'javascript:alert(1)' },
      { id: 'imp-ok', title: 'Ok', content: 'y', contextUrl: 'https://example.com/a' }
    ]));
    return {
      md, txt,
      bad: (await db.getNote('imp-bad')).contextUrl,
      ok: (await db.getNote('imp-ok')).contextUrl,
      reminder: (await db.getNote(created.id)) ? undefined : null
    };
  });
  expect(check.md).toContain('Line one\nLine two\nLine three');
  expect(check.txt).toContain('Line one\nLine two\nLine three');
  expect(check.bad).toBeNull();
  expect(check.ok).toBe('https://example.com/a');
});
