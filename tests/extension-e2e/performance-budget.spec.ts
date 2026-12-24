/**
 * Speed is this extension's whole pitch, and until now nothing enforced it.
 * popup.js measures its own open time and shows it to the user, but no check
 * ever failed because that number grew.
 *
 * The budget is on the MARGINAL cost per note, not on wall-clock time. An
 * absolute threshold measures the machine as much as the code and goes flaky on
 * a loaded CI box; subtracting an empty-popup baseline taken in the same run
 * cancels that out. Measured over six repetitions the marginal cost held
 * between 0.190 and 0.217 ms/note - a spread of about 7%.
 *
 * The ceiling below sits above that spread but below the 0.325 ms/note this
 * cost before .note-card gained content-visibility, so dropping that rule fails
 * this test rather than quietly making every user wait longer.
 */
import { test, expect, seedNotes, popupUrl, type SeedNote } from '../helpers/extension-playwright.js';

const BUDGET_MS_PER_NOTE = 0.28;
const SAMPLE_SIZE = 200;
const BODY = 'Meeting notes with a reasonable amount of text so the preview and search have something to chew on. ';

const notes = (n: number): SeedNote[] => Array.from({ length: n }, (_, i) => ({
  id: `budget-${i}`,
  title: `Note number ${i} about something`,
  content: BODY.repeat(3),
  pinned: i % 20 === 0
}));

test('opening the popup costs no more than the budget per stored note', async ({ popupPage: p, extensionId }) => {
  test.setTimeout(120_000);

  // addInitScript runs before documentElement exists, so poll rather than observe.
  await p.addInitScript(() => {
    const tick = () => {
      if (document.body && document.body.dataset.ready === 'true') {
        (window as any).__readyAt = performance.now();
      } else {
        setTimeout(tick, 1);
      }
    };
    tick();
  });

  const openOnce = async () => {
    await p.goto(popupUrl(extensionId));
    await p.waitForFunction(() => (window as any).__readyAt != null, { timeout: 30_000 });
    return p.evaluate(() => (window as any).__readyAt as number);
  };
  const medianOfThree = async () => {
    const runs = [await openOnce(), await openOnce(), await openOnce()];
    return runs.sort((a, b) => a - b)[1];
  };

  const baseline = await medianOfThree();
  await seedNotes(p, notes(SAMPLE_SIZE));
  const loaded = await medianOfThree();

  const perNote = (loaded - baseline) / SAMPLE_SIZE;
  console.log(
    `popup ready: ${Math.round(baseline)}ms empty, ${Math.round(loaded)}ms with ` +
    `${SAMPLE_SIZE} notes -> ${perNote.toFixed(3)} ms/note (budget ${BUDGET_MS_PER_NOTE})`
  );

  expect(loaded, 'the popup got slower with notes, not faster - measurement is wrong').toBeGreaterThan(baseline);
  expect(perNote).toBeLessThan(BUDGET_MS_PER_NOTE);
});
