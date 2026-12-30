/** From what was typed into the form to the values that are stored, and what is wrong with them. */

import { lower } from '../core/dom.js';
import { parseMoney } from '../core/format.js';
import { t } from '../core/i18n.js';
import { fieldsOf, isOwned, isTool, itemName, normalizeInventoryNumber, parseMastering } from './items.js';

/**
 * @param {string|boolean} raw Text of the input, or whether a checkbox is ticked
 * @returns The value to store. NaN stands for a number that cannot be understood.
 */
export function parseInput(field, raw) {
  if (field.type === 'checkbox') return raw;
  const text = raw.trim();
  switch (field.type) {
    case 'number':
      if (!text) return null;
      return /^\d+$/.test(text) ? Number(text) : NaN;
    case 'money':
      return parseMoney(text);
    case 'mastering':
      return parseMastering(text) ?? text;
    case 'url':
      return normalizeUrl(text);
    default:
      return field.name === 'inventoryNumber' ? normalizeInventoryNumber(text) : text;
  }
}

/** 'example.org' => 'https://example.org' */
export const normalizeUrl = (text) => (text && !/^[a-z]+:/i.test(text) ? `https://${text}` : text);

/** Corrects values that contradict each other. Used by the form and by the import. */
export function resolveContradictions(item) {
  if (!isTool(item) && !isOwned(item)) return { ...item, forSale: false };
  return item;
}

/**
 * @param {object[]} otherLocks All locks except the edited one
 * @returns {Object<string, string>} Error texts by field name, empty if everything is fine
 */
export function findErrors(item, otherLocks) {
  const errors = {};
  for (const field of fieldsOf(item)) {
    const error = findError(field, item[field.name], item, otherLocks);
    if (error) errors[field.name] = error;
  }
  return errors;
}

function findError(field, value, item, otherLocks) {
  switch (field.type) {
    case 'number':
      return Number.isNaN(value) ? t('error_whole_number') : '';
    case 'money':
      return Number.isNaN(value) ? t('error_amount') : '';
    case 'mastering':
      return parseMastering(value) === null ? t('error_mastering') : '';
    case 'url':
      return !value || isWebAddress(value) ? '' : t('error_link');
  }
  if (isTool(item) && field.name === 'name' && !value) return t('error_name');
  if (field.name === 'inventoryNumber') {
    if (!value) return t('error_inventory_number');
    const owner = otherLocks.find((lock) => lower(lock.inventoryNumber) === lower(value));
    if (owner) return t('error_number_taken', { name: itemName(owner) });
  }
  return '';
}

function isWebAddress(text) {
  try {
    return ['http:', 'https:'].includes(new URL(text).protocol);
  } catch {
    return false;
  }
}
