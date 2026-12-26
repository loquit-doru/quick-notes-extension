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
import { searchableText, noteMatchesQuery, rankNotesByQuery } from '../../shared/note-filters.js';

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

  it('keeps angle brackets and entities in plain-text fields', () => {
    const budget = note({ title: 'Budget <500 and savings >200', content: 'hello' });
    assert.equal(noteMatchesQuery(budget, 'savings'), true);
    const spanned = note({ title: 'a < b', content: 'important middle word', tasks: [{ text: 'c > d' }] });
    assert.equal(noteMatchesQuery(spanned, 'middle'), true);
    assert.equal(searchableText(note({ title: 'x &lt; y' })), 'x &lt; y');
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


/**
 * Results used to come back in the list's own order - pinned first, then most
 * recently edited - so a note whose title IS the query could sit below one that
 * merely mentions it in passing. When someone types, the best match goes first.
 */
describe('rankNotesByQuery', () => {
  const titled = (id, title, content = '') => ({ id, title, content, tasks: [] });

  it('puts a title match above a body-only match', () => {
    const body = titled('body', 'Shopping', 'remember the invoice for the plumber');
    const title = titled('title', 'Invoice template', 'nothing relevant here');
    assert.deepEqual(rankNotesByQuery([body, title], 'invoice').map((n) => n.id), ['title', 'body']);
  });

  it('puts a title that merely contains the query above a body match', () => {
    // Distinct from the case above: this title neither equals nor starts with
    // the query, so it exercises the plain-contains branch on its own.
    const body = titled('body', 'Shopping', 'remember the invoice for the plumber');
    const mid = titled('mid', 'My invoice template');
    assert.deepEqual(rankNotesByQuery([body, mid], 'invoice').map((n) => n.id), ['mid', 'body']);
  });

  it('puts an exact title above a title that merely contains the query', () => {
    const partial = titled('partial', 'Invoice template for retainers');
    const exact = titled('exact', 'Invoice');
    assert.deepEqual(rankNotesByQuery([partial, exact], 'invoice').map((n) => n.id), ['exact', 'partial']);
  });

  it('puts a task match above a body match', () => {
    const body = titled('body', 'Groceries', 'the plumber comes on Tuesday');
    const task = { id: 'task', title: 'Errands', content: '', tasks: [{ text: 'call the plumber', done: false }] };
    assert.deepEqual(rankNotesByQuery([body, task], 'plumber').map((n) => n.id), ['task', 'body']);
  });

  it('drops notes that do not match at all', () => {
    const hit = titled('hit', 'Invoice');
    const miss = titled('miss', 'Groceries', 'bread and milk');
    assert.deepEqual(rankNotesByQuery([hit, miss], 'invoice').map((n) => n.id), ['hit']);
  });

  it('keeps the incoming order when two notes are equally relevant', () => {
    // The caller has already sorted by pinned and by date, so a stable sort
    // means those keep deciding whenever relevance cannot.
    const first = titled('first', 'Invoice A');
    const second = titled('second', 'Invoice B');
    assert.deepEqual(rankNotesByQuery([first, second], 'invoice').map((n) => n.id), ['first', 'second']);
    assert.deepEqual(rankNotesByQuery([second, first], 'invoice').map((n) => n.id), ['second', 'first']);
  });

  it('returns everything untouched for an empty query', () => {
    const all = [titled('a', 'A'), titled('b', 'B')];
    assert.deepEqual(rankNotesByQuery(all, '   ').map((n) => n.id), ['a', 'b']);
  });

  it('still finds a query that straddles two fields', () => {
    // No single field holds 'groceries bread', but the note shows it.
    const note = titled('spanning', 'Groceries', 'bread and milk');
    assert.deepEqual(rankNotesByQuery([note], 'groceries bread').map((n) => n.id), ['spanning']);
  });

  it('never returns fewer notes than noteMatchesQuery accepts', () => {
    // Ranking replaced a plain filter. If scoring ever misses a shape that
    // noteMatchesQuery still matches, results vanish with no other symptom.
    const notes = [
      titled('title', 'Invoice'),
      titled('body', 'Errands', 'pay the invoice on Friday'),
      { id: 'task', title: 'Jobs', content: '', tasks: [{ text: 'invoice the client' }] },
      { id: 'context', title: 'Clip', content: '', tasks: [], contextTitle: 'Invoice portal' },
      { id: 'url', title: 'Clip', content: '', tasks: [], contextUrl: 'https://x.test/invoice' },
      titled('markup', 'Notes', 'an <em>invoice</em> inside markup'),
      titled('entity', 'Notes', 'the &amp; invoice sign'),
      titled('miss', 'Groceries', 'bread and milk')
    ];
    for (const query of ['invoice', 'INVOICE', ' invoice ', '& invoice', 'clip invoice']) {
      const expected = notes.filter((n) => noteMatchesQuery(n, query)).map((n) => n.id).sort();
      const actual = rankNotesByQuery(notes, query).map((n) => n.id).sort();
      assert.deepEqual(actual, expected, `query ${JSON.stringify(query)} lost notes`);
    }
  });

  it('ranks on what the note shows, not on its markup', () => {
    // 'br' must not be found in <br>, and a clipped '<div' must still be found.
    const markup = titled('markup', 'Notes', 'line one<br>line two');
    const real = titled('real', 'Branches', 'about br anches');
    assert.deepEqual(rankNotesByQuery([markup, real], 'br').map((n) => n.id), ['real']);
    const clipped = titled('clipped', 'Snippet', '&lt;div class=&quot;x&quot;&gt;');
    assert.deepEqual(rankNotesByQuery([clipped], '<div').map((n) => n.id), ['clipped']);
  });
});