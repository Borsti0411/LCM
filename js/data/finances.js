/** Turns purchase and sale prices into a list of transactions. Amounts are in cents to avoid rounding errors. */

import { compareText, isAmount } from '../core/format.js';
import { isTool, itemName } from './items.js';

export const toCents = (amount) => Math.round(amount * 100);

export const isMissingPurchasePrice = (item) => !isAmount(item.purchasePrice);
export const isMissingSalePrice = (item) => item.ownership === 'sold' && !isAmount(item.salePrice);

/** 'lock', 'tool' or '' for both */
export const matchesKind = (item, kind) => !kind || (kind === 'tool') === isTool(item);

/**
 * @typedef {{item: object, type: 'purchase'|'sale', date: string, cents: number, profit: number|null}} Transaction
 * @returns {Transaction[]} newest first, undated ones last
 */
export function listTransactions(items) {
  const transactions = [];
  for (const item of items) {
    const paid = isAmount(item.purchasePrice) ? toCents(item.purchasePrice) : null;
    if (paid) {
      transactions.push({ item, type: 'purchase', date: item.purchaseDate || '', cents: -paid, profit: null });
    }
    // An asking price for a lock that is not sold yet is not income
    if (item.ownership === 'sold' && isAmount(item.salePrice)) {
      const received = toCents(item.salePrice);
      const profit = paid === null ? null : received - paid;
      transactions.push({ item, type: 'sale', date: item.removedDate || '', cents: received, profit });
    }
  }
  return transactions.sort(
    (a, b) =>
      Number(!a.date) - Number(!b.date) ||
      compareText(b.date, a.date) ||
      compareText(itemName(a.item), itemName(b.item)),
  );
}

export function sumUp(transactions) {
  let expenses = 0;
  let income = 0;
  for (const { cents } of transactions) {
    if (cents < 0) expenses -= cents;
    else income += cents;
  }
  return { expenses, income, balance: income - expenses };
}

/** '2026', or 'none' for transactions without a date */
export const yearOf = (transaction) => /^\d{4}/.exec(transaction.date)?.[0] ?? 'none';
