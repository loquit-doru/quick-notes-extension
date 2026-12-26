// Quick Notes - IndexedDB Storage
// Direct IndexedDB for maximum speed

import { REVIEW_STATUS } from '../shared/config.js';
import { normalizeTasks, noteColor, previousVersions, taskText } from '../shared/editor-data.js';

const HISTORY_STORE = 'noteHistory';
const DB_NAME = 'QuickNotesDB';
const DB_VERSION = 6;
const STORE_NAME = 'notes';
const DRAFT_STORE = 'editorDrafts';
const TRASH_STORE = 'trash';
const FOLDERS_STORE = 'folders';

let db = null;
let opening;
const changes = new BroadcastChannel('quick-notes-changes');

export function onChange(listener) {
  changes.addEventListener('message', event => listener(event.data));
}

// Other views only need invalidation signals, never the note contents.
function writeTransaction(stores) {
  const tx = db.transaction(stores, 'readwrite');
  tx.addEventListener('complete', () => {
    const folders = tx.objectStoreNames.contains(FOLDERS_STORE);
    changes.postMessage({ folders });
    if (typeof window !== 'undefined') {
      chrome.runtime.sendMessage({ action: 'notesChanged', folders }).catch(console.warn);
    }
  });
  return tx;
}

// Trash retention: 24 hours for FREE, 7 days for PRO
const TRASH_RETENTION_FREE = 1;  // 1 day = 24H
const TRASH_RETENTION_PRO = 7;   // 7 days

// Default folders
const DEFAULT_FOLDERS = [
  { id: 'all', name: '📋 All Notes', isSystem: true },
  { id: 'personal', name: '👤 Personal', isSystem: false },
  { id: 'work', name: '💼 Work', isSystem: false }
];

// Get retention days based on pro status
export function getTrashRetentionDays(isPro) {
  return isPro ? TRASH_RETENTION_PRO : TRASH_RETENTION_FREE;
}

// Generate unique ID
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Initialize database
export async function initDB() {
  if (db) return db;
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    
    request.onsuccess = () => {
      db = request.result;
      db.onversionchange = () => { db.close(); db = null; };
      resolve(db);
    };
    
    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains(HISTORY_STORE)) {
        database.createObjectStore(HISTORY_STORE);
      }
      if (!database.objectStoreNames.contains(DRAFT_STORE)) {
        database.createObjectStore(DRAFT_STORE, { keyPath: 'id' });
      }
      
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
        store.createIndex('pinned', 'pinned', { unique: false });
        store.createIndex('folderId', 'folderId', { unique: false });
      } else {
        // Add folder index to existing store
        const tx = event.target.transaction;
        const store = tx.objectStore(STORE_NAME);
        if (!store.indexNames.contains('folderId')) {
          store.createIndex('folderId', 'folderId', { unique: false });
        }
      }
      
      // Add trash store for deleted notes recovery
      if (!database.objectStoreNames.contains(TRASH_STORE)) {
        const trashStore = database.createObjectStore(TRASH_STORE, { keyPath: 'id' });
        trashStore.createIndex('deletedAt', 'deletedAt', { unique: false });
      }
      
      // Add folders store
      if (!database.objectStoreNames.contains(FOLDERS_STORE)) {
        const foldersStore = database.createObjectStore(FOLDERS_STORE, { keyPath: 'id' });
        // Add default folders
        DEFAULT_FOLDERS.forEach(folder => {
          foldersStore.add({ ...folder, createdAt: Date.now() });
        });
      }
    };
  }).finally(() => { opening = null; });
  return opening;
}

// Create note
export async function createNote(content = '', title = 'Untitled', folderId = null, { context, limit = Infinity } = {}) {
  await initDB();
  
  const note = {
    id: generateId(),
    title,
    content,
    pinned: false,
    folderId: folderId,  // Folder support
    createdAt: Date.now(),
    updatedAt: Date.now(),
    // Context fields
    contextUrl: context?.url || null,
    contextTitle: context?.title || null,
    contextFavicon: context?.favicon || null,
    tasks: [],
    // Reminder field
    reminder: null,  // { time: timestamp, notified: false }
    // Review queue
    reviewStatus: REVIEW_STATUS.NEW
  };
  
  return new Promise((resolve, reject) => {
    const tx = writeTransaction(STORE_NAME);
    const store = tx.objectStore(STORE_NAME);
    tx.oncomplete = () => resolve(note);
    tx.onabort = () => reject(tx.error);
    if (!Number.isFinite(limit)) {
      store.add(note);
      return;
    }
    // A popup and a capture can both try to claim the last free slot.
    const all = store.getAll();
    all.onsuccess = () => {
      if (all.result.filter(n => n.reviewStatus !== REVIEW_STATUS.ARCHIVED).length >= limit) {
        reject(new Error('Free note limit reached'));
        tx.abort();
      } else {
        store.add(note);
      }
    };
  });
}

