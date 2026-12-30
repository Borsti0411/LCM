/** Rules about single locks and tools that several parts of the page need. */

import { lower } from '../core/dom.js';
import { compareText } from '../core/format.js';
import { t, valueText } from '../core/i18n.js';
import { LOCK_FIELDS, LOCK_SECTIONS, REMOVAL_REASONS, TOOL_FIELDS, TOOL_SECTIONS } from './fields.js';

export const isTool = (item) => item?.kind === 'tool';

export const sectionsOf = (item) => (isTool(item) ? TOOL_SECTIONS : LOCK_SECTIONS);
export const fieldsOf = (item) => (isTool(item) ? TOOL_FIELDS : LOCK_FIELDS);

export function itemName(item) {
  const parts = isTool(item) ? [item.brand, item.name] : [item.brand, item.model];
  return parts.filter(Boolean).join(' ') || item.description || t('unnamed');
}

// ---------- In the collection or not ----------

export const isOwned = (item) => !REMOVAL_REASONS.includes(item.ownership);

/** For the filter lists: '' = in the collection, 'gone' or 'all' */
export function matchesOwnership(item, value) {
  return value === 'all' || isOwned(item) === (value !== 'gone');
}

/** The fields that change when an item is sold or given away. */
export const leavingChanges = (item, ownership, removedDate) => ({
  ownership,
  removedDate,
  ...(isTool(item) ? {} : { forSale: false }),
});

/** The fields that change when an item comes back. */
export const returningChanges = () => ({ ownership: '', removedDate: '' });

/** Picked locks still count towards belts and dan points after they were sold or given away. */
export const countsForBelts = (lock) => isOwned(lock) || lock.picked;

export const beltOf = (lock) => lock.belt || 'none';

/** 'Green belt' or 'No belt' */
export function beltText(belt) {
  if (!belt || belt === 'none') return t('no_belt');
  const name = valueText(belt);
  return t('belt_x', { belt: name, belt_lower: name.toLowerCase() });
}

/** Number of keys, null if nothing was entered. */
export const keyCount = (lock) => (typeof lock.keyCount === 'number' ? lock.keyCount : null);

/** Without keys, or if their number was not entered, there is nothing to label. */
export const needsKeyLabels = (lock) => keyCount(lock) > 0 && !lock.keysLabelled;

/** All image files that belong to an item. */
export const imageFilesOf = (item) => [...(item?.images ?? []), item?.thumbnail].filter(Boolean);

// ---------- Inventory numbers ----------

/** For sorting. '#2' comes before '#10'. */
export const byInventoryNumber = (a, b) => compareText(a.inventoryNumber, b.inventoryNumber);

/** Inventory numbers always start with '#'. */
export function normalizeInventoryNumber(input) {
  const number = String(input ?? '').replace(/^[#\s]+/, '').trim();
  return number && `#${number}`;
}

/** The highest number plus one, with the same prefix and number of digits. */
export function nextInventoryNumber(locks) {
  let highest = null;
  for (const lock of locks) {
    // '#012a' => prefix '#', digits '012'. A trailing letter marks one half of a cut lock.
    const match = /^(.*?)(\d+)[a-z]?$/i.exec(lock.inventoryNumber || '');
    if (match && (!highest || Number(match[2]) > Number(highest.digits))) {
      highest = { prefix: match[1], digits: match[2] };
    }
  }
  if (!highest) return '#001';
  return highest.prefix + String(Number(highest.digits) + 1).padStart(highest.digits.length, '0');
}

/** A copy of half '#012a' becomes '#012b'. Copies of whole locks get the next number. */
export function inventoryNumberForCopy(original, locks) {
  const match = /^(.*\d)([a-z])$/i.exec(original || '');
  if (match) {
    const [, number, letter] = match;
    const isUpperCase = letter === letter.toUpperCase();
    const taken = new Set(locks.map((lock) => lower(lock.inventoryNumber)));
    for (const candidate of 'abcdefghijklmnopqrstuvwxyz') {
      if (!taken.has(lower(number + candidate))) {
        return number + (isUpperCase ? candidate.toUpperCase() : candidate);
      }
    }
  }
  return nextInventoryNumber(locks);
}

// ---------- Mastering ----------

/**
 * Normalizes a mastering ratio pin:wafer. '4 / 1' and '04:01:00' (how Excel
 * likes to save it) become '4:1'. Returns null if the text makes no sense.
 */
export function parseMastering(input) {
  const text = String(input ?? '').replace(/\(.*\)/, '').trim();
  if (/^(yes|x|true)$/i.test(text) || lower(text) === lower(valueText('yes'))) return 'yes';
  if (/^(|no|none|false|0|-)$/i.test(text) || lower(text) === lower(valueText('no'))) return '';
  const match = /^(\d{1,2})\s*[:/]\s*(\d{1,2})(:00)?$/.exec(text);
  return match ? `${Number(match[1])}:${Number(match[2])}` : null;
}
