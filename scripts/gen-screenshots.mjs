#!/usr/bin/env node
/**
 * Render the store images from HTML via project-local Chromium: five 1280x800
 * screenshots, plus the small and marquee promotional tiles.
 *
 * Three rules this set exists to enforce, all of which the hand-made originals broke:
 *   1. Never show an empty product. Shots 1, 3 and 5 previously showed two
 *      "Untitled / No content" notes — the developer's own test data.
 *   2. Never present a Pro feature as if it were free. Search and folders are
 *      Pro-gated after the trial, so every surface that shows them is badged.
 *   3. Never name a browser. The old tiles read "for Chrome" and "inside Chrome",
 *      which is wrong on the Edge listing where the same file gets uploaded.
 *
 * Usage: node scripts/gen-screenshots.mjs
 */

import path from 'node:path';
import { mkdirSync, copyFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { applyPlaywrightBrowserPath, PLAYWRIGHT_LOCAL_BROWSERS } from './lib/playwright-env.js';
import { REPO_ROOT } from './lib/qa-shared.js';

applyPlaywrightBrowserPath();
process.env.PLAYWRIGHT_BROWSERS_PATH = PLAYWRIGHT_LOCAL_BROWSERS;

const WIDTH = 1280;
const HEIGHT = 800;
const OUT_DIR = path.join(REPO_ROOT, 'screenshots');

/**
 * Store screenshots are a composition: a real capture of the running popup,
 * placed on a designed background with the headline copy.
 *
 * Earlier versions redrew the interface in HTML, which is how three of them came
 * to show "Untitled / No content" long after the product had moved on. A picture
 * of the actual extension cannot drift from it.
 */
const SHOTS = [
  ['inbox', 'Save the quote.', 'Keep the source.', 'Select text and right-click to save it to Inbox. Leave page context on to keep the link.', ['Right-click', 'Inbox']],
  ['editor', 'Turn a quote', 'into a task.', 'Add a checklist while you read. Open the side panel to keep your notes beside the page.', ['Checklists', 'Side panel']],
  ['notes', 'A notepad', 'for every tab.', 'Open with Ctrl + Shift + Q. Pin the notes you need most and come back to them offline.', ['No account', 'Local storage']],
  ['search', 'Remember', 'one word?', 'Search across your notes or narrow the list by folder.', ['Search', 'Folders']],
  ['backup', 'Take your', 'notes with you.', 'Download a JSON backup before switching browsers or removing the extension.', ['JSON', 'Markdown', 'Text']]
].map(([state,headTop,headBottom,sub,labels],i) => ({
  index: i+1, state, headTop, headBottom, sub,
  proNote: i===3 ? 'Pro after trial · $2.99 once' : '',
  chips: labels.map(label=>({icon:'✓',label}))
}));
const logo = 'data:image/png;base64,' + readFileSync(path.join(REPO_ROOT,'icons','qn-128.png'),'base64');

function renderHtml(shot, popupDataUri) {
  const proLine = shot.proNote ? '<div class="pro-note">' + shot.proNote + '</div>' : '';
  const chips = shot.chips
    .map((c) => '<div class="chip"><span>' + c.icon + '</span>' + c.label + '</div>')
    .join('');

  return [
    '<!doctype html><html><head><meta charset="utf-8"><style>',
    '* { margin: 0; padding: 0; box-sizing: border-box; }',
    'body { width: ' + WIDTH + 'px; height: ' + HEIGHT + 'px; overflow: hidden;',
    '  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;',
    '  background: #e9e6dd; -webkit-font-smoothing: antialiased; }',
    '.stage { position: relative; width: 100%; height: 100%;',
    '  display: grid; grid-template-columns: 1fr 480px;',
    '  align-items: center; gap: 40px; padding: 0 56px;',
    '  background: radial-gradient(circle at 86% 18%, rgba(247,228,156,0.42) 0%, rgba(247,228,156,0) 48%),',
    '    radial-gradient(circle at 10% 90%, rgba(27,77,58,0.10) 0%, rgba(27,77,58,0) 52%),',
    '    #e9e6dd; }',
    '.copy { height: 100%; display: grid; grid-template-rows: auto 1fr auto; padding: 62px 0 88px; }',
    '.copy-mid { align-self: center; }',
    '.brand { display: flex; align-items: center; gap: 12px; }',
    '.mark { width: 42px; height: 42px; border-radius: 11px; background: #1b4d3a; color: #fcfcf8;',
    '  display: grid; place-items: center; box-shadow: 0 3px 0 #123427; }',
    '.mark svg { width: 22px; height: 22px; fill: currentColor; stroke: currentColor; }',
    '.brand .name { font-family: Georgia, serif; font-size: 29px; font-weight: 700; color: #1c241e; letter-spacing: -0.4px; }',
    'h1 { font-family: Georgia, serif; font-size: 58px; line-height: 1.07; font-weight: 700; letter-spacing: -1.6px; color: #1c241e; }',
    'h1 .accent { color: #1b4d3a; background: #f7e49c; padding: 0 8px 4px; border-radius: 6px; box-decoration-break: clone; }',
    '.sub { margin-top: 24px; font-size: 21px; line-height: 1.5; color: #414c43; max-width: 470px; }',
    '.pro-note { margin-top: 16px; display: inline-block; font-size: 15px; font-weight: 600;',
    '  color: #8f630e; border: 1px solid #d9bf78; background: #fff9e3;',
    '  padding: 6px 12px; border-radius: 8px; }',
    '.chips { display: flex; gap: 12px; flex-wrap: wrap; align-self: end; }',
    '.chip { display: flex; align-items: center; gap: 8px; padding: 11px 18px; border-radius: 11px;',
    '  font-size: 16px; font-weight: 600; color: #1c241e;',
    '  background: #fdfcf8; border: 1px solid #d1cab9; box-shadow: 0 2px 0 #cbc4b3; }',
    '.chip span { color: #1b4d3a; font-weight: 700; }',
    '/* The popup at its true proportions, captured from the running extension. */',
    '.device { justify-self: center; border-radius: 18px; overflow: hidden;',
    '  border: 1px solid #cbc4b3; box-shadow: 0 4px 0 #cbc4b3, 0 26px 60px rgba(28,36,30,0.20); }',
    '.device img { display: block; width: 416px; height: auto; }',
    '</style></head><body>',
    '<div class="stage">',
    '  <div class="copy">',
    '    <div class="brand"><span class="mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></span><span class="name">Quick Notes</span></div>',
    '    <div class="copy-mid">',
    '      <h1>' + shot.headTop + '<br><span class="accent">' + shot.headBottom + '</span></h1>',
    '      <div class="sub">' + shot.sub + '</div>',
    '      ' + proLine,
    '    </div>',
    '    <div class="chips">' + chips + '</div>',
    '  </div>',
    '  <div class="device"><img src="' + popupDataUri + '" alt=""></div>',
    '</div></body></html>'
  ].join('\n');
}

/** Demo notes seeded into the running extension — realistic, never blank. */
const DEMO_NOTES = [
  ['Study plan', 'Compare the two reading groups. Send questions to Maya.', 'work', 'reviewed', true],
  ['The spacing effect', 'A short review tomorrow can be more useful than reading the same paragraph twice today.', 'personal', 'new', false],
  ['Daily stand-up notes', 'Discussed Q1 goals, sprint progress, and blockers. Action items assigned.', 'work', 'new', false],
  ['Book recommendations', 'Atomic Habits, Deep Work, The Almanack. Notes from each are in Personal.', 'personal', 'new', false],
  ['Weeknight pasta recipe', 'Garlic, chilli, good olive oil. Salt the water properly. 9 minutes.', 'personal', 'reviewed', false]
];

/** Drive the real popup into each state and return a PNG data URI per state. */
async function capturePopupStates(browser) {
  const sw =
    browser.serviceWorkers()[0] ||
    (await browser.waitForEvent('serviceworker', { timeout: 30000 }));
  const extId = sw.url().split('/')[2];

  const page = await browser.newPage();
  await page.setViewportSize({ width: 380, height: 620 });
  await page.goto('chrome-extension://' + extId + '/popup/popup.html', {
    waitUntil: 'domcontentloaded'
  });

  await page.evaluate(async () => {
    await chrome.storage.local.clear();
    await chrome.storage.local.set({
      hasLaunched: true, uiLanguage: 'en', settings: { theme: 'light', includeContext: true },
      proUnlocked: true,
      trialStartDate: Date.now(),
      // Suppresses the backup tip: it is honest UI, but not what these shots show.
      lastManualBackupAt: Date.now()
    });
  });

  // Let the extension create QuickNotesDB with its own schema before seeding:
  // opening it here first would create an empty database with no object stores.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#newNoteBtn').waitFor({ state: 'visible', timeout: 30000 });
  await page.waitForTimeout(500);

  await page.evaluate(async (notes) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('QuickNotesDB');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('notes', 'readwrite');
    const store = tx.objectStore('notes');
    notes.forEach((n, i) => {
      store.put({
        id: 'demo-' + i,
        title: n[0],
        content: n[1],
        folderId: n[2],
        reviewStatus: n[3],
        pinned: n[4],
        createdAt: Date.now() - i * 86400000,
        updatedAt: Date.now() - i * 86400000,
        contextUrl: i === 1 ? 'https://example.org/field-notes' : null,
        contextTitle: i === 1 ? 'Field Notes · Studying over time' : null,
        color: ['amber','mint','sky','rose','iris'][i],
        tasks: i === 1 ? [{text:'Read the article',done:true},{text:'Try a spaced review tomorrow',done:false}] : [],
        contextFavicon: null,
        reminder: null
      });
    });
    await new Promise((res) => {
      tx.oncomplete = res;
    });
    db.close();
  }, DEMO_NOTES);

  const reload = async () => {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#newNoteBtn').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForTimeout(700);
  };
  const snap = async () =>
    'data:image/png;base64,' +
    (await page.locator('body').screenshot()).toString('base64');

  const states = {};
  await reload();
  states.notes = await snap();

  await page.locator('#tab-inbox').click();
  await page.waitForTimeout(400);
  states.inbox = await snap();

  await page.locator('.note-card[data-id="demo-1"]').click();
  await page.locator('#noteContentEditor').waitFor();
  states.editor = await snap();
  await page.locator('#backBtn').click();
  await page.locator('#tab-notes').click();

  // Capture search highlight in Light mode, then switch Shot 3 (notes) to Night Desk Dark mode!
  await page.locator('.folder-pill[data-folder-id="all"]').click();
  await page.locator('#searchInput').fill('spacing');
  await page.waitForTimeout(600);
  states.search = await snap();

  await page.locator('#clearSearch').click();
  await page.locator('#settingsBtn').click();
  await page.locator('#downloadBackupBtn').evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  await page.waitForTimeout(300);
  states.backup = await snap();
  await page.locator('#closeSettingsBtn').click();

  await page.evaluate(async () => {
    const { settings } = await chrome.storage.local.get(['settings']);
    await chrome.storage.local.set({ settings: { ...settings, theme: 'dark' } });
  });
  await reload();
  states.notes = await snap();

  await page.close();
  return states;
}


