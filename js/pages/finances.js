/** Page "Finances": what was spent on locks and tools and what came in by selling them. */

import { byId, emptyState, esc, joinParts, optionsHtml } from '../core/dom.js';
import { datedFilename, downloadFile } from '../core/download.js';
import { formatDate, formatMoney, isAmount } from '../core/format.js';
import { decimalSeparator, t, valueText } from '../core/i18n.js';
import { store } from '../core/store.js';
import { toCsv } from '../data/csv.js';
import {
  isMissingPurchasePrice, isMissingSalePrice, listTransactions, matchesKind, sumUp, toCents, yearOf,
} from '../data/finances.js';
import { isOwned, isTool, itemName } from '../data/items.js';

const formatCents = (cents) => esc(formatMoney(cents / 100));
const yearText = (year) => (year === 'none' ? t('no_date') : year);

const chosenItems = () => [...store.locks, ...store.tools].filter((item) => matchesKind(item, byId('finances-kind').value));

function chosenTransactions(transactions) {
  const year = byId('finances-year').value;
  return year ? transactions.filter((transaction) => yearOf(transaction) === year) : transactions;
}

export function renderFinances() {
  const items = chosenItems();
  const transactions = listTransactions(items);
  // Newest first, 'none' comes last
  const years = [...new Set(transactions.map(yearOf))].sort((a, b) => (a === 'none') - (b === 'none') || (a < b ? 1 : -1));
  renderYearChoice(years);

  const shown = chosenTransactions(transactions);
  byId('finances-csv').hidden = !shown.length;
  byId('finances-report').innerHTML =
    keyFiguresHtml(sumUp(shown)) +
    ownedCostHtml(items) +
    missingPricesHtml(items) +
    (byId('finances-year').value || !years.length ? '' : yearTableHtml(years, transactions)) +
    (shown.length
      ? `<h3>${t('individual_purchases_and_sales')}</h3>${shown.map(transactionHtml).join('')}`
      : emptyState(t('no_amounts_entered_yet'), t('no_amounts_hint')));
}

function renderYearChoice(years) {
  const list = byId('finances-year');
  const selected = years.includes(list.value) ? list.value : '';
  list.innerHTML = optionsHtml([['', t('all_years')], ...years.map((year) => [year, yearText(year)])], selected);
}

// ---------- HTML ----------

const keyFiguresHtml = ({ expenses, income, balance }) => `<dl class="key-figures">
    <div><dt>${t('expenses')}</dt><dd>${formatCents(expenses)}</dd></div>
    <div><dt>${t('income')}</dt><dd>${formatCents(income)}</dd></div>
    <div><dt>${t('balance')}</dt><dd>${formatCents(balance)}</dd></div>
  </dl>`;

function ownedCostHtml(items) {
  const cost = items
    .filter((item) => isOwned(item) && isAmount(item.purchasePrice))
    .reduce((sum, item) => sum + toCents(item.purchasePrice), 0);
  return `<p>${t('owned_cost', { amount: formatCents(cost) })}</p>`;
}

function missingPricesHtml(items) {
  const purchases = items.filter(isMissingPurchasePrice).length;
  const sales = items.filter(isMissingSalePrice).length;
  const list = joinParts([
    purchases && t('missing_purchase_price', { n: purchases }),
    sales && t('missing_sale_price', { n: sales }),
  ]);
  return list ? `<p>${t('still_missing', { list })}</p>` : '';
}

function yearTableHtml(years, transactions) {
  const rows = years.map((year) => {
    const { expenses, income, balance } = sumUp(transactions.filter((transaction) => yearOf(transaction) === year));
    return `<tr><td>${yearText(year)}</td>
      <td>${formatCents(expenses)}</td><td>${formatCents(income)}</td><td>${formatCents(balance)}</td></tr>`;
  });
  return `<h3>${t('by_year')}</h3>
  <div class="table-scroll"><table>
    <thead><tr><th>${t('year')}</th><th>${t('expenses')}</th><th>${t('income')}</th><th>${t('balance')}</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table></div>`;
}

function transactionHtml({ item, type, date, cents, profit }) {
  const details = joinParts([valueText(type), date ? formatDate(date) : t('no_date'), item.inventoryNumber]);
  let result = '';
  if (profit !== null) {
    result = t(profit < 0 ? 'loss_x' : 'profit_x', { amount: formatCents(Math.abs(profit)) });
  }
  return `<button class="transaction" data-action="open-item" data-id="${esc(item.id)}">
    <b>${esc(itemName(item))}</b><span class="amount">${cents > 0 ? '+' : ''}${formatCents(cents)}</span>
    <span>${esc(details)}</span><span class="result">${result}</span>
  </button>`;
}

// ---------- CSV ----------

function saveCsv() {
  const header = ['date', 'transaction', 'category', 'inventory_number', 'name', 'amount'].map((key) => t(key));
  const rows = chosenTransactions(listTransactions(chosenItems())).map(({ item, type, date, cents }) => [
    date,
    valueText(type),
    isTool(item) ? t('tool') : t('lock'),
    item.inventoryNumber,
    itemName(item),
    (cents / 100).toFixed(2).replace('.', decimalSeparator),
  ]);
  const year = byId('finances-year').value;
  const period = year ? yearText(year) : t('file_all');
  downloadFile(datedFilename([t('finances'), period], 'csv'), toCsv([header, ...rows]), 'text/csv');
}

export function initFinances() {
  byId('finances-year').addEventListener('change', renderFinances);
  byId('finances-kind').addEventListener('change', renderFinances);
  byId('finances-csv').addEventListener('click', saveCsv);
}
