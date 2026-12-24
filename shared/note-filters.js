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
export function searchableText(note) {
  if (!note) return '';
  const tasks = Array.isArray(note.tasks) ? note.tasks.map((task) => task?.text) : [];
  let text = [note.title, note.content, ...tasks, note.contextUrl, note.contextTitle]
    .filter(Boolean)
    .join(' ')
    .replace(/<[^>]*>/g, ' ');
  for (const [pattern, char] of ENTITIES) text = text.replace(pattern, char);
  return text.replace(/\s+/g, ' ').trim();
}

/** Case-insensitive match over everything the note displays. An empty query filters nothing. */
export function noteMatchesQuery(note, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  if (!note) return false;
  return searchableText(note).toLowerCase().includes(q);
}