const PROMOS = [
  {
    file: 'quick_notes_promo_small_440x280.png',
    width: 440,
    height: 280,
    headline: 'Save the quote.<br>Keep the source.',
    sub: 'No account &middot; Offline &middot; Local',
    scale: 'small'
  },
  {
    file: 'quick_notes_promo_marquee_1400x560.png',
    width: 1400,
    height: 560,
    headline: 'Save the quote. Keep the source.',
    sub: 'Clip text with a link. Add tasks as you read.<br>Offline notes without an account.',
    scale: 'wide'
  }
];

function renderPromoHtml(promo) {
  const wide = promo.scale === 'wide';
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    position: relative;
    width: ${promo.width}px; height: ${promo.height}px; overflow: hidden;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
    background:
      radial-gradient(circle at 92% 15%, rgba(247, 228, 156, 0.48) 0%, rgba(247, 228, 156, 0) 50%),
      radial-gradient(circle at 8% 92%, rgba(27, 77, 58, 0.08) 0%, rgba(27, 77, 58, 0) 52%),
      #e9e6dd;
    color: #1c241e;
    display: flex; align-items: center;
    padding: ${wide ? '0 72px' : '0 24px'};
  }
  .brand { display: flex; align-items: center; gap: ${wide ? '14px' : '9px'}; }
  .mark {
    width: ${wide ? '48px' : '32px'}; height: ${wide ? '48px' : '32px'};
    border-radius: ${wide ? '12px' : '8px'};
    background: #1b4d3a; color: #fcfcf8;
    display: grid; place-items: center;
    box-shadow: 0 3px 0 #123427;
  }
  .mark svg { width: ${wide ? '26px' : '17px'}; height: ${wide ? '26px' : '17px'}; fill: currentColor; }
  .name { font-family: Georgia, serif; font-size: ${wide ? '38px' : '23px'}; font-weight: 700; letter-spacing: -0.4px; }
  h1 {
    font-family: Georgia, serif;
    margin-top: ${wide ? '22px' : '12px'};
    font-size: ${wide ? '44px' : '22px'};
    line-height: 1.18; font-weight: 700; letter-spacing: -0.8px;
    color: #1b4d3a;
  }
  .sub {
    margin-top: ${wide ? '16px' : '9px'};
    font-size: ${wide ? '19px' : '12.5px'};
    line-height: 1.5; color: #414c43;
  }
  .kbd {
    display: inline-block; margin-top: ${wide ? '24px' : '13px'};
    font-family: Consolas, monospace; font-size: ${wide ? '16px' : '11px'};
    font-weight: 600; color: #1c241e;
    background: #fdfcf8;
    border: 1px solid #d1cab9;
    box-shadow: 0 2px 0 #cbc4b3;
    padding: ${wide ? '9px 15px' : '5px 9px'}; border-radius: 8px;
  }
