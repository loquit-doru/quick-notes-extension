export const isPanel = new URLSearchParams(location.search).has('panel');
document.body.classList.toggle('side-panel', isPanel);

export function setupPanel(toast, refreshTab) {
  const button = document.getElementById('panelBtn');
  if (isPanel) {
    chrome.tabs.onActivated.addListener(refreshTab);
    chrome.tabs.onUpdated.addListener((id, change, tab) => {
      if (tab.active && change.status === 'complete') refreshTab();
    });
    window.addEventListener('focus', refreshTab);
    return;
  }
  if (!chrome.sidePanel?.open) return;
  chrome.windows.getCurrent().then(({ id }) => {
    button.hidden = false;
    button.addEventListener('click', async () => {
      try {
        await chrome.sidePanel.open({ windowId: id });
        window.close();
      } catch {
        toast('Side panel unavailable in this window.');
      }
    });
  });
}

// Web Locks release automatically if the user dismisses the toolbar popup.
// Never replay a draft that is still being edited in another view.
export function withIdleNote(id, callback) {
  return navigator.locks.request('quick-notes:' + id, { ifAvailable: true },
    lock => lock ? callback() : undefined);
}

let release;
export function claimEditor(id) {
  if (release) return Promise.resolve(false);
  return new Promise((resolve, reject) => {
    navigator.locks.request('quick-notes:' + id, { ifAvailable: true }, lock => {
      if (!lock || release) return resolve(false);
      return new Promise(unlock => {
        release = unlock;
        resolve(true);
      });
    }).catch(reject);
  });
}

export function releaseEditor() {
  release?.();
  release = null;
}
