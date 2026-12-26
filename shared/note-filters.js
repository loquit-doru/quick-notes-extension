// Pure list/review filter helpers (no DOM, no chrome APIs)

import { REVIEW_STATUS } from './config.js';
import { noteMatchesCurrentDomain, noteMatchesCurrentPage } from './url-utils.js';

export function isArchivedNote(note) {
  return note?.reviewStatus === REVIEW_STATUS.ARCHIVED;
}

export function isBrowsableNote(note) {
  return !isArchivedNote(note);
}

/** Default reviewStatus for notes created via db.createNote(). */
export function getNewNoteReviewStatus() {
  return REVIEW_STATUS.NEW;
}

/** reviewStatus applied when migrating legacy notes without the field. */
export function getMigratedReviewStatus(note) {
  return note?.reviewStatus ?? REVIEW_STATUS.REVIEWED;
}

/**
 * Filter notes for list views (default, needs-review, archived, page, site).
 * @param {Array<object>} noteList
 * @param {{ listViewFilter?: string, tabContext?: object|null }} options
 */
export function applyListFilters(noteList, options = {}) {
  const { listViewFilter = 'default', tabContext = null } = options;
  let result = [...noteList];

  if (listViewFilter === 'archived') {
    return result.filter(isArchivedNote);
  }

  result = result.filter(isBrowsableNote);

  if (listViewFilter === 'needs-review') {
    return result.filter((n) => n.reviewStatus === REVIEW_STATUS.NEW);
  }
  if (listViewFilter === 'page' && tabContext) {
    return result.filter((n) => noteMatchesCurrentPage(n, tabContext));
  }
  if (listViewFilter === 'site' && tabContext) {
    return result.filter((n) => noteMatchesCurrentDomain(n, tabContext));
  }

  return result;
}

/** Count of notes that would show in Inbox pill. */
export function countNeedsReview(notes) {
  return notes.filter((n) => n.reviewStatus === REVIEW_STATUS.NEW && isBrowsableNote(n)).length;
}

// Decoded last to last: "&amp;lt;" is a literal "&lt;" the user typed, not a "<".
const ENTITIES = [
  [/&nbsp;/g, ' '],
  [/&lt;/g, '<'],
  [/&gt;/g, '>'],
  [/&quot;/g, '"'],
  [/&#0*39;|&apos;/g, "'"],
  [/&amp;/g, '&']
];

/**
 * The text a note actually shows on screen.
 *
 * Content is the editor's innerHTML and the clipper escapes <, > and & before
 * saving, so matching the stored string directly both invents hits ("br" finds
 * every line break) and hides real ones (a clipped "<div" sits there as
 * "&lt;div"). Tags come out first, then the escapes go back in — the other
 * order would strip the user's own angle brackets.
 */
function cleanSpace(value) {
  if (!value) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

/** Tags out first, then escapes back in - the other order eats the user's own angle brackets. */
function plainText(value) {
  if (!value) return '';
  let text = String(value).replace(/<[^>]*>/g, ' ');
  for (const [pattern, char] of ENTITIES) text = text.replace(pattern, char);
  return cleanSpace(text);
}

export function searchableText(note) {
  if (!note) return '';
  // Only note.content stores HTML; title, tasks and context are plain text.
  const tasks = Array.isArray(note.tasks) ? note.tasks.map((task) => cleanSpace(task?.text)) : [];
  return cleanSpace(
    [cleanSpace(note.title), plainText(note.content), ...tasks, cleanSpace(note.contextUrl), cleanSpace(note.contextTitle)]
      .filter(Boolean)
      .join(' ')
  );
}

/** Case-insensitive match over everything the note displays. An empty query filters nothing. */
export function noteMatchesQuery(note, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  if (!note) return false;
  return searchableText(note).toLowerCase().includes(q);
}


// Where the query was found, most telling first. A note titled "Invoice" is
// what someone typing "invoice" wants; one that mentions it in paragraph four
// is a fallback.
const SCORE_TITLE_EXACT = 100;
const SCORE_TITLE_PREFIX = 80;
const SCORE_TITLE = 60;
const SCORE_TASK = 40;
const SCORE_BODY = 20;
const SCORE_CONTEXT = 10;
// A query can straddle two fields ("groceries bread" over a title and a body)
// and then no single field holds it, but searchableText does. Scoring it last
// rather than zero keeps the result set exactly what noteMatchesQuery accepts.
const SCORE_SPANNING = 5;

function scoreNoteMatch(note, q) {
  const title = cleanSpace(note.title).toLowerCase();
  if (title === q) return SCORE_TITLE_EXACT;
  if (title && title.startsWith(q)) return SCORE_TITLE_PREFIX;
  if (title.includes(q)) return SCORE_TITLE;

  const tasks = Array.isArray(note.tasks) ? note.tasks : [];
  if (tasks.some((task) => cleanSpace(task?.text).toLowerCase().includes(q))) return SCORE_TASK;
  if (plainText(note.content).toLowerCase().includes(q)) return SCORE_BODY;

  const context = cleanSpace([note.contextTitle, note.contextUrl].filter(Boolean).join(' ')).toLowerCase();
  if (context.includes(q)) return SCORE_CONTEXT;

  return searchableText(note).toLowerCase().includes(q) ? SCORE_SPANNING : 0;
}

/**
 * Matching notes, best match first.
 *
 * Ties fall back to the order they arrived in, which the caller has already
 * sorted by pinned and by date - so pinning still decides whenever relevance
 * cannot. The index tiebreak is explicit rather than leaning on sort stability.
 */
export function rankNotesByQuery(notes, query) {
  const list = Array.isArray(notes) ? notes : [];
  const q = (query || '').trim().toLowerCase();
  if (!q) return list.slice();
  return list
    .map((note, index) => ({ note, index, score: note ? scoreNoteMatch(note, q) : 0 }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.note);
}