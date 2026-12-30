/** The collection as text for a file. js/data/import.js reads both formats again. */

import { moneyToInput } from '../core/format.js';
import { t, valueText } from '../core/i18n.js';
import { toCsv } from './csv.js';
import { LOCK_FIELDS } from './fields.js';
import { byInventoryNumber } from './items.js';

/** A table for Excel. It contains the locks, not the tools. */
export function locksToCsv(locks) {
  const header = LOCK_FIELDS.map((field) => t(field.label));
  const rows = [...locks]
    .sort(byInventoryNumber)
    .map((lock) => LOCK_FIELDS.map((field) => csvValue(lock[field.name], field)));
  return toCsv([header, ...rows]);
}

function csvValue(value, field) {
  switch (field.type) {
    case 'checkbox':
      return valueText(value ? 'yes' : 'no');
    case 'images':
      return value?.length ?? 0;
    case 'money':
      return moneyToInput(value);
    case 'select':
      return valueText(value);
    case 'mastering':
      // Without the addition Excel would turn 4:1 into a time
      return value?.includes(':') ? `${value} (Pin:Wafer)` : valueText(value);
    default:
      return value;
  }
}

/** A complete backup. Images are only included as references. */
export const collectionToJson = (locks, tools) =>
  JSON.stringify({ format: 'lock-collection', version: 2, locks: [...locks].sort(byInventoryNumber), tools }, null, 1);
