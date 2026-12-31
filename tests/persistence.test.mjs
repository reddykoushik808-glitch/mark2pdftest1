import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSnapshot,
  createDocument,
  importProject,
  listVersions,
  deleteDocument,
  duplicateDocument,
  ensureInitialDocument,
  getDocument,
  getPreferences,
  listDocuments,
  putDocument,
  putPreferences,
} from '../src/features/docs/storage/database.ts';

test('initializes with a sample README document', async () => {
  const init = await ensureInitialDocument();
  assert.ok(init.document.id);
  assert.equal(init.document.name, 'README.md');
  assert.match(init.document.content, /^# Make 2 PDF/);
  assert.equal(init.documents.length, 1);
  assert.deepEqual(init.preferences.tabOrder, ['editor', 'preview', 'design']);
});

test('creates, updates, lists and deletes documents', async () => {
  const doc = createDocument({ name: 'Notes.md', content: '# Notes\nHello' });
  await putDocument(doc);
  assert.equal((await getDocument(doc.id))?.content, '# Notes\nHello');
  assert.ok((await listDocuments()).some((d) => d.id === doc.id));

  await putDocument({ ...doc, content: '# Notes\nUpdated', updatedAt: Date.now() + 1 });
  assert.equal((await getDocument(doc.id))?.content, '# Notes\nUpdated');

  await deleteDocument(doc.id);
  assert.equal(await getDocument(doc.id), null);
});

test('duplicates a document with a distinct id and name', async () => {
  const doc = createDocument({ name: 'Spec.md', content: '# Spec' });
  await putDocument(doc);
  const copy = await duplicateDocument(doc.id);
  assert.ok(copy);
  assert.notEqual(copy.id, doc.id);
  assert.equal(copy.name, 'Spec (copy).md');
  assert.equal(copy.content, '# Spec');
  await deleteDocument(doc.id);
  await deleteDocument(copy.id);
});

test('imports a project and its versions without overwriting the original', async () => {
  const original = createDocument({ name: 'Project.md', content: 'Draft', layout: { pageNumbers: true } });
  await putDocument(original);
  await addSnapshot(original);
  const updated = { ...original, content: 'Final' };
  await putDocument(updated);
  const copy = await importProject(updated, await listVersions(original.id));
  assert.notEqual(copy.id, original.id);
  assert.equal((await getDocument(copy.id))?.layout?.pageNumbers, true);
  assert.equal((await listVersions(copy.id))[0].snapshot.content, 'Draft');
  assert.equal((await getDocument(original.id))?.content, 'Final');
  await deleteDocument(copy.id);
  assert.deepEqual(await listVersions(copy.id), []);
  await deleteDocument(original.id);
});

test('persists workspace preferences with validation', async () => {
  await putPreferences({ appTheme: 'dark', editorWidth: 35, previewWidth: 40 });
  const prefs = await getPreferences();
  assert.equal(prefs.appTheme, 'dark');
  assert.equal(prefs.editorWidth, 35);
  assert.equal(prefs.previewWidth, 40);
  await putPreferences({ appTheme: 'light' });
});
