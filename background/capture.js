import { languageOf, t } from '../shared/language.js';
import { saveSelection, selectionMenu } from '../shared/capture.js';
import { queueBackup } from './backups.js';

let rebuilding = Promise.resolve();
function refreshMenu() {
  rebuilding = rebuilding.then(async () => {
    const items = await selectionMenu();
    await chrome.contextMenus.removeAll();
    for (const item of items) {
      chrome.contextMenus.create({ ...item, contexts: ['selection'] });
    }
  }).catch(error => console.warn('Selection menu unavailable:', error));
}

chrome.runtime.onInstalled.addListener(refreshMenu);
chrome.runtime.onStartup.addListener(refreshMenu);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.proUnlocked || changes.trialUsage || changes.pinHash || changes.uiLanguage)) refreshMenu();
});
chrome.runtime.onMessage.addListener(message => {
  if (message.action === 'notesChanged' && message.folders) refreshMenu();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    await saveSelection(info, tab);
  } catch (error) {
    const { uiLanguage } = await chrome.storage.local.get(['uiLanguage']);
    const lang = languageOf(uiLanguage);
    await chrome.notifications.create('capture-error', {
      type: 'basic', iconUrl: chrome.runtime.getURL('icons/qn-128.png'),
      title: t('Quick Notes could not save the selection', '', lang),
      message: error.message === 'Free note limit reached'
        ? t('Free limit of 10 notes reached. Archive a note or upgrade to Pro.', '', lang)
        : t('Open Quick Notes and try saving the selection again.', '', lang)
    });
    return;
  }
  queueBackup();
  if (tab?.id == null) return;
  const tabId = tab.id;
  await chrome.action.setBadgeBackgroundColor({ tabId, color: '#07845c' });
  await chrome.action.setBadgeText({ tabId, text: '✓' });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}), 2000);
});