// Get all notes (sorted: pinned first, then by date)
export async function getAllNotes() {
  await initDB();
  
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    
    request.onsuccess = () => {
      const notes = request.result;
      // Sort: pinned first, then by updatedAt descending
      notes.sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return b.updatedAt - a.updatedAt;
      });
      resolve(notes);
    };
    request.onerror = () => reject(request.error);
  });
}

// Get single note
export async function getNote(id) {
  await initDB();
  
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// The editor opens only after initDB. Submit the whole write in the input
// handler so it can commit even if the popup disappears before the next task.
export function writeEditorDraft(draft) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DRAFT_STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore(DRAFT_STORE).put(draft);
    tx.commit();
  });
}

export async function getEditorDrafts() {
  await initDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(DRAFT_STORE).objectStore(DRAFT_STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getHistory(id) {
  await initDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(HISTORY_STORE).objectStore(HISTORY_STORE).get(id);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

// Merge against the latest note and clear its draft in the same commit.
export async function updateNote(id, updates, options = {}) {
  await initDB();

  return new Promise((resolve, reject) => {
    const stores = options.clearDraft ? [STORE_NAME, DRAFT_STORE, HISTORY_STORE] : STORE_NAME;
    const tx = writeTransaction(stores);
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    let updatedNote = null;
    request.onsuccess = () => {
      if (options.clearDraft) tx.objectStore(DRAFT_STORE).delete(id);
      if (!request.result) return;
      updatedNote = { ...request.result, ...updates };
      if (options.touchUpdatedAt !== false) updatedNote.updatedAt = Date.now();
      if (options.clearDraft) {
        const history = tx.objectStore(HISTORY_STORE);
        const prior = history.get(id);
        prior.onsuccess = () => {
          const versions = prior.result || [];
          const next = previousVersions(versions, request.result, updatedNote);
          if (next !== versions) history.put(next, id);
        };
      }
      store.put(updatedNote);
    };
    tx.oncomplete = () => resolve(updatedNote);
    tx.onabort = () => reject(tx.error);
  });
}

// Delete note (move to trash instead of permanent delete)
export async function deleteNote(id) {
  await initDB();
  
  return new Promise((resolve, reject) => {
    const tx = writeTransaction([STORE_NAME, TRASH_STORE, DRAFT_STORE]);
    const store = tx.objectStore(STORE_NAME);
    const read = store.get(id);
    read.onsuccess = () => {
      if (!read.result) return;
      tx.objectStore(TRASH_STORE).put({ ...read.result, deletedAt: Date.now() });
      tx.objectStore(DRAFT_STORE).delete(id);
      store.delete(id);
    };
    tx.oncomplete = () => resolve(true);
    tx.onabort = () => reject(tx.error);
  });
}

// Permanently delete note (skip trash)
export async function permanentDeleteNote(id) {
  await initDB();
  
  return new Promise((resolve, reject) => {
    const tx = writeTransaction([STORE_NAME, HISTORY_STORE, DRAFT_STORE]);
    tx.objectStore(HISTORY_STORE).delete(id);
    tx.objectStore(DRAFT_STORE).delete(id);
    const request = tx.objectStore(STORE_NAME).delete(id);
    
    request.onsuccess = () => resolve(true);
    request.onerror = () => reject(request.error);
  });
}

// Get all trashed notes
export async function getTrash(isPro = false) {
  await initDB();
  
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TRASH_STORE, 'readonly');
    const store = tx.objectStore(TRASH_STORE);
    const request = store.getAll();
    
    request.onsuccess = () => {
      const trashedNotes = request.result;
      const now = Date.now();
      const retentionDays = isPro ? TRASH_RETENTION_PRO : TRASH_RETENTION_FREE;
      const retentionMs = retentionDays * 24 * 60 * 60 * 1000;
      
      // Filter out expired notes and sort by deletedAt
      const validNotes = trashedNotes
        .filter(note => (now - note.deletedAt) < retentionMs)
        .sort((a, b) => b.deletedAt - a.deletedAt);
      
      resolve(validNotes);
    };
    request.onerror = () => reject(request.error);
  });
}

