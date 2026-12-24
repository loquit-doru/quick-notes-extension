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
    await chrome.notifications.create('capture-error', {
      type: 'basic', iconUrl: chrome.runtime.getURL('icons/qn-128.png'),
      title: 'Quick Notes could not save the selection',
      message: error.message === 'Free note limit reached'
        ? 'Free limit of 10 notes reached. Archive a note or upgrade to Pro.'
        : 'Open Quick Notes and try saving the selection again.'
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
