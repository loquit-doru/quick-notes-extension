import { test, expect, createNoteViaUi, popupUrl } from '../helpers/extension-playwright.js';

test('system theme follows the OS, manual theme and compact density survive reload', async ({ popupPage: p }) => {
  await p.emulateMedia({ colorScheme: 'dark' });
  await p.locator('#settingsBtn').click();
  await p.locator('#themeSelect').selectOption('auto', { timeout: 3000 });
  await p.locator('#densitySelect').selectOption('compact');
  await expect(p.locator('body')).toHaveAttribute('data-theme', 'dark');
  await p.emulateMedia({ colorScheme: 'light' });
  await expect(p.locator('body')).toHaveAttribute('data-theme', 'light');
  await p.locator('#themeSelect').selectOption('dark');
  await p.locator('#closeSettingsBtn').click();
  await p.reload();
  await expect(p.locator('body')).toHaveAttribute('data-density', 'compact');
  await expect(p.locator('body')).toHaveAttribute('data-theme', 'dark');
});

test('focus mode, progress and note color survive editing without duplicate previews', async ({ popupPage: p }) => {
  await p.locator('#newNoteBtn').click();
  await p.locator('#noteTitleInput').fill('Budget & review');
  await p.locator('#noteContentEditor').fill('Budget & review');
  await expect(p.locator('#noteColor')).toBeHidden();
  await p.getByRole('radio', { name: 'Mint' }).click({ timeout: 3000 });
  await expect(p.getByRole('radio', { name: 'Mint' })).toHaveAttribute('aria-checked', 'true');
  await p.getByRole('radio', { name: 'Mint' }).press('ArrowRight');
  await expect(p.getByRole('radio', { name: 'Amber' })).toHaveAttribute('aria-checked', 'true');
  await expect(p.getByRole('radio', { name: 'Amber' })).toBeFocused();
  await p.getByRole('radio', { name: 'Mint' }).click();
  await p.locator('#addTaskBtn').click();
  await p.locator('.task-text').fill('First');
  await p.locator('#taskList input[type=checkbox]').check();
  await expect(p.locator('#taskMeter')).toHaveJSProperty('value', 1);
  await p.locator('#focusBtn').click();
  await expect(p.locator('.toolbar')).toBeHidden();
  await expect(p.locator('#noteContentEditor')).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.locator('.toolbar')).toBeVisible();
  await p.keyboard.press('Control+Enter');
  await expect(p.locator('.note-card')).toHaveAttribute('data-color', 'mint');
  await expect(p.locator('.note-card-preview')).toBeHidden();
  await expect(p.locator('.note-card progress')).toHaveJSProperty('value', 1);
  await p.reload();
  await p.locator('.note-card-title').click();
  await expect(p.getByRole('radio', { name: 'Mint' })).toHaveAttribute('aria-checked', 'true');
  await expect(p.locator('#noteContentEditor')).toHaveText('Budget & review');
  await p.getByRole('radio', { name: 'No color' }).click();
  await p.locator('#backBtn').click();
  await expect(p.locator('.note-card')).toHaveAttribute('data-color', '');
});

test('JSON import keeps known colors and ignores unrecognized values', async ({ popupPage: p }) => {
  const data = await p.evaluate(async () => {
    const db = await import('/storage/db.js');
    await db.importNotes(JSON.stringify([
      { title: 'Color', color: 'iris' },
      { title: 'Old note' },
      { title: 'Unknown', color: 'unexpected' }
    ]));
    return JSON.parse(await db.exportNotes('json')).map(n => [n.title, n.color]);
  });
  expect(data.sort()).toEqual([['Color', 'iris'], ['Old note', ''], ['Unknown', '']]);
});

test('quick trash respects a note being edited in another window', async ({ popupPage: p, extensionContext, extensionId }) => {
  await createNoteViaUi(p, { title: 'Editing' });
  const panel = await extensionContext.newPage();
  try {
    await panel.goto(popupUrl(extensionId) + '?panel=1');
    await panel.locator('.note-card-title').click();
    await expect(panel.locator('#noteTitleInput')).toHaveValue('Editing');
    await p.locator('.note-card').hover();
    await p.locator('.quick-trash').click();
    await expect(p.locator('.toast-msg')).toContainText('open in another');
    await expect(p.locator('.note-card-title')).toHaveText('Editing');
  } finally {
    await panel.close();
  }
});

test('search shows a useful empty state and the toolbar stays below the text', async ({ popupPage: p }) => {
  await p.locator('#searchInput').fill('Missing');
  await expect(p.locator('#emptyStateText')).toHaveText('No matching notes');
  await p.locator('#clearSearch').click();
  await expect(p.locator('#emptyStateText')).toHaveText('Capture your first thought');
  await p.locator('.header #newNoteBtn').click();
  await p.locator('#noteContentEditor').fill('Paragraph\n'.repeat(100));
  const controls = await p.locator('.toolbar').boundingBox();
  expect(controls!.y).toBeGreaterThan(300);
  expect(controls!.y + controls!.height).toBeLessThan(520);
  await p.locator('#focusBtn').click();
  await p.keyboard.press('Control+Enter');
  await expect(p.locator('.note-card-title')).toHaveText('Paragraph');
});

test('quick actions pin, unpin, move to trash and undo', async ({ popupPage: p }) => {
  await createNoteViaUi(p, { title: 'Quick actions' });
  const card = p.locator('.note-card');
  await card.hover();
  await card.locator('.quick-pin').click({ timeout: 3000 });
  await expect(card).toHaveClass(/pinned/);
  await card.locator('.quick-pin').click();
  await expect(card).not.toHaveClass(/pinned/);
  await card.locator('.quick-trash').click();
  await expect(card).toHaveCount(0);
  await p.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(card).toHaveCount(1);
});

test('narrow side panel fits list and editor with reduced motion', async ({ popupPage: p, extensionId }) => {
  await p.setViewportSize({ width: 280, height: 610 });
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(popupUrl(extensionId) + '?panel=1');
  await expect(p.locator('#emptyState svg')).toBeVisible({ timeout: 3000 });
  const overflow = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth ||
    [...document.querySelectorAll('.header, .editor-header, .toolbar, .note-folder-row, .main')]
      .some(el => el.scrollWidth > el.clientWidth + 1));
  expect(await overflow()).toBe(false);
  await p.locator('#newNoteBtn').click();
  await expect(p.locator('.toolbar')).toBeVisible();
  expect(await overflow()).toBe(false);
  await expect(p.locator('#backBtn')).toHaveCSS('transition-duration', '0s');
});