// Restore note from trash
export async function restoreFromTrash(id) {
  await initDB();
  
  return new Promise((resolve, reject) => {
    const tx = writeTransaction([STORE_NAME, TRASH_STORE]);
    const trash = tx.objectStore(TRASH_STORE);
    const request = trash.get(id);
    let note = null;
    request.onsuccess = () => {
      if (!request.result) return;
      note = request.result;
      delete note.deletedAt;
      note.updatedAt = Date.now();
      tx.objectStore(STORE_NAME).add(note);
      trash.delete(id);
    };
    tx.oncomplete = () => resolve(note);
    tx.onabort = () => reject(tx.error);
  });
}

// Purge the history with its parent, including automatic retention cleanups.
async function purgeTrash(shouldRemove) {
  await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([TRASH_STORE, HISTORY_STORE], 'readwrite');
    const request = tx.objectStore(TRASH_STORE).openCursor();
    let changed = false;
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (shouldRemove(cursor.value)) {
        tx.objectStore(HISTORY_STORE).delete(cursor.key);
        cursor.delete();
        changed = true;
      }
      cursor.continue();
    };
    tx.oncomplete = () => {
      if (changed) changes.postMessage({ folders: false });
      resolve(true);
    };
    tx.onabort = () => reject(tx.error);
  });
}

export const deleteFromTrash = id => purgeTrash(note => note.id === id);
export const emptyTrash = () => purgeTrash(() => true);
export function cleanExpiredTrash(isPro = false) {
  const cutoff = Date.now() - getTrashRetentionDays(isPro) * 86400000;
  return purgeTrash(note => note.deletedAt <= cutoff);
}

// Toggle pin
export async function togglePin(id) {
  const note = await getNote(id);
  if (!note) return null;
  
  return updateNote(id, { pinned: !note.pinned });
}


function htmlToText(html) {
  if (!html) return '';
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:div|p|li)(?:\s[^>]*)?>/gi, '\n');
  return (tpl.content.textContent || '')
    .split('\n')
    .map(line => line.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function safeHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value.trim()) ? value.trim() : null;
}

function safeFaviconUrl(value) {
  return typeof value === 'string' && /^(?:https?:\/\/|data:image\/)/i.test(value.trim()) ? value.trim() : null;
}

// Export notes
export async function exportNotes(format = 'json', toText = htmlToText) {
  const notes = await getAllNotes();
  
  if (format === 'json') {
    return JSON.stringify(notes, null, 2);
  }
  
  if (format === 'md') {
    return notes.map(note => {
      let md = `# ${note.title}\n\n`;
      if (note.contextUrl) {
        md += `> Source: [${note.contextTitle || note.contextUrl}](${note.contextUrl})\n\n`;
      }
      md += toText(note.content);
      if (note.tasks?.length) md += '\n\n' + taskText(note.tasks);
      md += `\n\n---\n*Created: ${new Date(note.createdAt).toLocaleString()}*\n`;
      return md;
    }).join('\n\n');
  }
  
  if (format === 'txt') {
    return notes.map(note => {
      let txt = `=== ${note.title} ===\n`;
      if (note.contextUrl) {
        txt += `Source: ${note.contextUrl}\n`;
      }
      txt += toText(note.content) + '\n';
      if (note.tasks?.length) txt += taskText(note.tasks) + '\n';
      return txt;
    }).join('\n\n');
  }
  
  return JSON.stringify(notes);
}

