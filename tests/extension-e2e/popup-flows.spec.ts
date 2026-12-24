/**
 * Extension popup E2E (Playwright).
 *
 * Limitation: opening chrome-extension://…/popup/popup.html directly is NOT the same as
 * toolbar click or Ctrl+Shift+Q. activeTab page context and real toolbar UX require manual QA
 * (see docs/QA_CHECKLIST.md — Manual-only tests).
 */
import {
  attachConsoleMonitor,
  assertNoCriticalErrors
} from '../helpers/console-monitor.js';
import {
  test,
  expect,
  createNoteViaUi,
  openNoteMenu,
  clickNoteMenuAction,
  seedNotes,
  REVIEW_STATUS,
  popupUrl,
  preparePopupPage
} from '../helpers/extension-playwright.js';

test.describe.configure({ mode: 'serial' });

test.describe('A. Popup basics', () => {
  test('loads popup with core controls and trust UI', async ({ popupPage }) => {
    await expect(popupPage.getByRole('button', { name: /New Note/i })).toBeVisible();
    await expect(popupPage.locator('#searchInput')).toBeVisible();
    await expect(popupPage.locator('.folder-pill[data-folder-id="all"]')).toBeVisible();
    await expect(popupPage.locator('.folder-pill[data-folder-id="personal"]')).toBeVisible();
    await expect(popupPage.locator('.folder-pill[data-folder-id="work"]')).toBeVisible();

    await popupPage.locator('#settingsBtn').click();
    await expect(popupPage.locator('#settingsModal')).toBeVisible();
    await expect(popupPage.getByRole('heading', { name: /Privacy & Trust/i })).toBeVisible();
    await popupPage.locator('#closeSettingsBtn').click();
    await expect(popupPage.locator('#settingsModal')).toBeHidden();
  });
});

test.describe('B. Create note', () => {
  test('creates a note and persists after reload', async ({ popupPage, extensionId }) => {
    await createNoteViaUi(popupPage, {
      title: 'E2E Persist Note',
      body: 'Body text for persistence'
    });

    await popupPage.reload({ waitUntil: 'domcontentloaded' });
    await popupPage.locator('#newNoteBtn').waitFor({ state: 'visible', timeout: 30_000 });
    await expect(popupPage.locator('.note-card', { hasText: 'E2E Persist Note' })).toBeVisible();
    await expect(popupPage).toHaveURL(popupUrl(extensionId));
  });
});

test.describe('C. Search', () => {
  test('filters list by search query', async ({ popupPage }) => {
    await createNoteViaUi(popupPage, { title: 'Alpha Search Target' });
    await createNoteViaUi(popupPage, { title: 'Beta Other Note' });
    await createNoteViaUi(popupPage, { title: 'Gamma Third' });

    await popupPage.locator('#searchInput').fill('Alpha Search');
    await popupPage.waitForTimeout(300);

    await expect(popupPage.locator('.note-card', { hasText: 'Alpha Search Target' })).toBeVisible();
    await expect(popupPage.locator('.note-card', { hasText: 'Beta Other Note' })).toHaveCount(0);
    await expect(popupPage.locator('.note-card', { hasText: 'Gamma Third' })).toHaveCount(0);
  });
});

test.describe('D. Personal / Work filters', () => {
  test('shows folder-specific notes', async ({ popupPage }) => {
    await createNoteViaUi(popupPage, { title: 'Personal Only', folderId: 'personal' });
    await createNoteViaUi(popupPage, { title: 'Work Only', folderId: 'work' });

    await popupPage.locator('.folder-pill[data-folder-id="personal"]').click();
    await expect(popupPage.locator('.note-card', { hasText: 'Personal Only' })).toBeVisible();
    await expect(popupPage.locator('.note-card', { hasText: 'Work Only' })).toHaveCount(0);

    await popupPage.locator('.folder-pill[data-folder-id="work"]').click();
    await expect(popupPage.locator('.note-card', { hasText: 'Work Only' })).toBeVisible();
    await expect(popupPage.locator('.note-card', { hasText: 'Personal Only' })).toHaveCount(0);
  });
});

