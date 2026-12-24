// Local note backup (chrome.storage.local) — survives extension updates, NOT uninstall.
import { draftChanges } from '../shared/editor-data.js';
import * as db from './db.js';

const BACKUP_STORAGE_KEY = 'notesBackupSnapshot';
const BACKUP_META_KEY = 'notesBackupMeta';
const MAX_BACKUP_BYTES = 4 * 1024 * 1024;

export async function hasLocalBackup() {
  const result = await chrome.storage.local.get([BACKUP_STORAGE_KEY]);
  return Boolean(result[BACKUP_STORAGE_KEY]);
}

export async function getBackupMeta() {
  const result = await chrome.storage.local.get([BACKUP_META_KEY]);
  return result[BACKUP_META_KEY] || null;
}

export function scheduleAutoBackup(isPro) {
  if (isPro) chrome.runtime.sendMessage({ action: 'scheduleBackup' }).catch(console.warn);
}

export async function runAutoBackup() {
  const [notes, folders, drafts] = await Promise.all([
    db.getAllNotes(), db.getFolders(), db.getEditorDrafts()
  ]);
  // Never replace a recovery snapshot with an empty database.
  if (!notes.length) return { saved: false, empty: true };
  const pending = new Map(drafts.map(draft => [draft.id, draft]));
  for (const note of notes) {
    const draft = pending.get(note.id);
    // The service worker has no DOM. Sanitize on restore, before importing.
    if (draft) Object.assign(note, draftChanges(draft, html => html));
  }
  const payload = {
    version: 1,
    savedAt: Date.now(),
    notes,
    folders: folders.filter((f) => !f.isSystem)
  };
  const json = JSON.stringify(payload);

  const bytes = new TextEncoder().encode(json).length;
  if (bytes > MAX_BACKUP_BYTES) {
    await chrome.storage.local.set({
      [BACKUP_META_KEY]: {
        savedAt: Date.now(),
        tooLarge: true,
        noteCount: notes.length,
        bytes
      }
    });
    return { saved: false, tooLarge: true };
  }

  await chrome.storage.local.set({
    [BACKUP_STORAGE_KEY]: json,
    [BACKUP_META_KEY]: {
      savedAt: Date.now(),
      tooLarge: false,
      noteCount: notes.length,
      folderCount: payload.folders.length,
      bytes
    }
  });
  return { saved: true };
}

export async function restoreFromLocalBackup(sanitizeHtml) {
  const result = await chrome.storage.local.get([BACKUP_STORAGE_KEY]);
  const raw = result[BACKUP_STORAGE_KEY];
  if (!raw) {
    return { success: false, error: 'No auto-backup found on this device.' };
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return { success: false, error: 'Backup file is corrupted.' };
  }

  const notes = Array.isArray(payload?.notes) ? payload.notes : [];
  const folders = Array.isArray(payload?.folders) ? payload.folders : [];

  if (notes.length === 0) {
    return { success: false, error: 'Backup contains no notes.' };
  }

  if ((await db.getAllNotes()).length) {
    return { success: false, error: 'Restore requires an empty notebook.' };
  }
  for (const note of notes) note.content = sanitizeHtml(note.content || '');
  const existingFolders = await db.getFolders();
  for (const folder of folders) {
    if (!folder?.id || folder.isSystem) continue;
    if (existingFolders.some((f) => f.id === folder.id)) continue;
    try {
      await db.putFolder({
        id: folder.id,
        name: folder.name || 'Folder',
        isSystem: false,
        createdAt: folder.createdAt || Date.now()
      });
    } catch {
      // Non-fatal if folder cannot be restored
    }
  }

  const count = await db.importNotes(JSON.stringify(notes));
  return { success: true, count, savedAt: payload.savedAt || null };
}

export function formatBackupTime(timestamp) {
  if (!timestamp) return 'Never';
  return new Date(timestamp).toLocaleString();
}
