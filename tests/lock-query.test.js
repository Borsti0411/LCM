import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { DEFAULT_CHOICE, queryLocks, SORT_ORDERS } = await import('../js/data/lock-query.js');

const locks = [
  { inventoryNumber: '#10', brand: 'ABUS', belt: 'white', keyCount: 0, housing: 'padlock', picked: true, purchasePrice: 5, createdAt: 1 },
  { inventoryNumber: '#2', brand: 'Zeiss', belt: 'black_1', keyCount: 3, housing: 'euro_double', forSale: true, createdAt: 3 },
  { inventoryNumber: '#3', brand: 'Evva', ownership: 'sold', keyCard: true, mastering: '4:1', createdAt: 2 },
];
const numbers = (choice = {}, search) =>
  queryLocks(locks, { ...DEFAULT_CHOICE, ...choice }, search).map((lock) => lock.inventoryNumber.slice(1)).join(' ');

test('sold locks only appear on request', () => {
  assert.equal(numbers(), '2 10');
  assert.equal(numbers({ ownership: 'gone' }), '3');
  assert.equal(numbers({ ownership: 'all' }), '2 3 10');
});

test('every filter', () => {
  const all = { ownership: 'all' };
  assert.equal(numbers({ ...all, belt: 'none' }), '3');
  assert.equal(numbers({ ...all, housing: 'padlock' }), '10');
  assert.equal(numbers({ ...all, keys: 'with' }), '2');
  assert.equal(numbers({ ...all, keys: 'without' }), '10');
  assert.equal(numbers({ ...all, keys: 'unknown' }), '3');
  assert.equal(numbers({ ...all, status: 'picked' }), '10');
  assert.equal(numbers({ ...all, status: 'not_picked' }), '2 3');
  assert.equal(numbers({ ...all, status: 'for_sale' }), '2');
  assert.equal(numbers({ ...all, status: 'key_card' }), '3');
  assert.equal(numbers({ ...all, status: 'mastering' }), '3');
  assert.equal(numbers({ ...all, lpu: 'unknown' }), '2 3 10');
});

test('every sort order', () => {
  const sorted = (sort) => numbers({ ownership: 'all', sort });
  assert.equal(sorted('name'), '10 3 2');
  assert.equal(sorted('belt'), '2 10 3');
  assert.equal(sorted('keys'), '2 10 3');
  assert.equal(sorted('price'), '10 2 3');
  assert.equal(sorted('newest'), '2 3 10');
  Object.keys(SORT_ORDERS).forEach(sorted);
});

test('the search needs all words, in any order and spelling', () => {
  assert.equal(numbers({}, 'padlock abus'), '10');
  assert.equal(numbers({}, 'euro-double'), '2');
  assert.equal(numbers({}, 'abus zeiss'), '');
});