test.describe('E. Inbox workflow', () => {
  test('Done, Inbox count, All Notes, archive, and restore', async ({ popupPage }) => {
    await createNoteViaUi(popupPage, { title: 'Inbox A' });
    await createNoteViaUi(popupPage, { title: 'Inbox B' });
    await createNoteViaUi(popupPage, { title: 'Inbox C' });

    // Inbox moved from a filter pill into the bottom tab bar.
    const inboxTab = popupPage.locator('#tab-inbox');
    await expect(inboxTab).toContainText('Inbox');
    await expect(popupPage.locator('#tabBadge-inbox')).toHaveText('3');

    await inboxTab.click();
    await expect(popupPage.locator('.note-card')).toHaveCount(3);

    const cardA = popupPage.locator('.note-card').filter({ hasText: 'Inbox A' }).first();
    await cardA.locator('.btn-note-done').click();
    await popupPage.waitForTimeout(400);

    await expect(popupPage.locator('#tabBadge-inbox')).toHaveText('2');
    await expect(popupPage.locator('.note-card')).toHaveCount(2);
    await expect(popupPage.locator('.note-card', { hasText: 'Inbox A' })).toHaveCount(0);

    await popupPage.locator('.folder-pill[data-folder-id="all"]').click();
    await expect(popupPage.locator('.note-card')).toHaveCount(3);
    await expect(popupPage.locator('.note-card', { hasText: 'Inbox A' })).toBeVisible();

    await openNoteMenu(popupPage, 'Inbox B');
    await clickNoteMenuAction(popupPage, 'archive');
    await expect(popupPage.locator('.note-card', { hasText: 'Inbox B' })).toHaveCount(0);
    await expect(popupPage.locator('.note-card')).toHaveCount(2);

    await popupPage.locator('#manageFoldersBtn').click();
    await popupPage.locator('[data-overflow-action="archived"]').click();
    await expect(popupPage.locator('.note-card', { hasText: 'Inbox B' })).toBeVisible();

    await openNoteMenu(popupPage, 'Inbox B');
    await clickNoteMenuAction(popupPage, 'restore');

    await popupPage.locator('.folder-pill[data-folder-id="all"]').click();
    await expect(popupPage.locator('.note-card', { hasText: 'Inbox B' })).toBeVisible();
  });
});

test.describe('F. Archive / Restore', () => {
  test('archives and restores from Archived view', async ({ popupPage }) => {
    await createNoteViaUi(popupPage, { title: 'Archive Target' });

    await openNoteMenu(popupPage, 'Archive Target');
    await clickNoteMenuAction(popupPage, 'archive');
    await expect(popupPage.locator('.note-card', { hasText: 'Archive Target' })).toHaveCount(0);

    await popupPage.locator('#manageFoldersBtn').click();
    await popupPage.locator('[data-overflow-action="archived"]').click();
    await expect(popupPage.locator('.note-card', { hasText: 'Archive Target' })).toBeVisible();

    await openNoteMenu(popupPage, 'Archive Target');
    await clickNoteMenuAction(popupPage, 'restore');

    await expect(popupPage.locator('.note-card', { hasText: 'Archive Target' })).toBeVisible();
  });
});

test.describe('G. Page Memory UI', () => {
  test('banner stays hidden without real activeTab context (direct popup)', async ({
    popupPage,
    extensionId
  }) => {
    await seedNotes(popupPage, [
      {
        id: 'pm-page',
        title: 'Page exact',
        reviewStatus: REVIEW_STATUS.REVIEWED,
        contextUrl: 'https://example.com/docs/page',
        contextTitle: 'Example doc'
      },
      {
        id: 'pm-site',
        title: 'Same site',
        reviewStatus: REVIEW_STATUS.REVIEWED,
        contextUrl: 'https://example.com/other',
        contextTitle: 'Other page'
      },
      {
        id: 'pm-other',
        title: 'Other domain',
        reviewStatus: REVIEW_STATUS.REVIEWED,
        contextUrl: 'https://other.test/x',
        contextTitle: 'Elsewhere'
      }
    ]);

    await popupPage.reload({ waitUntil: 'domcontentloaded' });
    await popupPage.locator('#newNoteBtn').waitFor({ state: 'visible', timeout: 30_000 });

    await expect(popupPage.locator('#pageMemorySection')).toBeHidden();

    // URL/page/domain matching logic is covered by npm run test:logic (url-utils).
    // Real Page Memory banner + activeTab capture: manual-only (toolbar / shortcut).
    await expect(popupPage).toHaveURL(popupUrl(extensionId));
  });
});

