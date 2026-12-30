import './setup.js';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

const { store, updateItems } = await import('../js/core/store.js');
const { lpu, syncLpu } = await import('../js/data/lpu.js');

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

/** Records the actions and answers with what the test provides: a value, or a number as error status. */
function useServer(answers) {
  const calls = [];
  globalThis.fetch = async (address) => {
    const action = new URLSearchParams(address.split('?')[1]).get('action') ?? 'github';
    calls.push(action);
    const answer = Array.isArray(answers[action]) ? answers[action].shift() : answers[action];
    if (typeof answer === 'number') return new Response('{}', { status: answer });
    return new Response(JSON.stringify(answer));
  };
  return calls;
}
const list = { date: '2026-12-29', locks: [] };
const counts = { added: 1, changed: 0, removed: 0 };

test('many changes load the collection only once', async () => {
  const calls = useServer({ 'update-item': {}, items: { revision: 1, items: [{ id: 'a' }] } });
  const progress = [];
  await updateItems([{ id: 'a', fields: {} }, { id: 'b', fields: {} }], (count) => progress.push(count));
  assert.deepEqual(calls, ['update-item', 'update-item', 'items']);
  assert.deepEqual(progress, [1, 2]);
  assert.equal(store.locks.length, 1);
});

test('after an error the finished changes are still shown', async () => {
  const calls = useServer({ 'update-item': [{}, 507], items: { revision: 2, items: [] } });
  await assert.rejects(updateItems([{ id: 'a', fields: {} }, { id: 'b', fields: {} }], () => {}), { status: 507 });
  assert.equal(calls.at(-1), 'items');
});

test('the browser downloads the LPU list if the server cannot', async () => {
  const calls = useServer({ 'sync-lpu': [502, counts], github: [[]], 'lpu-list': list, 'lpu-changelog': { entries: 1 } });
  assert.deepEqual(await syncLpu(), counts);
  assert.deepEqual(calls.slice(0, 3), ['sync-lpu', 'github', 'sync-lpu']);
  assert.equal(lpu.date, '2026-12-29');
});

test('a failed sync says that nothing was changed', async () => {
  useServer({ 'sync-lpu': 502, github: 404 });
  await assert.rejects(syncLpu(), { message: 'The LPU list cannot be reached right now. Nothing was changed.' });
});

test('a sync is not reported as done if the new list cannot be loaded', async () => {
  useServer({ 'sync-lpu': [counts], 'lpu-list': 500, 'lpu-changelog': 500 });
  await assert.rejects(syncLpu(), /could not be loaded/);
});
