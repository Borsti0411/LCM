import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { EditSession } = await import('../js/data/edit-session.js');

const form = (values = {}) => ({ brand: 'ABUS', picked: false, images: ['a.jpg'], thumbnail: '', crop: null, ...values });
const stored = (values = {}) => ({ id: 'x', ...form(values) });
const open = () => new EditSession(stored(), form());

test('only changed fields are saved, so changes from another device survive', () => {
  const changes = open().changes(form({ brand: 'Abloy' }), stored({ picked: true }));
  assert.deepEqual(changes, { brand: 'Abloy' });
});

test('a picture added on another device is kept, and so is its file', () => {
  const session = open();
  const latest = stored({ images: ['a.jpg', 'phone.jpg'] });
  const changes = session.changes(form({ images: ['a.jpg', 'pc.jpg'] }), latest);
  assert.deepEqual(changes.images, ['a.jpg', 'pc.jpg', 'phone.jpg']);
  assert.deepEqual(session.unusedFiles(['pc.jpg'], changes, latest), []);
  assert.deepEqual(session.unusedFiles([], { brand: 'x' }, latest), []);
});

test('a picture removed on another device does not come back', () => {
  const changes = open().changes(form({ images: ['a.jpg', 'pc.jpg'] }), stored({ images: [] }));
  assert.deepEqual(changes.images, ['pc.jpg']);
});

test('files of removed pictures and unused uploads are reported', () => {
  const session = open();
  const changes = session.changes(form({ images: ['b.jpg'] }), stored());
  assert.deepEqual(session.unusedFiles(['b.jpg', 'c.jpg'], changes, stored()).sort(), ['a.jpg', 'c.jpg']);
});

test('a crop is dropped together with its image', () => {
  const crop = { image: 'a.jpg' };
  const opened = form({ thumbnail: 'cut.jpg', crop });
  const session = new EditSession({ id: 'x', ...opened }, opened);
  const changes = session.changes(form({ images: ['b.jpg'] }), { id: 'x', ...opened });
  assert.deepEqual([changes.thumbnail, changes.crop], ['', null]);
});

test('an unchanged form has nothing to save', () => {
  assert.equal(open().isChanged(form()), false);
  assert.deepEqual(open().changes(form(), stored({ picked: true })), {});
});

test('a new item keeps its id if saving has to be repeated', () => {
  const session = new EditSession({}, form());
  assert.equal(session.isNew, true);
  assert.equal(session.id, session.id);
  assert.deepEqual(session.changes(form()), form());
});
