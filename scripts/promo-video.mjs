#!/usr/bin/env node
/**
 * Render smooth 30s launch videos (1280x720 + 1080x1920, 30fps, exact 900 frames, H.264)
 * from real high-DPI captures of the running extension, animated deterministically in Chromium.
 *
 * Replaces ffmpeg zoompan (which causes integer-pixel shimmer/jitter on still images).
 *
 * Usage:
 *   node scripts/promo-video.mjs                # render frames + encode both MP4s
 *   node scripts/promo-video.mjs --render-only  # render JPEG frames into --frames-dir (default temp)
 *   node scripts/promo-video.mjs --encode-only  # encode existing frames from --frames-dir with ffmpeg
 */

import path from 'node:path';
import os from 'node:os';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { applyPlaywrightBrowserPath, PLAYWRIGHT_LOCAL_BROWSERS } from './lib/playwright-env.js';
import { REPO_ROOT } from './lib/qa-shared.js';

applyPlaywrightBrowserPath();
process.env.PLAYWRIGHT_BROWSERS_PATH = PLAYWRIGHT_LOCAL_BROWSERS;

const FPS = 30;
const DURATION_SEC = 30;
const TOTAL_FRAMES = FPS * DURATION_SEC; // 900 frames -> exact 30.0s

const args = process.argv.slice(2);
const renderOnly = args.includes('--render-only');
const encodeOnly = args.includes('--encode-only');
const framesDirFlagIdx = args.indexOf('--frames-dir');
const FRAMES_ROOT =
  framesDirFlagIdx >= 0 && args[framesDirFlagIdx + 1]
    ? path.resolve(args[framesDirFlagIdx + 1])
    : path.join(os.tmpdir(), 'quick-notes-promo-frames');

const TARGETS = [
  {
    key: 'wide',
    width: 1280,
    height: 720,
    out: path.join(REPO_ROOT, 'landing/public/assets/quick-notes/quick-notes.mp4')
  },
  {
    key: 'tall',
    width: 1080,
    height: 1920,
    out: path.join(REPO_ROOT, 'screenshots/quick-notes-shorts.mp4')
  }
];

const DEMO_NOTES = [
  ['Study plan', 'Compare the two reading groups. Send questions to Maya.', 'work', 'reviewed', true],
  ['The spacing effect', 'A short review tomorrow can be more useful than reading the same paragraph twice today.', 'personal', 'new', false],
  ['Daily stand-up notes', 'Discussed Q1 goals, sprint progress, and blockers. Action items assigned.', 'work', 'new', false],
  ['Book recommendations', 'Atomic Habits, Deep Work, The Almanack. Notes from each are in Personal.', 'personal', 'new', false],
  ['Weeknight pasta recipe', 'Garlic, chilli, good olive oil. Salt the water properly. 9 minutes.', 'personal', 'reviewed', false]
];

const POPUP_W = 380;
const POPUP_H = 620;

async function captureExtensionAssets(browser) {
  const sw =
    browser.serviceWorkers()[0] ||
    (await browser.waitForEvent('serviceworker', { timeout: 30000 }));
  const extId = sw.url().split('/')[2];

  const ctx = browser;
  const page = await ctx.newPage();
  await page.setViewportSize({ width: POPUP_W, height: POPUP_H });
  // Capture at 2x DPI via CDP for crisp text and borders in the video composition
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: POPUP_W,
    height: POPUP_H,
    deviceScaleFactor: 2,
    mobile: false
  });

  await page.goto('chrome-extension://' + extId + '/popup/popup.html', {
    waitUntil: 'domcontentloaded'
  });

  await page.evaluate(async () => {
    await chrome.storage.local.clear();
    await chrome.storage.local.set({
      hasLaunched: true,
      uiLanguage: 'en',
      settings: { theme: 'light', includeContext: true },
      proUnlocked: true,
      trialStartDate: Date.now(),
      lastManualBackupAt: Date.now(),
      onboardingState: { firstNoteSaved: true }
    });
  });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#newNoteBtn').waitFor({ state: 'visible', timeout: 30000 });
  await page.waitForTimeout(450);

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
        color: ['amber', 'mint', 'sky', 'rose', 'iris'][i],
        tasks:
          i === 1
            ? [
                { text: 'Read the article', done: false },
                { text: 'Try a spaced review tomorrow', done: false }
              ]
            : [],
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
    await page.waitForTimeout(600);
  };

  const snap = async () => {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    return 'data:image/png;base64,' + data;
  };

  const normBox = async (locator) => {
    const b = await locator.boundingBox();
    if (!b) return { x: 0.5, y: 0.5 };
    return {
      x: (b.x + b.width / 2) / POPUP_W,
      y: (b.y + b.height / 2) / POPUP_H
    };
  };

  const states = {};
  const anchors = {};

  // Light Notes list + search anchor
  await reload();
  states.notesLight = await snap();
  anchors.searchInput = await normBox(page.locator('#searchInput'));

  // Inbox view
  await page.locator('#tab-inbox').click();
  await page.waitForTimeout(380);
  states.inbox = await snap();

  // Editor states: 0/2 -> 1/2 -> 2/2 real clicks
  await page.locator('.note-card[data-id="demo-1"]').click();
  await page.locator('#noteContentEditor').waitFor({ state: 'visible' });
  await page.waitForTimeout(350);
  const taskChecks = page.locator('#taskList .task-row input[type="checkbox"]');
  anchors.task0 = await normBox(taskChecks.nth(0));
  anchors.task1 = await normBox(taskChecks.nth(1));
  states.editor0 = await snap();

  await taskChecks.nth(0).check();
  await page.waitForTimeout(700);
  states.editor1 = await snap();

  await taskChecks.nth(1).check();
  await page.waitForTimeout(700);
  states.editor2 = await snap();

  // Back to Notes list -> real search keystrokes
  await page.locator('#backBtn').click();
  await page.locator('#tab-notes').click();
  await page.locator('.folder-pill[data-folder-id="all"]').click();
  await page.waitForTimeout(300);

  for (const [key, q] of [
    ['search1', 's'],
    ['search2', 'sp'],
    ['search3', 'spac'],
    ['search4', 'spacing']
  ]) {
    await page.locator('#searchInput').fill(q);
    await page.waitForTimeout(300);
    states[key] = await snap();
  }

  // Backup settings view + download button anchor
  await page.locator('#clearSearch').click();
  await page.locator('#settingsBtn').click();
  await page
    .locator('#downloadBackupBtn')
    .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(320);
  anchors.backupBtn = await normBox(page.locator('#downloadBackupBtn'));
  states.backup = await snap();
  await page.locator('#closeSettingsBtn').click();

  // Night Desk Dark Mode view
  await page.evaluate(async () => {
    const { settings } = await chrome.storage.local.get(['settings']);
    await chrome.storage.local.set({ settings: { ...settings, theme: 'dark' } });
  });
  await reload();
  states.notesDark = await snap();

  await cdp.detach().catch(() => {});
  await page.close();
  return { states, anchors };
}

