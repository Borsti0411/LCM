import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { formatMoney, moneyToInput, parseMoney } = await import('../js/core/format.js');

test('amounts are understood with comma or dot', () => {
  assert.equal(parseMoney('12,50'), 12.5);
  assert.equal(parseMoney('12.50 €'), 12.5);
  assert.equal(parseMoney('1.234,50'), 1234.5);
  assert.equal(parseMoney('1,234.50'), 1234.5);
  assert.equal(parseMoney('1.200'), 1200);
  assert.equal(parseMoney(''), null);
  assert.equal(parseMoney('0'), 0);
  assert.ok(Number.isNaN(parseMoney('cheap')));
  assert.ok(Number.isNaN(parseMoney('-5')));
});

test('the symbol stands where language or settings want it', () => {
  assert.equal(formatMoney(1234.5), '€1,234.50');
  assert.equal(formatMoney(-5), '-€5.00');
  assert.equal(formatMoney(5, 'CHF', 'before'), 'CHF\u00a05.00');
  assert.equal(formatMoney(5, 'zł', 'after'), '5.00\u00a0zł');
  assert.equal(formatMoney(5, ''), '5.00');
});

test('an amount survives the way through an input field', () => {
  assert.equal(parseMoney(moneyToInput(1234.5)), 1234.5);
  assert.equal(moneyToInput(null), '');
});
