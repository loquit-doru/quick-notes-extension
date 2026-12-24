import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftChanges, normalizeTasks, previousVersions, taskText } from '../../shared/editor-data.js';

test('legacy notes and malformed tasks normalize to a safe checklist', () => {
  assert.deepEqual(normalizeTasks(), []);
  assert.deepEqual(normalizeTasks([null, {}, { text: ' ' }, { text: ' X ', done: 'false' }]), [{ text: 'X', done: false }]);
  assert.equal(taskText([{ text: 'Finish', done: true }]), '- [x] Finish');
});

test('history excludes empty placeholders, metadata-only changes and removed page details', () => {
  const empty = { title: 'Untitled', content: '' };
  const entry = { title: 'Recipe', content: 'Flour', updatedAt: 123, contextUrl: 'https://example.org/' };
  assert.deepEqual(previousVersions([], empty, entry), []);
  assert.deepEqual(previousVersions([], entry, { ...entry, pinned: true }), []);
  assert.deepEqual(previousVersions([], entry, { ...entry, content: 'Sugar' }), [
    { title: 'Recipe', content: 'Flour', tasks: [], savedAt: 123 }
  ]);
});

test('history keeps the latest 20 snapshots including task-only edits', () => {
  let versions = [];
  for (let i = 0; i < 30; i++) {
    const before = { title: 'List', content: '', updatedAt: i };
    versions = previousVersions(versions, before, { ...before, tasks: [{ text: 'Task' }] });
  }
  assert.equal(versions.length, 20);
  assert.equal(versions[0].savedAt, 29);
  assert.equal(versions.at(-1).savedAt, 10);
});

test('recovering a draft preserves nested formatting and clears a removed context', () => {
  const result = draftChanges({ title: ' test ', content: '<div><b>hello</b></div>', removeContext: true }, value => value);
  assert.deepEqual(result, { title: 'Test', content: '<div><b>Hello</b></div>', contextUrl: null,
    contextTitle: null, contextFavicon: null, tasks: [] });
});