function buildCompositionHtml(width, height, assets, fieldSvgDataUri) {
  const isTall = height > width;
  const payload = JSON.stringify({
    width,
    height,
    isTall,
    states: assets.states,
    anchors: assets.anchors
  });

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: ${width}px; height: ${height}px; overflow: hidden;
    background: #e9e6dd;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    position: relative; width: ${width}px; height: ${height}px; overflow: hidden;
    background: #e9e6dd;
  }
  .scene {
    position: absolute; inset: 0; overflow: hidden;
    will-change: transform, opacity, clip-path;
  }
  .bg-light {
    background:
      radial-gradient(circle at 86% 18%, rgba(247,228,156,0.40) 0%, rgba(247,228,156,0) 48%),
      radial-gradient(circle at 8% 92%, rgba(27,77,58,0.08) 0%, rgba(27,77,58,0) 50%),
      #e9e6dd;
    color: #1c241e;
  }
  .bg-cream {
    background:
      radial-gradient(circle at 14% 20%, rgba(247,228,156,0.34) 0%, rgba(247,228,156,0) 48%),
      radial-gradient(circle at 90% 88%, rgba(27,77,58,0.09) 0%, rgba(27,77,58,0) 52%),
      #f4f1e8;
    color: #1c241e;
  }
  .bg-night {
    background:
      radial-gradient(circle at 74% 38%, rgba(155,208,182,0.14) 0%, rgba(155,208,182,0) 52%),
      radial-gradient(circle at 16% 86%, rgba(27,77,58,0.22) 0%, rgba(27,77,58,0) 54%),
      #161a17;
    color: #eff1ec;
  }

  /* Layout grid for wide vs tall */
  .grid {
    position: relative; width: 100%; height: 100%;
    display: ${isTall ? 'flex' : 'grid'};
    ${
      isTall
        ? 'flex-direction: column; align-items: center; justify-content: flex-start; padding: 132px 72px 96px; gap: 56px; text-align: center;'
        : 'grid-template-columns: 1fr 480px; align-items: center; gap: 48px; padding: 0 76px;'
    }
  }
  .copy {
    display: flex; flex-direction: column;
    ${isTall ? 'align-items: center;' : 'align-items: flex-start;'}
    gap: ${isTall ? '22px' : '20px'};
  }
  .brand-row {
    display: inline-flex; align-items: center; gap: 11px;
    margin-bottom: ${isTall ? '4px' : '12px'};
  }
  .mark {
    width: ${isTall ? '46px' : '38px'}; height: ${isTall ? '46px' : '38px'};
    border-radius: ${isTall ? '12px' : '10px'};
    background: #1b4d3a; color: #fcfcf8;
    display: grid; place-items: center;
    box-shadow: 0 3px 0 #102e23;
    flex-shrink: 0;
  }
  .bg-night .mark { background: #1b4d3a; box-shadow: 0 3px 0 #0b1410, 0 0 0 1px rgba(155,208,182,0.35); }
  .mark svg { width: 54%; height: 54%; fill: currentColor; }
  .brand-name {
    font-family: Georgia, serif; font-weight: 700;
    font-size: ${isTall ? '38px' : '26px'}; letter-spacing: -0.02em;
  }
  .headline {
    font-family: Georgia, serif; font-weight: 700;
    font-size: ${isTall ? '82px' : '60px'};
    line-height: 1.08; letter-spacing: -0.03em;
  }
  .hl-line { display: block; overflow: hidden; padding-bottom: 4px; }
  .hl-inner { display: inline-block; }
  .accent-wrap {
    position: relative; display: inline-block; padding: 0 10px 4px;
    color: #1b4d3a; z-index: 0;
  }
  .accent-bg {
    position: absolute; inset: 4px 0 0 0; border-radius: 7px;
    background: #f7e49c; transform-origin: left center; z-index: -1;
  }
  .bg-night .accent-wrap { color: #12231b; }
  .bg-night .accent-bg { background: #9bd0b6; }

  .sub {
    font-size: ${isTall ? '34px' : '22px'}; line-height: 1.48;
    color: #414c43; max-width: ${isTall ? '820px' : '490px'};
  }
  .bg-night .sub { color: #b6c2b8; }

  .chips { display: flex; flex-wrap: wrap; gap: ${isTall ? '16px' : '11px'}; ${isTall ? 'justify-content: center;' : ''} margin-top: 6px; }
  .chip {
    display: inline-flex; align-items: center; gap: 8px;
    padding: ${isTall ? '14px 24px' : '9px 16px'}; border-radius: 10px;
    font-size: ${isTall ? '27px' : '16px'}; font-weight: 600;
    background: #fdfcf8; color: #1c241e;
    border: 1px solid #d1cab9; box-shadow: 0 2px 0 #cbc4b3;
  }
  .chip b { color: #1b4d3a; }
  .bg-night .chip {
    background: #212723; color: #eff1ec;
    border-color: #343e36; box-shadow: 0 2px 0 #0c100d;
  }
  .bg-night .chip b { color: #9bd0b6; }
  .pro-pill {
    display: inline-flex; align-items: center;
    padding: ${isTall ? '12px 22px' : '7px 14px'}; border-radius: 9px;
    font-size: ${isTall ? '25px' : '15px'}; font-weight: 700;
    color: #8f630e; background: #fff9e3; border: 1px solid #d9bf78;
  }
  .keys { display: inline-flex; align-items: center; gap: 10px; margin-top: 8px; }
  .kbd {
    display: inline-grid; place-items: center;
    min-width: ${isTall ? '84px' : '54px'}; height: ${isTall ? '68px' : '44px'};
    padding: 0 ${isTall ? '20px' : '14px'}; border-radius: 10px;
    font-family: Consolas, ui-monospace, monospace;
    font-size: ${isTall ? '32px' : '20px'}; font-weight: 700;
    background: #212723; color: #eff1ec;
    border: 1px solid #48564b; box-shadow: 0 4px 0 #0c100d;
  }
  .keys span { color: #9bd0b6; font-weight: 700; font-size: ${isTall ? '30px' : '20px'}; }

  /* Right visual slot */
  .slot {
    position: relative;
    width: ${isTall ? '660px' : '372px'};
    height: ${isTall ? '1076px' : '607px'};
    justify-self: center; flex-shrink: 0;
  }
  .device {
    position: absolute; inset: 0;
    border-radius: ${isTall ? '28px' : '18px'};
    overflow: hidden;
    border: 1px solid #cbc4b3;
    box-shadow: 0 5px 0 #cbc4b3, 0 28px 64px rgba(28,36,30,0.22);
    background: #fdfcf8;
  }
  .bg-night .device {
    border-color: #343e36;
    box-shadow: 0 5px 0 #0c100d, 0 32px 74px rgba(0,0,0,0.52), 0 0 0 1px rgba(155,208,182,0.16);
    background: #161a17;
  }
  .device img {
    position: absolute; inset: 0; width: 100%; height: 100%;
    display: block; object-fit: cover;
  }
  .hl-ring {
    position: absolute; border-radius: 10px;
    border: 3px solid #1b4d3a;
    box-shadow: 0 0 0 6px rgba(27,77,58,0.18);
    pointer-events: none;
  }

  /* Article browser card in Scene 1 */
  .article-card {
    position: absolute;
    ${isTall ? 'width: 720px; left: -30px; top: 38px;' : 'width: 446px; left: -38px; top: 36px;'}
    border-radius: ${isTall ? '22px' : '15px'};
    background: #fdfcf8; border: 1px solid #cbc4b3;
    box-shadow: 0 4px 0 #cbc4b3, 0 26px 56px rgba(28,36,30,0.18);
    overflow: hidden;
  }
  .ab-bar {
    display: flex; align-items: center; gap: 7px;
    padding: ${isTall ? '18px 22px' : '11px 14px'};
    background: #f0ede4; border-bottom: 1px solid #dcd6c7;
  }
  .ab-dot { width: ${isTall ? '12px' : '9px'}; height: ${isTall ? '12px' : '9px'}; border-radius: 50%; background: #c5beac; }
  .ab-url {
    flex: 1; margin: 0 12px; padding: ${isTall ? '6px 14px' : '4px 10px'};
    border-radius: 7px; background: #fdfcf8; border: 1px solid #dcd6c7;
    font-size: ${isTall ? '20px' : '12.5px'}; color: #5d665e; text-align: center;
  }
  .ab-body { padding: ${isTall ? '36px 40px 210px' : '22px 24px 132px'}; text-align: left; }
  .ab-meta {
    display: flex; justify-content: space-between;
    font-size: ${isTall ? '17px' : '11px'}; font-weight: 700;
    letter-spacing: 0.12em; color: #1b4d3a;
  }
  .ab-art {
    height: ${isTall ? '170px' : '106px'}; border-radius: 10px;
    margin: ${isTall ? '20px 0 26px' : '12px 0 16px'};
    background: center/cover url("${fieldSvgDataUri}");
    border: 1px solid #dcd6c7;
  }
  .ab-body h3 {
    font-family: Georgia, serif; font-size: ${isTall ? '46px' : '29px'};
    letter-spacing: -0.02em; color: #1c241e; margin-bottom: ${isTall ? '18px' : '11px'};
  }
  .ab-body p {
    font-family: Georgia, serif; font-size: ${isTall ? '30px' : '18.5px'};
    line-height: 1.56; color: #2f3831;
  }
  .quote-mark {
    position: relative;
    background-image: linear-gradient(#f7e49c, #f7e49c);
    background-repeat: no-repeat;
    background-size: 0% 100%;
    padding: 2px 3px; border-radius: 3px;
  }
  .ctx-menu {
    position: absolute;
    ${isTall ? 'right: 30px; bottom: 30px; min-width: 390px; padding: 12px;' : 'right: 18px; bottom: 18px; min-width: 248px; padding: 8px;'}
    border-radius: ${isTall ? '18px' : '12px'};
    background: #fdfcf8; border: 1px solid #cbc4b3;
    box-shadow: 0 4px 0 #cbc4b3, 0 18px 34px rgba(28,36,30,0.22);
    transform-origin: bottom right;
  }
  .ctx-row {
    display: flex; align-items: center; gap: 10px;
    padding: ${isTall ? '14px 16px' : '9px 11px'};
    font-size: ${isTall ? '23px' : '14px'}; color: #414c43; font-weight: 500;
  }
  .ctx-btn {
    display: flex; align-items: center; gap: ${isTall ? '14px' : '9px'};
    padding: ${isTall ? '16px 18px' : '10px 12px'};
    border-radius: ${isTall ? '12px' : '8px'};
    background: #1b4d3a; color: #fcfcf8;
    font-size: ${isTall ? '25px' : '14.5px'}; font-weight: 700;
  }
  .ctx-btn .mark { width: ${isTall ? '30px' : '20px'}; height: ${isTall ? '30px' : '20px'}; box-shadow: none; background: rgba(255,255,255,0.16); border-radius: 6px; }
  .ctx-btn .enter { margin-left: auto; opacity: 0.85; }

  /* End card */
  .end-wrap {
    position: relative; width: 100%; height: 100%;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: ${isTall ? '32px' : '24px'}; text-align: center;
  }
  .end-lockup { display: flex; align-items: center; gap: ${isTall ? '26px' : '20px'}; }
  .end-mark {
    width: ${isTall ? '118px' : '88px'}; height: ${isTall ? '118px' : '88px'};
    border-radius: ${isTall ? '28px' : '22px'};
    background: #1b4d3a; color: #fcfcf8;
    display: grid; place-items: center;
    box-shadow: 0 6px 0 #0b1410, 0 0 0 2px rgba(155,208,182,0.38), 0 24px 60px rgba(0,0,0,0.45);
  }
  .end-mark svg { width: 52%; height: 52%; fill: currentColor; }
  .end-title {
    font-family: Georgia, serif; font-weight: 700;
    font-size: ${isTall ? '106px' : '82px'}; letter-spacing: -0.03em; color: #eff1ec;
    overflow: hidden; white-space: nowrap;
  }
  .end-sub {
    font-size: ${isTall ? '36px' : '24px'}; color: #b6c2b8; letter-spacing: 0.01em;
  }
  .end-cta {
    margin-top: 8px;
    display: inline-flex; align-items: center; gap: 12px;
    padding: ${isTall ? '24px 44px' : '16px 34px'};
    border-radius: ${isTall ? '18px' : '13px'};
    background: #9bd0b6; color: #12231b;
    font-size: ${isTall ? '36px' : '23px'}; font-weight: 700;
    box-shadow: 0 5px 0 #0b1410;
  }

  /* Crisp oversized cursor */
  #cursor {
    position: absolute; left: 0; top: 0; width: ${isTall ? '68px' : '46px'}; height: ${isTall ? '68px' : '46px'};
    pointer-events: none; z-index: 60;
    transform-origin: 6px 4px;
    filter: drop-shadow(0 6px 10px rgba(0,0,0,0.28));
  }
  #ripple {
    position: absolute; left: 0; top: 0;
    width: ${isTall ? '84px' : '56px'}; height: ${isTall ? '84px' : '56px'};
    border-radius: 50%; border: 3px solid #1b4d3a;
    background: rgba(27,77,58,0.14);
    pointer-events: none; z-index: 55;
    transform-origin: center center;
  }

  /* Clean bottom timeline bar */
  .progress-track {
    position: absolute; left: 0; right: 0; bottom: 0; height: 5px;
    background: rgba(28,36,30,0.12); z-index: 80;
  }
  .progress-fill {
    width: 100%; height: 100%; transform-origin: left center;
    background: #1b4d3a;
  }
  #fadeMask {
    position: absolute; inset: 0; background: #161a17; pointer-events: none; z-index: 90; opacity: 0;
  }
</style>
</head>
<body>
<div class="stage" id="stage">
  <!-- SCENE 1: Hook & Right-Click Capture -->
  <section class="scene bg-light" id="s1">
    <div class="grid">
      <div class="copy">
        <div class="brand-row" id="s1-brand"><span class="mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></span><span class="brand-name">Quick Notes</span></div>
        <h1 class="headline">
          <span class="hl-line"><span class="hl-inner" id="s1-h1">Save the quote.</span></span>
          <span class="hl-line"><span class="hl-inner" id="s1-h2"><span class="accent-wrap"><span class="accent-bg" id="s1-hl"></span>Keep the source.</span></span></span>
        </h1>
        <p class="sub" id="s1-sub">Select text and right-click to save it to Inbox with its original link.</p>
        <div class="chips" id="s1-chips">
          <div class="chip"><b>✓</b> Right-click capture</div>
          <div class="chip"><b>✓</b> Source link kept</div>
        </div>
      </div>
      <div class="slot">
        <div class="article-card" id="s1-article">
          <div class="ab-bar">
            <span class="ab-dot"></span><span class="ab-dot"></span><span class="ab-dot"></span>
            <span class="ab-url">fieldnotes.example / study</span>
          </div>
          <div class="ab-body">
            <div class="ab-meta"><span>FIELD NOTES</span><span>№ 07</span></div>
            <div class="ab-art"></div>
            <h3>The spacing effect</h3>
            <p>How often should you revisit a new idea? <span class="quote-mark" id="s1-quote">A short review tomorrow can be more useful than reading the same paragraph twice today.</span></p>
          </div>
          <div class="ctx-menu" id="s1-menu">
            <div class="ctx-row">✓ Keep source link</div>
            <div class="ctx-btn" id="s1-savebtn"><span class="mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></span>Save to Quick Notes<span class="enter">↵</span></div>
          </div>
        </div>
        <div class="device" id="s1-device">
          <img id="s1-img" alt="">
        </div>
      </div>
    </div>
  </section>

  <!-- SCENE 2: Quote -> Task (real checkbox clicks) -->
  <section class="scene bg-cream" id="s2">
    <div class="grid">
      <div class="copy">
        <div class="brand-row" id="s2-brand"><span class="mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></span><span class="brand-name">Quick Notes</span></div>
        <h1 class="headline">
          <span class="hl-line"><span class="hl-inner" id="s2-h1">Turn a quote</span></span>
          <span class="hl-line"><span class="hl-inner" id="s2-h2"><span class="accent-wrap"><span class="accent-bg" id="s2-hl"></span>into a task.</span></span></span>
        </h1>
        <p class="sub" id="s2-sub">Check off tasks inside the note while reading beside the page in the side panel.</p>
        <div class="chips" id="s2-chips">
          <div class="chip"><b>✓</b> Checklists</div>
          <div class="chip"><b>✓</b> Side panel</div>
        </div>
      </div>
      <div class="slot" id="s2-slot">
        <div class="device" id="s2-device">
          <img id="s2-img0" alt="">
          <img id="s2-img1" alt="">
          <img id="s2-img2" alt="">
        </div>
      </div>
    </div>
  </section>

  <!-- SCENE 3: Night Desk Dark Mode -->
  <section class="scene bg-night" id="s3">
    <div class="grid">
      <div class="copy">
        <div class="brand-row" id="s3-brand"><span class="mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></span><span class="brand-name">Quick Notes</span></div>
        <h1 class="headline">
          <span class="hl-line"><span class="hl-inner" id="s3-h1">A notepad</span></span>
          <span class="hl-line"><span class="hl-inner" id="s3-h2"><span class="accent-wrap"><span class="accent-bg" id="s3-hl"></span>for every tab.</span></span></span>
        </h1>
        <p class="sub" id="s3-sub">Open in an instant. Works completely offline in light archival paper or dark desk mode.</p>
        <div class="keys" id="s3-keys">
          <div class="kbd" id="k-ctrl">Ctrl</div><span>+</span>
          <div class="kbd" id="k-shift">Shift</div><span>+</span>
          <div class="kbd" id="k-q">Q</div>
        </div>
        <div class="chips" id="s3-chips">
          <div class="chip"><b>✓</b> No account</div>
          <div class="chip"><b>✓</b> Local IndexedDB</div>
        </div>
      </div>
      <div class="slot" id="s3-slot">
        <div class="device" id="s3-device">
          <img id="s3-img" alt="">
        </div>
      </div>
    </div>
  </section>

  <!-- SCENE 4: Ranked Search -->
  <section class="scene bg-light" id="s4">
    <div class="grid">
      <div class="copy">
        <div class="brand-row" id="s4-brand"><span class="mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></span><span class="brand-name">Quick Notes</span></div>
        <h1 class="headline">
          <span class="hl-line"><span class="hl-inner" id="s4-h1">Remember</span></span>
          <span class="hl-line"><span class="hl-inner" id="s4-h2"><span class="accent-wrap"><span class="accent-bg" id="s4-hl"></span>one word?</span></span></span>
        </h1>
        <p class="sub" id="s4-sub">Find the exact card instantly with ranked full-text search and live match highlights.</p>
        <div id="s4-pro"><span class="pro-pill">Pro after 7-day trial · $2.99 once</span></div>
        <div class="chips" id="s4-chips">
          <div class="chip"><b>✓</b> Search</div>
          <div class="chip"><b>✓</b> Folders</div>
        </div>
      </div>
      <div class="slot" id="s4-slot">
        <div class="device" id="s4-device">
          <img id="s4-i0" alt="">
          <img id="s4-i1" alt="">
          <img id="s4-i2" alt="">
          <img id="s4-i3" alt="">
          <img id="s4-i4" alt="">
        </div>
      </div>
    </div>
  </section>

  <!-- SCENE 5: Backup & Ownership -->
  <section class="scene bg-cream" id="s5">
    <div class="grid">
      <div class="copy">
        <div class="brand-row" id="s5-brand"><span class="mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></span><span class="brand-name">Quick Notes</span></div>
        <h1 class="headline">
          <span class="hl-line"><span class="hl-inner" id="s5-h1">Take your</span></span>
          <span class="hl-line"><span class="hl-inner" id="s5-h2"><span class="accent-wrap"><span class="accent-bg" id="s5-hl"></span>notes with you.</span></span></span>
        </h1>
        <p class="sub" id="s5-sub">Export anytime in JSON, Markdown, or plain text. No cloud lock-in, ever.</p>
        <div class="chips" id="s5-chips">
          <div class="chip"><b>✓</b> JSON</div>
          <div class="chip"><b>✓</b> Markdown</div>
          <div class="chip"><b>✓</b> Plain text</div>
        </div>
      </div>
      <div class="slot" id="s5-slot">
        <div class="device" id="s5-device">
          <img id="s5-img" alt="">
          <div class="hl-ring" id="s5-ring"></div>
        </div>
      </div>
    </div>
  </section>

  <!-- SCENE 6: End Card -->
  <section class="scene bg-night" id="s6">
    <div class="end-wrap">
      <div class="end-lockup">
        <div class="end-mark" id="s6-mark"><svg viewBox="0 0 24 24"><path d="M14 1 4 14h7l-1 9 10-13h-7z"/></svg></div>
        <div class="end-title" id="s6-title">Quick Notes</div>
      </div>
      <p class="end-sub" id="s6-sub">Chrome · Edge · Offline-first · 20 local versions per note</p>
      <div class="end-cta" id="s6-cta">Get Quick Notes · Free to start</div>
    </div>
  </section>

  <div id="ripple"></div>
  <svg id="cursor" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M4 3l21 12-9.2 1.8L11.6 26 4 3z" fill="#fdfcf8" stroke="#1c241e" stroke-width="2.4" stroke-linejoin="round"/>
  </svg>
  <div class="progress-track"><div class="progress-fill" id="progressFill"></div></div>
  <div id="fadeMask"></div>
</div>

<script>
const CFG = ${payload};
const el = (id) => document.getElementById(id);

// Bind real high-DPI captures
el('s1-img').src = CFG.states.inbox;
el('s2-img0').src = CFG.states.editor0;
el('s2-img1').src = CFG.states.editor1;
el('s2-img2').src = CFG.states.editor2;
el('s3-img').src = CFG.states.notesDark;
el('s4-i0').src = CFG.states.notesLight;
el('s4-i1').src = CFG.states.search1;
el('s4-i2').src = CFG.states.search2;
el('s4-i3').src = CFG.states.search3;
el('s4-i4').src = CFG.states.search4;
el('s5-img').src = CFG.states.backup;

// Measure real element centers once all scenes are visible at rest (before hiding inactive scenes)
const MEASURE = {};
window.__measureAll = function () {
  const s = el('stage').getBoundingClientRect();
  const rel = (r) => ({ x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 });
  MEASURE.saveBtn = rel(el('s1-savebtn').getBoundingClientRect());

  const slotPoint = (slotId, anchor) => {
    const r = el(slotId).getBoundingClientRect();
    return { x: r.left - s.left + r.width * anchor.x, y: r.top - s.top + r.height * anchor.y };
  };
  MEASURE.task0 = slotPoint('s2-slot', CFG.anchors.task0);
  MEASURE.task1 = slotPoint('s2-slot', CFG.anchors.task1);
  MEASURE.search = slotPoint('s4-slot', CFG.anchors.searchInput);
  MEASURE.backup = slotPoint('s5-slot', CFG.anchors.backupBtn);

  // Position backup highlight ring over real Download button
  const sr = el('s5-slot').getBoundingClientRect();
  const ring = el('s5-ring');
  const rw = sr.width * 0.85;
  const rh = sr.height * 0.082;
  ring.style.width = rw + 'px';
  ring.style.height = rh + 'px';
  ring.style.left = (sr.width * CFG.anchors.backupBtn.x - rw / 2) + 'px';
  ring.style.top = (sr.height * CFG.anchors.backupBtn.y - rh / 2) + 'px';
};

// Smooth deterministic easing helpers
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutExpo = (x) => (x === 1 ? 1 : 1 - Math.pow(2, -10 * x));
const easeOutBack = (x) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const lerp = (a, b, p) => a + (b - a) * p;

function revealCopy(prefix, t, t0) {
  el(prefix + '-brand').style.opacity = easeOutCubic(prog(t, t0, t0 + 0.35));
  el(prefix + '-brand').style.transform = 'translate3d(0,' + lerp(16, 0, easeOutCubic(prog(t, t0, t0 + 0.35))) + 'px,0)';
  const h1 = easeOutExpo(prog(t, t0 + 0.06, t0 + 0.52));
  const h2 = easeOutExpo(prog(t, t0 + 0.16, t0 + 0.62));
  el(prefix + '-h1').style.transform = 'translate3d(0,' + lerp(110, 0, h1) + '%,0)';
  el(prefix + '-h2').style.transform = 'translate3d(0,' + lerp(110, 0, h2) + '%,0)';
  el(prefix + '-hl').style.transform = 'scaleX(' + easeOutCubic(prog(t, t0 + 0.42, t0 + 0.85)) + ')';
  const sub = easeOutCubic(prog(t, t0 + 0.28, t0 + 0.72));
  el(prefix + '-sub').style.opacity = sub;
  el(prefix + '-sub').style.transform = 'translate3d(0,' + lerp(18, 0, sub) + 'px,0)';
  const ch = easeOutCubic(prog(t, t0 + 0.45, t0 + 0.85));
  el(prefix + '-chips').style.opacity = ch;
  el(prefix + '-chips').style.transform = 'translate3d(0,' + lerp(16, 0, ch) + 'px,0)';
}

function showCursor(x, y, scale = 1, opacity = 1) {
  const c = el('cursor');
  c.style.opacity = opacity;
  c.style.transform = 'translate3d(' + (x - 6) + 'px,' + (y - 4) + 'px,0) scale(' + scale + ')';
}

function showRipple(x, y, p, dark = false) {
  const r = el('ripple');
  if (p <= 0 || p >= 1) {
    r.style.opacity = 0;
    return;
  }
  const sz = CFG.isTall ? 42 : 28;
  r.style.borderColor = dark ? '#9bd0b6' : '#1b4d3a';
  r.style.background = dark ? 'rgba(155,208,182,0.18)' : 'rgba(27,77,58,0.16)';
  r.style.opacity = (1 - p) * 0.9;
  r.style.transform = 'translate3d(' + (x - sz) + 'px,' + (y - sz) + 'px,0) scale(' + lerp(0.35, 1.45, easeOutCubic(p)) + ')';
}

window.__renderAt = function (t) {
  if (!MEASURE.saveBtn) window.__measureAll();

  const W = CFG.width, H = CFG.height;
  el('progressFill').style.transform = 'scaleX(' + clamp(t / 30) + ')';
  el('progressFill').style.background = (t >= 12.1 && t < 17.8) || t >= 27.3 ? '#9bd0b6' : '#1b4d3a';

  // Scene visibility + smooth transitions (no jump cuts, zero wobble at rest)
  const s1 = el('s1'), s2 = el('s2'), s3 = el('s3'), s4 = el('s4'), s5 = el('s5'), s6 = el('s6');

  // --- SCENE 1 (0 - 6.0) ---
  s1.style.display = t < 6.4 ? 'block' : 'none';
  if (t < 6.4) {
    s1.style.zIndex = 1;
    revealCopy('s1', t, 0.05);

    const artIn = easeOutCubic(prog(t, 0.1, 0.6));
    const artOut = easeInOutCubic(prog(t, 2.72, 3.25));
    el('s1-article').style.opacity = artIn * (1 - artOut);
    el('s1-article').style.transform = 'translate3d(' + lerp(0, -48, artOut) + 'px,' + lerp(34, 0, artIn) + 'px,0) scale(' + lerp(0.96, 1, artIn) + ')';

    // Highlighter sweep across quote
    const qP = easeInOutCubic(prog(t, 0.45, 1.35));
    el('s1-quote').style.backgroundSize = (qP * 100).toFixed(2) + '% 100%';

    // Context menu pops cleanly
    const menuIn = easeOutBack(prog(t, 1.55, 1.92));
    el('s1-menu').style.opacity = prog(t, 1.55, 1.75) * (1 - artOut);
    el('s1-menu').style.transform = 'translate3d(0,' + lerp(16, 0, clamp(menuIn, 0, 1.05)) + 'px,0) scale(' + lerp(0.88, 1, clamp(menuIn, 0, 1.06)) + ')';

    // Real Inbox device glides smoothly into exact resting spot (0,0) — rock steady afterwards
    const devIn = easeOutExpo(prog(t, 2.78, 3.38));
    el('s1-device').style.opacity = prog(t, 2.78, 3.05);
    el('s1-device').style.transform = 'translate3d(' + lerp(72, 0, devIn) + 'px,0,0) scale(' + lerp(0.97, 1, devIn) + ')';
  }

  // --- SCENE 2 (5.8 - 12.2) ---
  s2.style.display = t >= 5.5 && t < 12.4 ? 'block' : 'none';
  if (t >= 5.5 && t < 12.4) {
    const enter = easeInOutCubic(prog(t, 5.65, 6.2));
    s2.style.zIndex = 2;
    s2.style.clipPath = enter < 1 ? 'inset(0 0 0 ' + ((1 - enter) * 100).toFixed(2) + '%)' : 'none';
    revealCopy('s2', t, 5.95);
    const devIn = easeOutExpo(prog(t, 5.9, 6.5));
    el('s2-device').style.transform = 'translate3d(' + lerp(48, 0, devIn) + 'px,0,0)';
    // Real consecutive screenshots swapping instantaneously on click frame!
    el('s2-img0').style.opacity = t < 7.8 ? 1 : 0;
    el('s2-img1').style.opacity = t >= 7.8 && t < 9.45 ? 1 : 0;
    el('s2-img2').style.opacity = t >= 9.45 ? 1 : 0;
  }

  // --- SCENE 3 (11.7 - 18.2) — Circular iris reveal into Night Desk! ---
  s3.style.display = t >= 11.6 && t < 18.4 ? 'block' : 'none';
  if (t >= 11.6 && t < 18.4) {
    const iris = easeInOutCubic(prog(t, 11.7, 12.38));
    s3.style.zIndex = 3;
    const rad = lerp(0, Math.hypot(W, H), iris);
    s3.style.clipPath = iris < 1 ? 'circle(' + rad.toFixed(1) + 'px at ' + (CFG.isTall ? '50% 60%' : '72% 50%') + ')' : 'none';
    revealCopy('s3', t, 12.1);

    const kIn = easeOutCubic(prog(t, 12.45, 12.9));
    el('s3-keys').style.opacity = kIn;
    const press = (t >= 13.3 && t < 13.52) ? 1 - Math.abs((t - 13.41) / 0.11) : 0;
    ['k-ctrl', 'k-shift', 'k-q'].forEach((id) => {
      el(id).style.transform = 'translate3d(0,' + (press * 3).toFixed(2) + 'px,0)';
    });

    const devIn = easeOutExpo(prog(t, 12.0, 12.65));
    el('s3-device').style.transform = 'translate3d(0,' + lerp(44, 0, devIn) + 'px,0)';
  }

  // --- SCENE 4 (17.7 - 23.8) — Ranked Search ---
  s4.style.display = t >= 17.6 && t < 24.0 ? 'block' : 'none';
  if (t >= 17.6 && t < 24.0) {
    const enter = easeInOutCubic(prog(t, 17.7, 18.22));
    s4.style.zIndex = 4;
    s4.style.clipPath = enter < 1 ? 'inset(' + ((1 - enter) * 100).toFixed(2) + '% 0 0 0)' : 'none';
    revealCopy('s4', t, 17.95);
    const proP = easeOutCubic(prog(t, 18.35, 18.75));
    el('s4-pro').style.opacity = proP;
    el('s4-pro').style.transform = 'translate3d(0,' + lerp(12, 0, proP) + 'px,0)';

    const devIn = easeOutExpo(prog(t, 17.9, 18.5));
    el('s4-device').style.transform = 'translate3d(' + lerp(42, 0, devIn) + 'px,0,0)';

    // Live typing frames from real running popup
    const active =
      t < 19.45 ? 0 : t < 19.72 ? 1 : t < 20.0 ? 2 : t < 20.3 ? 3 : 4;
    for (let i = 0; i < 5; i++) el('s4-i' + i).style.opacity = i === active ? 1 : 0;
  }

  // --- SCENE 5 (23.3 - 27.6) — Backup & Ownership ---
  s5.style.display = t >= 23.2 && t < 27.8 ? 'block' : 'none';
  if (t >= 23.2 && t < 27.8) {
    const enter = easeInOutCubic(prog(t, 23.3, 23.82));
    s5.style.zIndex = 5;
    s5.style.clipPath = enter < 1 ? 'inset(0 ' + ((1 - enter) * 100).toFixed(2) + '% 0 0)' : 'none';
    revealCopy('s5', t, 23.55);
    const devIn = easeOutExpo(prog(t, 23.5, 24.1));
    el('s5-device').style.transform = 'translate3d(' + lerp(-42, 0, devIn) + 'px,0,0)';
    const ringP = easeOutCubic(prog(t, 25.1, 25.45)) * (1 - prog(t, 26.8, 27.15));
    el('s5-ring').style.opacity = ringP;
  }

  // --- SCENE 6 (27.1 - 30.0) — End Card ---
  s6.style.display = t >= 27.0 ? 'block' : 'none';
  if (t >= 27.0) {
    const enter = easeInOutCubic(prog(t, 27.1, 27.55));
    s6.style.zIndex = 6;
    const rad = lerp(0, Math.hypot(W, H), enter);
    s6.style.clipPath = enter < 1 ? 'circle(' + rad.toFixed(1) + 'px at 50% 50%)' : 'none';

    const mP = easeOutBack(prog(t, 27.38, 27.82));
    el('s6-mark').style.opacity = prog(t, 27.38, 27.55);
    el('s6-mark').style.transform = 'scale(' + lerp(0.55, 1, clamp(mP, 0, 1.08)) + ')';

    const tP = easeOutExpo(prog(t, 27.6, 28.05));
    el('s6-title').style.opacity = prog(t, 27.6, 27.78);
    el('s6-title').style.transform = 'translate3d(' + lerp(-24, 0, tP) + 'px,0,0)';

    const sP = easeOutCubic(prog(t, 27.88, 28.25));
    el('s6-sub').style.opacity = sP;
    el('s6-sub').style.transform = 'translate3d(0,' + lerp(14, 0, sP) + 'px,0)';

    const cP = easeOutBack(prog(t, 28.05, 28.45));
    el('s6-cta').style.opacity = prog(t, 28.05, 28.22);
    el('s6-cta').style.transform = 'scale(' + lerp(0.86, 1, clamp(cP, 0, 1.05)) + ')';
  }

  // --- Shared Cursor Choreography ---
  let cOp = 0, cx = W + 80, cy = H + 80, cScale = 1;
  let rOp = 0, rx = 0, ry = 0, rDark = false;

  if (t >= 1.65 && t < 3.1) {
    const move = easeInOutCubic(prog(t, 1.65, 2.32));
    const out = prog(t, 2.82, 3.1);
    cx = lerp(W * 0.96, MEASURE.saveBtn.x, move);
    cy = lerp(H * 0.85, MEASURE.saveBtn.y, move);
    cOp = (1 - out) * prog(t, 1.65, 1.82);
    if (t >= 2.52 && t < 2.7) cScale = lerp(1, 0.84, Math.sin(prog(t, 2.52, 2.7) * Math.PI));
    if (t >= 2.58 && t < 3.05) { rx = MEASURE.saveBtn.x; ry = MEASURE.saveBtn.y; rOp = prog(t, 2.58, 3.05); }
  } else if (t >= 6.85 && t < 10.6) {
    const p0 = easeInOutCubic(prog(t, 6.85, 7.55));
    const p1 = easeInOutCubic(prog(t, 8.45, 9.2));
    const out = prog(t, 10.2, 10.6);
    if (t < 8.45) {
      cx = lerp(W * 0.94, MEASURE.task0.x, p0);
      cy = lerp(H * 0.72, MEASURE.task0.y, p0);
    } else {
      cx = lerp(MEASURE.task0.x, MEASURE.task1.x, p1);
      cy = lerp(MEASURE.task0.y, MEASURE.task1.y, p1);
    }
    cOp = prog(t, 6.85, 7.05) * (1 - out);
    if (t >= 7.72 && t < 7.9) cScale = lerp(1, 0.84, Math.sin(prog(t, 7.72, 7.9) * Math.PI));
    if (t >= 9.37 && t < 9.55) cScale = lerp(1, 0.84, Math.sin(prog(t, 9.37, 9.55) * Math.PI));
    if (t >= 7.78 && t < 8.28) { rx = MEASURE.task0.x; ry = MEASURE.task0.y; rOp = prog(t, 7.78, 8.28); }
    if (t >= 9.43 && t < 9.93) { rx = MEASURE.task1.x; ry = MEASURE.task1.y; rOp = prog(t, 9.43, 9.93); }
  } else if (t >= 18.4 && t < 20.6) {
    const m = easeInOutCubic(prog(t, 18.4, 19.05));
    const out = prog(t, 20.2, 20.6);
    cx = lerp(W * 0.92, MEASURE.search.x, m);
    cy = lerp(H * 0.56, MEASURE.search.y, m);
    cOp = prog(t, 18.4, 18.6) * (1 - out);
    if (t >= 19.12 && t < 19.3) cScale = lerp(1, 0.84, Math.sin(prog(t, 19.12, 19.3) * Math.PI));
    if (t >= 19.18 && t < 19.62) { rx = MEASURE.search.x; ry = MEASURE.search.y; rOp = prog(t, 19.18, 19.62); }
  } else if (t >= 24.3 && t < 26.8) {
    const m = easeInOutCubic(prog(t, 24.3, 25.0));
    const out = prog(t, 26.4, 26.8);
    cx = lerp(W * 0.9, MEASURE.backup.x, m);
    cy = lerp(H * 0.82, MEASURE.backup.y, m);
    cOp = prog(t, 24.3, 24.5) * (1 - out);
  }

  showCursor(cx, cy, cScale, cOp);
  showRipple(rx, ry, rOp, rDark);

  // Clean gentle fade-in (0 - 0.25s) and fade-out (29.75 - 30.0s)
  const fadeIn = 1 - prog(t, 0, 0.25);
  const fadeOut = prog(t, 29.75, 30.0);
  el('fadeMask').style.opacity = Math.max(fadeIn, fadeOut).toFixed(3);
};
</script>
</body>
</html>`;
}

async function renderFrames() {
  const { chromium } = await import(
    pathToFileURL(path.join(REPO_ROOT, 'node_modules', 'playwright', 'index.mjs')).href
  );

  const browser = await chromium.launchPersistentContext('', {
    headless: true,
    channel: 'chromium',
    args: [
      '--disable-extensions-except=' + REPO_ROOT,
      '--load-extension=' + REPO_ROOT,
      '--no-first-run',
      '--no-default-browser-check'
    ]
  });

  try {
    console.log('Capturing high-DPI running popup states...');
    const assets = await captureExtensionAssets(browser);
    const fieldSvgDataUri =
      'data:image/svg+xml;base64,' +
      readFileSync(path.join(REPO_ROOT, 'landing/public/assets/field.svg')).toString('base64');

    for (const target of TARGETS) {
      const dir = path.join(FRAMES_ROOT, target.key);
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });

      const page = await browser.newPage();
      await page.setViewportSize({ width: target.width, height: target.height });
      await page.setContent(buildCompositionHtml(target.width, target.height, assets, fieldSvgDataUri), {
        waitUntil: 'load'
      });
      // Ensure every embedded PNG data URI is fully decoded and measure rest anchors while all scenes are laid out
      await page.evaluate(async () => {
        await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
        window.__measureAll();
      });

      const cdp = await browser.newCDPSession(page);
      console.log(`Rendering ${TOTAL_FRAMES} frames for ${target.key} (${target.width}x${target.height})...`);
      const t0 = Date.now();
      for (let i = 0; i < TOTAL_FRAMES; i++) {
        const t = i / FPS;
        await page.evaluate((time) => window.__renderAt(time), t);
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 94
        });
        writeFileSync(path.join(dir, String(i).padStart(4, '0') + '.jpg'), Buffer.from(data, 'base64'));
        if ((i + 1) % 150 === 0) {
          console.log(`  ${target.key}: ${i + 1}/${TOTAL_FRAMES} frames (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
        }
      }
      await cdp.detach().catch(() => {});
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

function encodeVideos() {
  for (const target of TARGETS) {
    const dir = path.join(FRAMES_ROOT, target.key);
    if (!existsSync(path.join(dir, '0000.jpg'))) {
      throw new Error('Missing rendered frames in ' + dir);
    }
    mkdirSync(path.dirname(target.out), { recursive: true });
    const res = spawnSync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-framerate',
        String(FPS),
        '-start_number',
        '0',
        '-i',
        path.join(dir, '%04d.jpg'),
        '-frames:v',
        String(TOTAL_FRAMES),
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '17',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        target.out
      ],
      { cwd: REPO_ROOT, stdio: 'inherit' }
    );
    if (res.status !== 0) {
      throw res.error || new Error('ffmpeg encode failed for ' + target.key);
    }
    console.log('  ok  ' + path.relative(REPO_ROOT, target.out));
  }
}

if (!encodeOnly) {
  await renderFrames();
}
if (!renderOnly) {
  encodeVideos();
  if (!encodeOnly) {
    rmSync(FRAMES_ROOT, { recursive: true, force: true });
  }
}