test.describe('H. Reminder UI / storage', () => {
  test('stores reminder on note and schedules chrome alarm', async ({ popupPage }) => {
    await createNoteViaUi(popupPage, { title: 'Reminder Note' });
    const card = popupPage.locator('.note-card', { hasText: 'Reminder Note' }).first();
    const noteId = await card.getAttribute('data-id');
    expect(noteId).toBeTruthy();

    await card.click();
    await popupPage.locator('#reminderBtn').click();
    await expect(popupPage.locator('#reminderModal')).toBeVisible();

    await popupPage.locator('.reminder-quick-btn[data-minutes="15"]').click();
    const futureLocal = await popupPage.evaluate(() => {
      const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    });
    await popupPage.locator('#reminderDateTime').fill(futureLocal);
    await popupPage.locator('#setReminderBtn').click();
    await expect(popupPage.locator('#reminderModal')).toBeHidden({ timeout: 10_000 });

    await expect
      .poll(
        async () =>
          popupPage.evaluate(async (id) => {
            const { reminders } = await chrome.storage.local.get(['reminders']);
            return reminders?.[id as string]?.time as number | undefined;
          }, noteId!),
        { timeout: 10_000 }
      )
      .toBeGreaterThan(Date.now());

    const noteReminder = await popupPage.evaluate(async (id) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('QuickNotesDB');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      const note = await new Promise<{ reminder?: { time: number } } | undefined>(
        (resolve, reject) => {
          const tx = db.transaction('notes', 'readonly');
          const req = tx.objectStore('notes').get(id as string);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        }
      );
      db.close();
      return note?.reminder?.time;
    }, noteId);

    expect(noteReminder).toBeGreaterThan(Date.now());

    const alarm = await popupPage.evaluate(async (id) => {
      const alarms = await chrome.alarms.getAll();
      return alarms.find((a) => a.name === `reminder_${id}`);
    }, noteId);

    expect(alarm?.scheduledTime).toBeGreaterThan(Date.now());
  });
});

test.describe('J. Primary filter exclusivity', () => {
  test('Inbox and folder filters are mutually exclusive', async ({ popupPage }) => {
    await seedNotes(popupPage, [
      {
        id: 'rev-personal',
        title: 'Review Personal',
        folderId: 'personal',
        reviewStatus: REVIEW_STATUS.NEW
      },
      {
        id: 'rev-work',
        title: 'Review Work',
        folderId: 'work',
        reviewStatus: REVIEW_STATUS.NEW
      },
      {
        id: 'rev-general',
        title: 'Review General',
        folderId: null,
        reviewStatus: REVIEW_STATUS.NEW
      }
    ]);

    await popupPage.reload({ waitUntil: 'domcontentloaded' });
    await popupPage.locator('.folder-pill[data-folder-id="all"]').waitFor({ state: 'visible', timeout: 30_000 });

    const inboxTab = popupPage.locator('#tab-inbox');
    const personalPill = popupPage.locator('.folder-pill[data-folder-id="personal"]');
    const workPill = popupPage.locator('.folder-pill[data-folder-id="work"]');
    const allPill = popupPage.locator('.folder-pill[data-folder-id="all"]');

    await personalPill.click();
    await expect(popupPage.locator('.note-card')).toHaveCount(1);
    await expect(popupPage.locator('.note-card', { hasText: 'Review Personal' })).toBeVisible();

    await inboxTab.click();
    await expect(inboxTab).toHaveAttribute('aria-selected', 'true');
    await expect(popupPage.locator('#tabBadge-inbox')).toHaveText('3');
    await expect(popupPage.locator('.note-card')).toHaveCount(3);

    await workPill.click();
    await expect(workPill).toHaveClass(/active/);
    await expect(inboxTab).toHaveAttribute('aria-selected', 'false');
    await expect(popupPage.locator('.note-card')).toHaveCount(1);
    await expect(popupPage.locator('.note-card', { hasText: 'Review Work' })).toBeVisible();

    await inboxTab.click();
    await expect(inboxTab).toHaveAttribute('aria-selected', 'true');
    await expect(popupPage.locator('.note-card')).toHaveCount(3);

    await personalPill.click();
    await expect(personalPill).toHaveClass(/active/);
    await expect(inboxTab).toHaveAttribute('aria-selected', 'false');
    await expect(popupPage.locator('.note-card')).toHaveCount(1);

    await inboxTab.click();
    await expect(popupPage.locator('.note-card')).toHaveCount(3);

    await allPill.click();
    await expect(allPill).toHaveClass(/active/);
    await expect(inboxTab).toHaveAttribute('aria-selected', 'false');
    await expect(popupPage.locator('.note-card')).toHaveCount(3);

    await inboxTab.click();
    await popupPage.locator('#searchInput').fill('Work');
    await popupPage.waitForTimeout(300);
    await expect(popupPage.locator('.note-card')).toHaveCount(1);
    await expect(popupPage.locator('.note-card', { hasText: 'Review Work' })).toBeVisible();

    await popupPage.locator('#searchInput').fill('');
    await popupPage.waitForTimeout(300);
    await expect(popupPage.locator('.note-card')).toHaveCount(3);
  });
});

