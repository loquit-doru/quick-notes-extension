/**
 * Search has to look at what the user sees, not at how it is stored.
 *
 * Note content is the editor's innerHTML, and the clipper escapes <, > and &
 * before saving. So a naive substring match over content both invents hits
 * ("br" finds every line break) and hides real ones (a clipped "<div" is
 * stored as "&lt;div"). These cases pin both directions.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { searchableText, noteMatchesQuery } from '../../shared/note-filters.js';

const note = (over = {}) => ({ title: '', content: '', tasks: [], ...over });

describe('searchableText', () => {
  it('drops the markup the editor produces', () => {
    assert.equal(searchableText(note({ content: 'line one<br>line two' })), 'line one line two');
    assert.equal(searchableText(note({ content: '<strong>bold</strong>' })), 'bold');
    assert.equal(searchableText(note({ content: '<span class="x">text</span>' })), 'text');
  });

  it('brings back characters the clipper escaped', () => {
    assert.equal(searchableText(note({ content: '&lt;div&gt;' })), '<div>');
    assert.equal(searchableText(note({ content: 'Tom &amp; Jerry' })), 'Tom & Jerry');
    assert.equal(searchableText(note({ content: 'a&nbsp;b' })), 'a b');
  });

  it('does not double-decode an escaped ampersand', () => {
    // "&amp;lt;" is a literal "&lt;" the user typed, not a less-than sign.
    assert.equal(searchableText(note({ content: '&amp;lt;' })), '&lt;');
  });

  it('includes the title, tasks and page context', () => {
    const text = searchableText(note({
      title: 'Groceries',
      content: 'milk',
      tasks: [{ text: 'buy bread' }],
      contextUrl: 'https://example.com/shop',
      contextTitle: 'Example Shop'
    }));
    for (const part of ['Groceries', 'milk', 'buy bread', 'example.com/shop', 'Example Shop']) {
      assert.ok(text.includes(part), `missing: ${part}`);
    }
  });
});

describe('noteMatchesQuery', () => {
  it('does not match a tag name that never appears on screen', () => {
    // No visible word here contains 'br', 'strong' or 'span' as a substring.
    const n = note({ title: 'Shopping', content: 'milk<br>eggs' });
    assert.equal(noteMatchesQuery(n, 'br'), false);
    assert.equal(noteMatchesQuery(n, 'strong'), false);
    assert.equal(noteMatchesQuery(n, 'span'), false);
  });

  it('matches text the user can actually see', () => {
    const n = note({ title: 'Shopping', content: '<strong>milk</strong><br>bread' });
    assert.equal(noteMatchesQuery(n, 'milk'), true);
    assert.equal(noteMatchesQuery(n, 'bread'), true);
    assert.equal(noteMatchesQuery(n, 'shopping'), true);
  });

  it('finds a clipped code snippet by what was selected', () => {
    const n = note({ title: 'Snippet', content: '&lt;div class=&quot;row&quot;&gt;' });
    assert.equal(noteMatchesQuery(n, '<div'), true);
    assert.equal(noteMatchesQuery(n, 'class="row"'), true);
  });

  it('ignores case and surrounding whitespace', () => {
    const n = note({ title: 'Réunion', content: 'Notas en Español' });
    assert.equal(noteMatchesQuery(n, '  ESPAÑOL '), true);
    assert.equal(noteMatchesQuery(n, 'réunion'), true);
  });

  it('treats an empty query as no filter', () => {
    assert.equal(noteMatchesQuery(note({ title: 'x' }), ''), true);
    assert.equal(noteMatchesQuery(note({ title: 'x' }), '   '), true);
  });

  it('survives a note with missing fields', () => {
    assert.equal(noteMatchesQuery({}, 'anything'), false);
    assert.equal(noteMatchesQuery(null, 'anything'), false);
  });
});
