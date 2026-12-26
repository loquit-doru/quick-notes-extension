/**
 * Nothing user-visible ships in English only.
 *
 * This exists because reviewing "the toast calls" twice missed the labels built
 * inside template literals: translateShell walks only the original markup, so
 * anything rendered later never gets translated, and no test said otherwise.
 * Searching for the pattern you expect is not the same as checking the category
 * you are fixing — so this checks the category.
 *
 * A new string that genuinely must stay as-is (a brand, a glyph) goes in ALLOWED
 * with a reason. Growing that list is a deliberate act; forgetting t() is not.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const FILES = [
  'popup/popup.js',
  'popup/views.js',
  'popup/community.js',
  'popup/editor-tools.js'
];

/** Strings that are deliberately never translated. */
const ALLOWED = new Set([
  'Quick Notes',        // product name
  'Quick Notes Pro',    // product name
  'ExtensionPay',       // third-party service
  'Stripe'              // third-party service
]);

const PATTERNS = [
  // title="…" / aria-label="…" / placeholder="…" written into rendered markup
  [/(?:title|aria-label|placeholder)="([A-Z][A-Za-z][^"${}]{2,70}?)"/g, 'attribute in rendered markup'],
  // element.textContent = 'Some English'
  [/\.(?:textContent|innerText)\s*=\s*'([A-Z][^'${}]{2,70})'/g, 'textContent assignment'],
  // showToast('Some English') — the family that started this
  [/show(?:Toast|LimitWarning)\(\s*'([A-Za-z][^'${}]{2,70})'/g, 'toast or limit warning'],
  // prompt('Rename folder', ...)
  [/\bprompt\(\s*'([A-Z][^'${}]{2,70})'/g, 'prompt dialog'],
  // Hardcoded Romanian text outside shared/language.js
  [/'([^']*\b(?:Prea multe|încercări|chitanța|Restaurează)\b[^']*)'/gi, 'hardcoded Romanian string']
];

/** English-looking literal, its file and line, for every match we are not told to allow. */
function findUntranslated(useAllowlist = true) {
  const hits = [];
  for (const file of FILES) {
    const src = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    for (const [pattern, kind] of PATTERNS) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(src))) {
        const text = match[1].trim();
        if (!text || (useAllowlist && ALLOWED.has(text))) continue;
        const line = src.slice(0, match.index).split('\n').length;
        hits.push(`${file}:${line} [${kind}] ${text}`);
      }
    }
  }
  return hits;
}

describe('translation coverage', () => {
  it('leaves no user-visible string outside t()', () => {
    assert.deepEqual(findUntranslated(), []);
  });

  it('is looking at real code, not an empty read', () => {
    // Without this, a typo in a path or a regex that matches nothing would make
    // the check above pass for the wrong reason. Dropping the allowlist must
    // surface the brand strings we know are in there.
    const raw = findUntranslated(false);
    assert.ok(
      raw.some((hit) => hit.endsWith('Quick Notes')),
      `scanner found nothing it should have: ${raw.length} raw hits`
    );
  });
});
