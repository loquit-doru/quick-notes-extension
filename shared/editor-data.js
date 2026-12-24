export const NOTE_COLORS = ['mint', 'amber', 'rose', 'sky', 'iris'];

export function noteColor(value) {
  return NOTE_COLORS.includes(value) ? value : '';
}

export function normalizeTasks(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks.filter(t => typeof t?.text === 'string' && t.text.trim())
    .map(t => ({ text: t.text.trim(), done: t.done === true }));
}

export function taskText(tasks) {
  return normalizeTasks(tasks).map(t => (t.done ? '- [x] ' : '- [ ] ') + t.text).join('\n');
}

// Only editable fields belong in version history. Do not retain removed URLs.
export function versionFields(note) {
  return { title: note.title, content: note.content, tasks: normalizeTasks(note.tasks) };
}

export function previousVersions(versions, before, after) {
  const prior = versionFields(before);
  if (JSON.stringify(prior) === JSON.stringify(versionFields(after))) return versions;
  if (!prior.content && !prior.tasks.length && (!prior.title || prior.title === 'Untitled')) return versions;
  return [{ ...prior, savedAt: before.updatedAt }, ...versions].slice(0, 20);
}

export function draftChanges(draft, sanitize) {
  const title = draft.title.trim().replace(/^[a-z]/, c => c.toUpperCase()) || 'Untitled';
  const content = sanitize(draft.content).replace(
    /^((?:<[^>]*>)*\s*)([a-z])/, (_, prefix, c) => prefix + c.toUpperCase()
  );
  return {
    title, content, tasks: normalizeTasks(draft.tasks),
    ...(draft.color !== undefined && { color: noteColor(draft.color) }),
    ...(draft.removeContext && { contextUrl: null, contextTitle: null, contextFavicon: null })
  };
}
