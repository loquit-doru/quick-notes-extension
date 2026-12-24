import {
  test,
  expect,
  popupUrl,
  readStoredNoteByTitle,
  seedNotes,
  waitForPopupReady
} from '../helpers/extension-playwright.js';

test('closing the popup immediately keeps the latest title and body', async ({
  popupPage, extensionContext, extensionId
}) => {
  // Use a separate page so the fixture can still check its own console on teardown.
  const editor = await extensionContext.newPage();
  await editor.goto(popupUrl(extensionId));
  await waitForPopupReady(editor);
  await editor.locator('#newNoteBtn').click();
  await editor.locator('#noteTitleInput').fill('Rapid edit');
  await editor.locator('#noteContentEditor').fill('First version');
  await editor.locator('#noteContentEditor').fill('Last version');
  await editor.close();

  await popupPage.reload();
  await waitForPopupReady(popupPage);
  await expect(popupPage.locator('.note-card-preview')).toHaveText('Last version');
  expect(await readStoredNoteByTitle(popupPage, 'Rapid edit')).toMatchObject({
    content: 'Last version'
  });
});

test('Ctrl+Enter refreshes the list with the committed edit', async ({ popupPage }) => {
  await popupPage.locator('#newNoteBtn').click();
  await popupPage.locator('#noteTitleInput').fill('Instant save');
  await popupPage.locator('#noteContentEditor').fill('Visible immediately');
  await popupPage.keyboard.press('Control+Enter');

  await expect(popupPage.locator('#listView')).toBeVisible();
  await expect(popupPage.locator('.note-card-title')).toContainText('Instant save');
  await expect(popupPage.locator('.note-card-preview')).toHaveText('Visible immediately');
});

test('Back keeps the link and cannot replay a stale draft on another note', async ({ popupPage }) => {
  await seedNotes(popupPage, [{
    id: 'existing', title: 'Original', content: 'Old text', folderId: 'work',
    contextUrl: 'https://example.org/', contextTitle: 'Example'
  }]);
  await popupPage.reload();
  await popupPage.locator('.note-card-title').click();
  await popupPage.locator('#noteContentEditor').fill('Revised text');
  await popupPage.locator('#backBtn').click();
  await expect(popupPage.locator('.note-card-preview')).toHaveText('Revised text');
  await popupPage.locator('#newNoteBtn').click();
  await popupPage.locator('#noteTitleInput').fill('Second note');
  await popupPage.keyboard.press('Escape');
  await expect(popupPage.locator('.note-card')).toHaveCount(2);
  expect(await readStoredNoteByTitle(popupPage, 'Original')).toMatchObject({
    content: 'Revised text', folderId: 'work', contextUrl: 'https://example.org/'
  });
  expect(await readStoredNoteByTitle(popupPage, 'Second note')).toMatchObject({ content: '' });
  const drafts = await popupPage.evaluate(async () => {
    const storage = await import('/storage/db.js');
    return storage.getEditorDrafts();
  });
  expect(drafts).toEqual([]);
});

test('removing page context clears all three fields after autosave', async ({ popupPage }) => {
  await seedNotes(popupPage, [{
    id: 'linked', title: 'Linked note', content: 'Keep this text',
    contextUrl: 'https://example.org/', contextTitle: 'Example',
    contextFavicon: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
  }]);
  await popupPage.reload();
  await popupPage.locator('.note-card-title').click();
  await popupPage.locator('#removeContext').click();
  await expect(popupPage.locator('#saveStatus')).toHaveText('✓ Saved');
  await popupPage.reload();
  await popupPage.locator('.note-card-title').click();
  await expect(popupPage.locator('#contextInfo')).toBeHidden();
  expect(await readStoredNoteByTitle(popupPage, 'Linked note')).toMatchObject({
    content: 'Keep this text', contextUrl: null, contextTitle: null, contextFavicon: null
  });
});