</style></head>
<body>
  <div>
    <div class="brand"><span class="mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></span><span class="name">Quick Notes</span></div>
    <h1>${promo.headline}</h1>
    <div class="sub">${promo.sub}</div>
    ${wide ? '<div class="kbd">Ctrl + Shift + Q</div>' : ''}
  </div>
</body></html>`;
}

const { chromium } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'node_modules', 'playwright', 'index.mjs')).href
);

mkdirSync(OUT_DIR, { recursive: true });

// The extension is launched once and driven through each state; the composition
// pages then embed those captures. Screenshots of the product, not of a redraw.
const browser = await chromium.launchPersistentContext('', {
  headless: true, channel: 'chromium',
  args: [
    '--disable-extensions-except=' + REPO_ROOT,
    '--load-extension=' + REPO_ROOT,
    '--no-first-run',
    '--no-default-browser-check'
  ]
});

console.log('Capturing the running popup...\n');
const states = await capturePopupStates(browser);

const page = await browser.newPage();
await page.setViewportSize({ width: WIDTH, height: HEIGHT });

for (const shot of SHOTS) {
  const popup = states[shot.state];
  if (!popup) throw new Error('no capture for state: ' + shot.state);
  await page.setContent(renderHtml(shot, popup), { waitUntil: 'load' });
  const file = path.join(OUT_DIR, 'quick_notes_screenshot_' + shot.index + '_1280x800.png');
  await page.screenshot({ path: file });
  copyFileSync(file, path.join(REPO_ROOT,'landing/public/assets/quick-notes','screenshot-' + shot.index + '.png'));
  for (const [mode,height] of [['vertical',1920], ['social',1080]]) {
    await page.setViewportSize({width:1080,height});
    await page.setContent(renderHtml(shot,popup));
    await page.addStyleTag({content: `
      body{width:1080px;height:${height}px}
      .stage{display:flex;flex-direction:column;justify-content:center;gap:46px;padding:70px;text-align:center}
      .copy{display:flex;flex-direction:column;gap:26px;height:auto;padding:0}
      .brand{justify-content:center}.brand .name{font-size:44px}
      .chips{display:none}.sub{font-size:36px;max-width:880px;margin:26px auto 0}
      h1{font-size:88px}.pro-note{font-size:30px}
      .device img{width:630px}
      ${mode==='social'?'.device{display:none}.stage{gap:0}.copy{gap:78px}.sub{font-size:42px}':''}
    `});
    await page.screenshot({path:path.join(OUT_DIR,mode+'-'+shot.index+'.png')});
  }
  await page.setViewportSize({ width: WIDTH, height: HEIGHT });
  console.log('  ok  ' + path.relative(REPO_ROOT, file));
}

for (const promo of PROMOS) {
  await page.setViewportSize({ width: promo.width, height: promo.height });
  await page.setContent(renderPromoHtml(promo), { waitUntil: 'load' });
  if (promo.scale==='wide') {
    await page.evaluate(src => {
      const img = document.createElement('img');
      img.src = src;
      img.style.cssText='position:absolute;width:400px;right:85px;top:62px;border-radius:20px;border:1px solid #cbc4b3;transform:rotate(5deg);box-shadow:0 4px 0 #cbc4b3, 0 22px 54px rgba(28,36,30,0.22)';
      document.body.append(img);
      return img.decode();
    }, states.editor);
  } else {
    await page.evaluate(src => {
      const img = document.createElement('img');
      img.src = src;
      img.style.cssText='position:absolute;width:166px;right:12px;top:30px;border-radius:11px;border:1px solid #cbc4b3;transform:rotate(4deg);box-shadow:0 2px 0 #cbc4b3, 0 12px 28px rgba(28,36,30,0.20)';
      document.body.append(img);
      return img.decode();
    }, states.inbox);
  }
  const file = path.join(REPO_ROOT, promo.file);
  await page.screenshot({ path: file });
  console.log('  ok  ' + promo.file);
}

await browser.close();

console.log(
  '\nRendered ' + SHOTS.length + ' screenshots at ' + WIDTH + 'x' + HEIGHT +
  ' and ' + PROMOS.length + ' promo tiles.\n'
);