test.describe('I. ExtensionPay checkout', () => {
  test('upgrade opens ExtensionPay (no payment)', async (
    { extensionContext, extensionId },
    testInfo
  ) => {
    const page = await extensionContext.newPage();
    const monitor = attachConsoleMonitor(page);
    await preparePopupPage(page, extensionId);

    await page.waitForFunction(
      () => typeof (window as Window & { QuickNotesPro?: { openPaymentPage?: () => void } }).QuickNotesPro?.openPaymentPage === 'function',
      { timeout: 30_000 }
    );

    // Exercise the real upgrade button. The common fixture starts as a paid user.
    await page.evaluate(() => chrome.storage.local.set({ proUnlocked: false }));
    await page.reload();
    await page.locator('#trialUpgradeBtn').click();
    await expect(page.locator('#upgradeBtn')).toBeVisible();

    // A created tab can still be about:blank when Playwright first sees it.
    const paymentPagePromise = extensionContext.waitForEvent('page', { timeout: 30_000 });
    await page.locator('#upgradeBtn').click();
    const paymentPage = await paymentPagePromise;
    try {
      await paymentPage.waitForURL(url => url.hostname === 'extensionpay.com' &&
        url.pathname.includes('/choose-plan'), { waitUntil: 'commit', timeout: 30_000 });
    } finally {
      await paymentPage.close();
    }
    await assertNoCriticalErrors(monitor, page, testInfo.title);
    await page.close();
  });
});

test('Community tools and guided first run preserve notebook data', async ({popupPage: page}) => {
  await page.evaluate(() => chrome.storage.local.set({hasLaunched:false}));
  await page.reload();
  await expect(page.locator('#tourStep')).toHaveText('1 / 3');
  await page.locator('#tourNext').click();
  await expect(page.locator('#tourText')).toContainText('side panel');
  await page.locator('#tourNext').click();
  await expect(page.locator('#tourText')).toContainText('JSON');
  await page.locator('#welcomeStartBtn').click();
  await page.locator('#noteContentEditor').fill('Settings');
  await page.locator('#backBtn').click();
  await page.evaluate(() => chrome.storage.local.set({newsVersion:chrome.runtime.getManifest().version}));
  await page.reload();
  await expect(page.locator('#settingsBtn')).toHaveClass(/news-dot/);
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#news p')).toBeVisible();
  await expect(page.locator('.community a')).toHaveAttribute('href', /^mailto:quicknotes.extension@gmail.com\?subject=Quick%20Notes%20feedback$/);
  await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{value:{writeText:(text:string)=>{document.body.dataset.clip=text}}}));
  if(process.env.QN_BROWSER==='msedge') expect(await page.evaluate(()=>navigator.userAgent)).toMatch(/Edg\//);
  await page.locator('#copyStore').click();
  await expect(page.locator('#copyResult')).toHaveText('Link copied');
  await expect(page.locator('body')).toHaveAttribute('data-clip', process.env.QN_BROWSER==='msedge' ? /microsoftedge.*bpf/ : /chromewebstore.*nompe/);
  for(const [code,label] of Object.entries({ro:'Notiță nouă',de:'Neue Notiz',es:'Nueva nota',it:'Nuova nota',fr:'Nouvelle note',pt:'Nova nota',en:'New note'})) {
    await page.locator('#uiLanguage').selectOption(code);
    await expect(page.locator('html')).toHaveAttribute('lang',code);
    await expect(page.locator('#newNoteBtn')).toContainText(label);
    if(code==='ro') {
      const menu = await page.evaluate(async () => (await import('/shared/capture.js')).selectionMenu());
      expect(menu[0].title).toEqual('Salvează în Quick Notes');
    }
    await expect(page.locator('.note-card').first()).toContainText('Settings');
    await expect(page.locator('#settingsBtn')).not.toHaveClass(/news-dot/);
    await page.locator('#settingsBtn').click();
  }
});
