/**
 * Two things the list has to say without words: which notes are pinned, and
 * whether there is more below.
 *
 * Both were invisible. Pinning was marked only by a small glyph beside the
 * title, so finding a pinned note meant reading every row — the work pinning
 * exists to skip. And the list clipped dead against the tab bar, which reads as
 * a rendering fault rather than as "scroll me".
 *
 * These assert the distinction rather than the exact colours, so retheming is
 * free but removing the distinction is not.
 */
import { test, expect, seedNotes, waitForPopupReady, popupUrl } from '../helpers/extension-playwright.js';
import type { Page } from '@playwright/test';

const LONG = 'A reasonably long note body so the list is taller than the popup. ';

async function seedAndOpen(p: Page, extensionId: string) {
  await p.setViewportSize({ width: 400, height: 600 });
  await seedNotes(p, [
    { id: 'pin-1', title: 'Pinned one', content: 'short', pinned: true },
    { id: 'plain-1', title: 'Plain one', content: LONG.repeat(2) },
    { id: 'plain-2', title: 'Plain two', content: LONG.repeat(2) },
    { id: 'plain-3', title: 'Plain three', content: LONG.repeat(2) },
    { id: 'plain-4', title: 'Plain four', content: LONG.repeat(2) }
  ]);
  await p.goto(popupUrl(extensionId));
  await waitForPopupReady(p, { foldersVisible: false });
}

test('a pinned note is distinguishable from an ordinary one without reading it', async ({ popupPage: p, extensionId }) => {
  await seedAndOpen(p, extensionId);

  const style = await p.evaluate(() => {
    const read = (sel: string) => {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { background: cs.backgroundColor, shadow: cs.boxShadow };
    };
    return { pinned: read('.note-card.pinned'), plain: read('.note-card:not(.pinned)') };
  });

  expect(style.pinned, 'no pinned card rendered').not.toBeNull();
  expect(style.plain, 'no ordinary card rendered').not.toBeNull();
  expect(style.pinned!.background).not.toBe(style.plain!.background);
  expect(style.pinned!.shadow).not.toBe('none');
  expect(style.plain!.shadow).toBe('none');
});

test('the list fades at the bottom only while there is more to scroll to', async ({ popupPage: p, extensionId }) => {
  await seedAndOpen(p, extensionId);

  const main = p.locator('.main');
  await expect(main).toHaveClass(/has-more/);
  expect(await main.evaluate((el) => getComputedStyle(el).maskImage)).not.toBe('none');

  // At the end of the list there is nothing more to promise, so the fade must go
  // — a permanent one would dim the last note for no reason.
  await main.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(main).not.toHaveClass(/has-more/);
  expect(await main.evaluate((el) => getComputedStyle(el).maskImage)).toBe('none');
});


test('search puts the best match first, even over a pinned note', async ({ popupPage: p, extensionId }) => {
  // The pinned note matches only in its body. Before ranking it came first
  // regardless, because the list sorts pinned-then-recent and search only
  // filtered that order - so the note actually titled 'Invoice' sat below it.
  await p.setViewportSize({ width: 400, height: 600 });
  await seedNotes(p, [
    { id: 'pinned-body', title: 'Weekly errands', content: 'remember to send the invoice', pinned: true },
    { id: 'exact-title', title: 'Invoice', content: 'nothing else here' }
  ]);
  await p.goto(popupUrl(extensionId));
  await waitForPopupReady(p, { foldersVisible: false });

  await p.locator('#searchInput').fill('invoice');
  await expect(p.locator('.note-card')).toHaveCount(2);
  await expect(p.locator('.note-card').first()).toHaveAttribute('data-id', 'exact-title');
});