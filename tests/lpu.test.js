import { serverAnswers } from './setup.js';
import assert from 'node:assert/strict';
import { before, test } from 'node:test';

const { findLpuEntry, loadLpu, lpuEntryCount, lpuState, lpuUrl, proposeLpuChange } = await import('../js/data/lpu.js');

before(async () => {
  serverAnswers['lpu-list'] = {
    date: '2026-12-29',
    locks: [
      ['ABUS', '55/40', '', 'yellow', 0, 'pin_tumbler', 'aaaaaaaa'],
      ['Abloy', 'Protec', '', 'black_3', 30, 'disc_detainer', 'bbbbbbbb'],
      ['Abloy', 'Protec2', '', 'black_3', 30, 'disc_detainer', 'bbbbbbbb'],
      ['Evva', '3KS', 'Old', 'brown', 6, 'slider', 'cccccccc'],
      ['Evva', '3KS', 'New', 'red', 10, 'slider', 'dddddddd'],
    ],
  };
  serverAnswers['lpu-changelog'] = [];
  await loadLpu();
});

test('an entry with several models counts once', () => assert.equal(lpuEntryCount(), 4));

test('a lock is found by its LPU link, whatever its name is', () => {
  assert.equal(findLpuEntry({ brand: 'x', model: 'y', lpuUrl: lpuUrl('dddddddd') }).belt, 'red');
  assert.equal(findLpuEntry({ lpuUrl: 'https://lpubelts.com/#/locks?tab=Red&id=dddddddd' }).belt, 'red');
});

test('without a link only an unambiguous name counts', () => {
  assert.equal(findLpuEntry({ brand: 'abus', model: '55/40 ' }).id, 'aaaaaaaa');
  assert.equal(findLpuEntry({ brand: 'Evva', model: '3KS' }), null);
  assert.equal(findLpuEntry({ brand: 'ABUS', model: '' }), null);
});

test('belt and dan points decide whether a lock matches', () => {
  const lock = { brand: 'Abloy', model: 'Protec', belt: 'black_3', danPoints: 30 };
  assert.equal(lpuState(lock), 'match');
  assert.equal(lpuState({ ...lock, danPoints: 0 }), 'different');
  assert.equal(lpuState({ brand: 'Own', model: 'Design' }), 'unknown');
});

test('a declined change only comes back when the LPU changes its mind', () => {
  const lock = { belt: 'white', lpuUrl: lpuUrl('bbbbbbbb') };
  const change = proposeLpuChange(lock);
  assert.deepEqual(change.fields, { belt: 'black_3', danPoints: 30, lpuUrl: lpuUrl('bbbbbbbb') });
  assert.equal(proposeLpuChange({ ...lock, lpuAccepted: change.acceptedKey }), null);
  assert.ok(proposeLpuChange({ ...lock, lpuAccepted: 'bbbbbbbb|brown|6' }));
  assert.equal(proposeLpuChange({ ...lock, ...change.fields }), null);
});
