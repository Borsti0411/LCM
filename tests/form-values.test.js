import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { findErrors, parseInput, resolveContradictions } = await import('../js/data/form-values.js');

const lock = (values) => ({ inventoryNumber: '#1', mastering: '', ...values });

test('typed texts become values', () => {
  assert.equal(parseInput({ type: 'number' }, ' 3 '), 3);
  assert.equal(parseInput({ type: 'number' }, ''), null);
  assert.ok(Number.isNaN(parseInput({ type: 'number' }, '-1')));
  assert.equal(parseInput({ type: 'url' }, 'example.org'), 'https://example.org');
  assert.equal(parseInput({ type: 'mastering' }, '4 / 1'), '4:1');
  assert.equal(parseInput({ type: 'text', name: 'inventoryNumber' }, '7'), '#7');
});

test('mistakes are named', () => {
  assert.deepEqual(findErrors(lock(), []), {});
  assert.deepEqual(
    Object.keys(findErrors(lock({ inventoryNumber: '', mastering: 'abc', keyCount: NaN, salePrice: NaN, videoUrl: 'javascript:1' }), [])),
    ['inventoryNumber', 'mastering', 'keyCount', 'salePrice', 'videoUrl'],
  );
  assert.deepEqual(Object.keys(findErrors({ kind: 'tool', name: '' }, [])), ['name']);
});

test('an inventory number can only be used once', () => {
  const errors = findErrors(lock({ inventoryNumber: '#12A' }), [{ inventoryNumber: '#12a', brand: 'ABUS' }]);
  assert.equal(errors.inventoryNumber, 'Already used by ABUS.');
});

test('a sold lock is no longer for sale', () => {
  assert.equal(resolveContradictions(lock({ ownership: 'sold', forSale: true })).forSale, false);
  assert.equal(resolveContradictions(lock({ ownership: '', forSale: true })).forSale, true);
});
