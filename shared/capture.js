import { languageOf, t } from './language.js';
import { FREE_NOTE_LIMIT } from './config.js';
import { describeTrial, migrateFromStartDate, recordActiveDay } from './trial.js';
import { createNote, getFolders } from '../storage/db.js';

export const SAVE_SELECTION = 'save-selection';
const FOLDER_PREFIX = 'capture-folder:';

async function access(recordUsage) {
  const state = await chrome.storage.local.get(['proUnlocked', 'trialUsage', 'trialStartDate', 'pinHash', 'settings', 'uiLanguage']);
  const paid = state.proUnlocked === true;
  const trial = recordActiveDay(state.trialUsage || migrateFromStartDate(state.trialStartDate));
  if (!paid && recordUsage && trial.changed) {
    await chrome.storage.local.set({ trialUsage: { activeDays: trial.activeDays, lastActiveDay: trial.lastActiveDay } });
  }
  const full = paid || describeTrial(trial).isTrialActive;
  // Do not expose folder names outside a PIN-protected notebook.
  const folders = full && !state.pinHash ? (await getFolders()).filter(f => !f.isSystem) : [];
  return { full, folders, lang: languageOf(state.uiLanguage), includeContext: state.settings?.includeContext !== false };
}

export async function selectionMenu() {
  const { folders, lang } = await access(false);
  return [
    { id: SAVE_SELECTION, title: t('Save to Quick Notes', '', lang) },
    ...folders.map(f => ({ id: FOLDER_PREFIX + f.id, title: t('Save to {x}', f.name.replaceAll('%s', '% s'), lang) }))
  ];
}

export async function saveSelection(info, tab) {
  const text = info.selectionText?.trim();
  if (!text) throw new Error('Select text to save first.');
  const { full, folders, includeContext } = await access(true);
  const folder = folders.find(f => FOLDER_PREFIX + f.id === info.menuItemId);
  if (!folder && info.menuItemId !== SAVE_SELECTION) throw new Error('Folder unavailable. Save to Quick Notes instead.');
  const url = info.pageUrl || tab?.url;
  const context = includeContext && /^https?:\/\//i.test(url)
    ? { url, title: tab?.title || '' } : null;
  const content = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/\r?\n/g, '<br>');
  const title = text.split(/\r?\n/)[0].slice(0, 72);
  return createNote(content, title, folder?.id || null, {
    context, limit: full ? Infinity : FREE_NOTE_LIMIT
  });
}
