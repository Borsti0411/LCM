import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { inventoryNumberForCopy, itemName, needsKeyLabels, nextInventoryNumber, normalizeInventoryNumber, parseMastering } = await import(
  '../js/data/items.js'
);

const locks = (...numbers) => numbers.map((inventoryNumber) => ({ inventoryNumber }));

test('inventory numbers always start with one #', () => {
  assert.equal(normalizeInventoryNumber('012a'), '#012a');
  assert.equal(normalizeInventoryNumber(' ## 012a '), '#012a');
  assert.equal(normalizeInventoryNumber('#'), '');
});

test('the next number continues after the highest one', () => {
  assert.equal(nextInventoryNumber([]), '#001');
  assert.equal(nextInventoryNumber(locks('#009', '#002')), '#010');
  assert.equal(nextInventoryNumber(locks('#012a', '#012b')), '#013');
  assert.equal(nextInventoryNumber(locks('#EU-7')), '#EU-8');
});

test('the copy of a half gets the next free letter', () => {
  assert.equal(inventoryNumberForCopy('#012a', locks('#012a')), '#012b');
  assert.equal(inventoryNumberForCopy('#012a', locks('#012a', '#012b')), '#012c');
  assert.equal(inventoryNumberForCopy('#012A', locks('#012A')), '#012B');
  assert.equal(inventoryNumberForCopy('#012', locks('#012')), '#013');
});

test('mastering is stored as a ratio', () => {
  assert.equal(parseMastering('4:1'), '4:1');
  assert.equal(parseMastering('4 / 1'), '4:1');
  assert.equal(parseMastering('04:01:00'), '4:1'); // Excel reads 4:1 as a time
  assert.equal(parseMastering('4:1 (Pin:Wafer)'), '4:1');
  assert.equal(parseMastering('Yes'), 'yes');
  assert.equal(parseMastering(''), '');
  assert.equal(parseMastering('four to one'), null);
});

test('an item without brand and model is named by its description', () => {
  assert.equal(itemName({ brand: 'ABUS', model: '55/40' }), 'ABUS 55/40');
  assert.equal(itemName({ description: 'Flea market find' }), 'Flea market find');
  assert.equal(itemName({}), 'Unnamed');
});

test('keys only have to be labelled if there are any', () => {
  assert.equal(needsKeyLabels({ keyCount: 2 }), true);
  assert.equal(needsKeyLabels({ keyCount: 2, keysLabelled: true }), false);
  assert.equal(needsKeyLabels({ keyCount: 0 }), false);
  assert.equal(needsKeyLabels({ keyCount: null }), false);
  assert.equal(needsKeyLabels({}), false);
});
