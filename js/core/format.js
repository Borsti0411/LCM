/** Money, dates and sorting. */

import { currencyPosition, currencySymbol, decimalSeparator, formatNumber, locale } from './i18n.js';

// ---------- Money ----------

/** Whether the language usually writes the currency symbol before the amount. */
function symbolComesFirst() {
  const parts = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).formatToParts(1);
  const types = parts.map((part) => part.type);
  return types.indexOf('currency') < types.indexOf('integer');
}

/** 1234.5 => '€1,234.50' or '1.234,50 €', depending on language and settings. */
export function formatMoney(amount, symbol = currencySymbol, position = currencyPosition) {
  const number = formatNumber(Math.abs(amount));
  const minus = amount < 0 ? '-' : '';
  if (!symbol) return minus + number;

  const before = position ? position === 'before' : symbolComesFirst();
  if (!before) return `${minus}${number}\u00a0${symbol}`;
  const gap = /[\p{L}.]$/u.test(symbol) ? '\u00a0' : ''; // 'CHF 5.00', but '€5.00'
  return minus + symbol + gap + number;
}

/** Amount for an input field or a CSV file, without symbol and thousands separators. */
export const moneyToInput = (amount) =>
  isAmount(amount) ? amount.toFixed(2).replace('.', decimalSeparator) : '';

export const isAmount = (value) => typeof value === 'number' && value >= 0;

/**
 * Understands '12,50', '12.50', '1.234,50 €' and '1,234.50' in every language.
 * Returns null for an empty text and NaN if it is not an amount.
 */
export function parseMoney(input) {
  let text = String(input ?? '');
  if (currencySymbol) text = text.replaceAll(currencySymbol, '');
  text = text.replace(/[€\s]/g, '');
  if (!text) return null;

  const comma = text.lastIndexOf(',');
  const dot = text.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    // The separator further to the right is the decimal separator
    text = comma > dot ? text.replaceAll('.', '').replace(',', '.') : text.replaceAll(',', '');
  } else if (/^\d{1,3}([.,]\d{3})+$/.test(text)) {
    text = text.replace(/[.,]/g, ''); // '1.200' means one thousand two hundred
  } else {
    text = text.replace(',', '.');
  }
  return /^\d{1,7}(\.\d{1,2})?$/.test(text) ? Math.round(text * 100) / 100 : NaN;
}

// ---------- Dates, stored as 'YYYY-MM-DD' ----------

export function today() {
  const now = new Date();
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const isIsoDate = (value) => /^\d{4}-\d\d-\d\d$/.test(value || '');

export function formatDate(isoDate) {
  if (!isIsoDate(isoDate)) return isoDate || '';
  // Noon avoids that the time zone shifts the day
  return new Date(`${isoDate}T12:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

export const formatDateTime = (unixSeconds) =>
  new Date(unixSeconds * 1000).toLocaleString(locale, {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

// ---------- Sorting ----------

/** Alphabetical order of the language, '#2' comes before '#10'. */
export const compareText = (a, b) => String(a || '').localeCompare(String(b || ''), locale, { numeric: true });
