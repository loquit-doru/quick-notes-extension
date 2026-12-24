import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { languages, t } from '../../shared/language.js';

// The translation table is a pipe-delimited block inside a template literal:
// one row per string, one column per language, matched purely by position.
// Nothing throws when a row is malformed — t() either falls back to the English
// key or, if a pipe goes missing mid-row, serves a neighbouring language's text.
// Neither is visible from the outside, so the shape is checked at the source.
const SOURCE = readFileSync(new URL('../../shared/language.js', import.meta.url), 'utf8');
const START = SOURCE.indexOf('new Map(`') + 'new Map(`'.length;
const TABLE = SOURCE.slice(START, SOURCE.indexOf('`', START));
const rows = TABLE.split('\n');

describe('translation table shape', () => {
  it('found the table', () => {
    assert.ok(START > 'new Map(`'.length - 1, 'table opening not found');
    assert.ok(rows.length > 100, `expected the full table, got ${rows.length} rows`);
  });

  it('gives every row one column per language', () => {
    const wrong = rows
      .map((line, i) => ({ line, n: line.split('|').length, lineNo: i + 3 }))
      .filter(r => r.n !== languages.length);
    assert.deepEqual(
      wrong.map(r => `L${r.lineNo}: ${r.n} cols — ${r.line.slice(0, 48)}`),
      [],
      'a row whose column count drifts shifts every language after the gap'
    );
  });

  it('leaves no cell empty or padded', () => {
    const bad = [];
    rows.forEach((line, i) => {
      line.split('|').forEach((cell, col) => {
        if (cell !== cell.trim() || cell === '') {
          bad.push(`L${i + 3} ${languages[col]}: "${cell}"`);
        }
      });
    });
    // A CRLF conversion would land a trailing \r in every last column.
    assert.deepEqual(bad, []);
  });

  it('keeps every placeholder in all languages', () => {
    const missing = [];
    rows.forEach((line, i) => {
      const cells = line.split('|');
      const holders = cells[0].match(/\{\w+\}/g) || [];
      cells.slice(1).forEach((cell, idx) => {
        for (const h of holders) {
          if (!cell.includes(h)) missing.push(`L${i + 3} ${languages[idx + 1]}: ${h} lost in "${cell}"`);
        }
      });
    });
    // "{x} notes left" without {x} tells a Spanish user nothing about how many.
    assert.deepEqual(missing, []);
  });

  it('declares no English key twice', () => {
    const seen = new Map();
    const dupes = [];
    rows.forEach((line, i) => {
      const key = line.split('|')[0].toLowerCase();
      if (seen.has(key)) dupes.push(`L${i + 3} repeats L${seen.get(key)}: ${key}`);
      else seen.set(key, i + 3);
    });
    // The Map is keyed on the English cell, so a repeat silently wins.
    assert.deepEqual(dupes, []);
  });
});

describe('translation lookup', () => {
  it('substitutes the placeholder in every language', () => {
    for (const lang of languages) {
      assert.match(t('{x} notes left', 3, lang), /3/, `${lang} dropped the count`);
    }
  });

  it('falls back to English for a key it does not know', () => {
    assert.equal(t('Not a real string', '', 'de'), 'Not a real string');
  });
});