// Import notes (preserves folderId, reminder, context when present)
export async function importNotes(jsonString) {
  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Invalid JSON');
  }

  const imported = Array.isArray(parsed)
    ? parsed
    : (parsed && Array.isArray(parsed.notes) ? parsed.notes : null);

  if (!imported) {
    throw new Error('Invalid format: expected a JSON array of notes');
  }

  await initDB();
  const normalized = [];

  for (const item of imported) {
    if (!item || typeof item !== 'object') continue;

    normalized.push({
      id: typeof item.id === 'string' ? item.id : generateId(),
      title: typeof item.title === 'string' ? item.title : 'Imported',
      content: typeof item.content === 'string' ? item.content : '',
      tasks: normalizeTasks(item.tasks),
      color: noteColor(item.color),
      pinned: Boolean(item.pinned),
      folderId: item.folderId ?? null,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      contextUrl: safeHttpUrl(item.contextUrl),
      contextTitle: item.contextTitle ?? null,
      contextFavicon: safeFaviconUrl(item.contextFavicon),
      reminder: item.reminder ?? null,
      reviewStatus: item.reviewStatus ?? REVIEW_STATUS.REVIEWED
    });
  }

  if (normalized.length) {
    await new Promise((resolve, reject) => {
      // Single atomic write: a backup may contain notes that are currently in Trash.
      const tx = db.transaction([STORE_NAME, TRASH_STORE], 'readwrite');
      const notesStore = tx.objectStore(STORE_NAME);
      const trashStore = tx.objectStore(TRASH_STORE);
      for (const note of normalized) {
        trashStore.delete(note.id);
        notesStore.put(note);
      }
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    changes.postMessage({ folders: false });
  }
  return normalized.length;
}

// ============================================
// 📁 FOLDERS MANAGEMENT
// ============================================

// Get all folders
export async function getFolders() {
  await initDB();
  
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FOLDERS_STORE, 'readonly');
    const store = tx.objectStore(FOLDERS_STORE);
    const request = store.getAll();
    
    request.onsuccess = () => {
      const folders = request.result;
      // Sort: system folders first, then by name
      folders.sort((a, b) => {
        if (a.isSystem && !b.isSystem) return -1;
        if (!a.isSystem && b.isSystem) return 1;
        return a.name.localeCompare(b.name);
      });
      resolve(folders);
    };
    request.onerror = () => reject(request.error);
  });
}

// Put folder with explicit id (restore / import)
export async function putFolder(folder) {
  await initDB();

  return new Promise((resolve, reject) => {
    const tx = writeTransaction(FOLDERS_STORE);
    const store = tx.objectStore(FOLDERS_STORE);
    const request = store.put(folder);
    request.onsuccess = () => resolve(folder);
    request.onerror = () => reject(request.error);
  });
}

// Create folder
export async function createFolder(name) {
  await initDB();
  
  const folder = {
    id: generateId(),
    name,
    isSystem: false,
    createdAt: Date.now()
  };
  
  return new Promise((resolve, reject) => {
    const tx = writeTransaction(FOLDERS_STORE);
    const store = tx.objectStore(FOLDERS_STORE);
    const request = store.add(folder);
    
    request.onsuccess = () => resolve(folder);
    request.onerror = () => reject(request.error);
  });
}

// Delete folder (moves notes to "All")
export async function deleteFolder(folderId) {
  await initDB();
  
  // First, move all notes from this folder to null (All Notes)
  const notes = await getAllNotes();
  for (const note of notes) {
    if (note.folderId === folderId) {
      await updateNote(note.id, { folderId: null });
    }
  }
  
  return new Promise((resolve, reject) => {
    const tx = writeTransaction(FOLDERS_STORE);
    const store = tx.objectStore(FOLDERS_STORE);
    const request = store.delete(folderId);
    
    request.onsuccess = () => resolve(true);
    request.onerror = () => reject(request.error);
  });
}

// Rename folder
export async function renameFolder(folderId, newName) {
  await initDB();

  const folder = await new Promise((resolve, reject) => {
    const tx = db.transaction(FOLDERS_STORE, 'readonly');
    const store = tx.objectStore(FOLDERS_STORE);
    const req = store.get(folderId);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  if (!folder || folder.isSystem) {
    throw new Error('Cannot rename system folder');
  }

  folder.name = newName;

  return new Promise((resolve, reject) => {
    const tx = writeTransaction(FOLDERS_STORE);
    const store = tx.objectStore(FOLDERS_STORE);
    const req = store.put(folder);
    req.onsuccess = () => resolve(folder);
    req.onerror = () => reject(req.error);
  });
}

// Get notes by folder
export async function getNotesByFolder(folderId) {
  const allNotes = await getAllNotes();
  
  if (folderId === 'all' || !folderId) {
    return allNotes;
  }
  
  return allNotes.filter(note => note.folderId === folderId);
}
