import { t, tour, translateShell } from '../shared/language.js';
import { getStoreReviewUrl } from '../shared/config.js';

export function storeLink(id, ua) {
  const review = getStoreReviewUrl(id, ua);
  if (!review) return 'https://getquicknotes.vercel.app/';
  return review.replace(/\/reviews$/, '').replace('/detail/', '/detail/quick-notes/');
}

export async function setupCommunity() {
  const { uiLanguage, newsVersion } = await chrome.storage.local.get(['uiLanguage','newsVersion']);
  translateShell(uiLanguage);
  const get = id => document.getElementById(id);
  const language = get('uiLanguage');
  language.value = uiLanguage || '';
  language.onchange = async () => {
    await chrome.storage.local.set({ uiLanguage: language.value });
    location.reload();
  };

  let index = 0;
  function paint() {
    get('tourStep').textContent = (index + 1) + ' / ' + tour.length;
    get('tourText').textContent = t(tour[index]);
    get('tourBack').disabled = index === 0;
    get('tourNext').disabled = index === tour.length - 1;
  }
  get('tourNext').onclick = () => { index++; paint(); };
  get('tourBack').onclick = () => { index--; paint(); };
  paint();
  const version = chrome.runtime.getManifest().version;
  get('newsNumber').textContent = version;
  get('tourSummary').replaceChildren(...tour.map(key => {
    const li = document.createElement('li');
    li.textContent = t(key);
    return li;
  }));
  if (newsVersion === version) {
    get('settingsBtn').classList.add('news-dot');
    get('news').open = true;
    get('settingsBtn').addEventListener('click', () => {
      get('settingsBtn').classList.remove('news-dot');
      chrome.storage.local.remove('newsVersion');
    }, { once: true });
  }
  get('copyStore').onclick = async () => {
    const link = storeLink(chrome.runtime.id, navigator.userAgent);
    try {
      await navigator.clipboard.writeText(link);
      get('copyResult').textContent = t('Link copied');
    } catch {
      const field = get('manualCopy');
      field.hidden = false;
      field.value = link;
      field.select();
    }
  };
}
