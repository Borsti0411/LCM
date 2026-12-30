import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { listTransactions, sumUp, yearOf } = await import('../js/data/finances.js');

test('a sale price only counts once the item is sold', () => {
  const offered = { purchasePrice: 10, salePrice: 25, forSale: true };
  assert.deepEqual(sumUp(listTransactions([offered])), { expenses: 1000, income: 0, balance: -1000 });
  const sold = { ...offered, ownership: 'sold' };
  assert.deepEqual(sumUp(listTransactions([sold])), { expenses: 1000, income: 2500, balance: 1500 });
});

test('profit is only known if the purchase price is known', () => {
  const profit = (item) => listTransactions([{ ownership: 'sold', salePrice: 25, ...item }]).find((x) => x.type === 'sale').profit;
  assert.equal(profit({ purchasePrice: 10 }), 1500);
  assert.equal(profit({ purchasePrice: 0 }), 2500); // A gift
  assert.equal(profit({}), null);
});

test('amounts are added without rounding errors', () => {
  const items = Array.from({ length: 10 }, () => ({ purchasePrice: 0.1 }));
  assert.equal(sumUp(listTransactions(items)).expenses, 100);
});

test('newest first, transactions without a date last', () => {
  const items = ['2025-01-01', '', '2026-01-01'].map((purchaseDate) => ({ purchasePrice: 1, purchaseDate }));
  assert.deepEqual(listTransactions(items).map(yearOf), ['2026', '2025', 'none']);
});
