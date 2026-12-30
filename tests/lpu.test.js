import { serverAnswers } from './setup.js';
import assert from 'node:assert/strict';
import { before, test } from 'node:test';

const { filledInByLink, takeOver } = await import('../js/data/lpu-takeover.js');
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
      ['ABUS', 'E50', '', 'orange', 0, 'pin_tumbler', 'eeeeeeee'],
      ['Citadel', 'N', '', 'orange', 0, 'pin_tumbler', 'eeeeeeee'],
      ['Citadel', '', 'padlock', 'yellow', 0, 'pin_tumbler', 'ffffffff'],
    ],
  };
  serverAnswers['lpu-changelog'] = [];
  await loadLpu();
});

test('an entry with several models counts once', () => assert.equal(lpuEntryCount(), 6));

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

test('locks of the same entry know each other', () => {
  assert.deepEqual(findLpuEntry({ brand: 'ABUS', model: 'E50' }).otherNames, ['Citadel N']);
  assert.deepEqual(findLpuEntry({ brand: 'ABUS', model: '55/40' }).otherNames, []);
});

test('an entry for a whole brand is proposed, but not assumed', () => {
  const lock = { brand: 'Citadel', model: 'CB 40', belt: 'yellow' };
  assert.equal(lpuState(lock), 'unknown');
  const change = proposeLpuChange(lock);
  assert.equal(change.text, 'LPU entry "Citadel, padlock" will be assigned');
  assert.equal(lpuState({ ...lock, ...change.fields }), 'match');
  assert.equal(proposeLpuChange({ ...lock, lpuAccepted: change.acceptedKey }), null);
});

test('choosing another entry replaces the values of the one saved before', () => {
  const citadel = findLpuEntry({ lpuUrl: lpuUrl('ffffffff') });
  const choose = (saved) => takeOver(saved, filledInByLink(saved), citadel).values;
  const saved = { belt: 'orange', danPoints: '0', mechanism: 'pin_tumbler', lpuUrl: lpuUrl('eeeeeeee') };
  assert.deepEqual([choose(saved).belt, choose(saved).lpuUrl], ['yellow', lpuUrl('ffffffff')]);
  assert.equal(choose({ ...saved, belt: 'green' }).belt, 'green'); // Chosen by the user
  assert.equal(choose({ ...saved, lpuUrl: 'https://example.org' }).lpuUrl, 'https://example.org');
});
