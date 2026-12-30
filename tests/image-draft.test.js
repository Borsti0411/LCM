import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { ImageDraft } = await import('../js/data/image-draft.js');

/** A server whose uploads finish when the test says so */
function fakeServer() {
  const removed = [];
  const waiting = [];
  return {
    removed,
    finishUpload: (name) => waiting.shift()(name),
    upload: () => new Promise((resolve) => waiting.push(resolve)),
    remove: (names) => removed.push(...names),
  };
}
const nextTick = () => new Promise((resolve) => setImmediate(resolve));

test('an upload that finishes after closing is deleted again', async () => {
  const server = fakeServer();
  const draft = new ImageDraft({ images: ['a'] }, server, () => {});
  const adding = draft.add(() => 'blob');
  await nextTick();
  assert.equal(draft.isBusy, true);
  draft.discard();
  server.finishUpload('late');
  await adding;
  assert.deepEqual(draft.values.images, ['a']);
  assert.deepEqual(server.removed, ['late']);
});

test('the draft is busy until the last upload has finished', async () => {
  const server = fakeServer();
  const draft = new ImageDraft({}, server, () => {});
  const both = [draft.add(() => '1'), draft.add(() => '2')];
  await nextTick();
  server.finishUpload('a');
  await both[0];
  assert.equal(draft.isBusy, true);
  server.finishUpload('b');
  await both[1];
  assert.equal(draft.isBusy, false);
  assert.deepEqual(draft.uploads, ['a', 'b']);
});

test('a failed upload does not block the form', async () => {
  const draft = new ImageDraft({}, { upload: () => Promise.reject(new Error('full')), remove() {} }, () => {});
  await assert.rejects(draft.add(() => 'blob'));
  assert.equal(draft.isBusy, false);
});

test('a cropped image becomes the preview, another preview drops the crop', async () => {
  const draft = new ImageDraft({ images: ['a', 'b'] }, fakeServer(), () => {});
  await draft.cropAt(1, async (image) => ({ thumbnail: 'cut', crop: { image } }));
  assert.deepEqual(draft.values, { images: ['b', 'a'], thumbnail: 'cut', crop: { image: 'b' } });
  assert.equal(draft.previewAt(0), 'cut');
  draft.usePreview(1);
  assert.deepEqual(draft.values, { images: ['a', 'b'], thumbnail: '', crop: null });
});

test('a crop is ignored if its image was removed in the meantime', async () => {
  const server = fakeServer();
  const draft = new ImageDraft({ images: ['a'] }, server, () => {});
  await draft.cropAt(0, async (image) => {
    draft.remove(0);
    return { thumbnail: 'cut', crop: { image } };
  });
  assert.deepEqual(draft.values.images, []);
  assert.deepEqual(server.removed, ['cut']);
});
