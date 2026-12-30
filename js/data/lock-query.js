/** Searching, filtering and sorting the locks. js/pages/locks.js shows the lists to choose from. */

import { searchWords } from '../core/dom.js';
import { compareText, isAmount } from '../core/format.js';
import { searchableValue, t, valueText } from '../core/i18n.js';
import { BELTS, HOUSINGS, LOCK_CONDITIONS, MECHANISMS } from './fields.js';
import { beltOf, byInventoryNumber, itemName, keyCount, matchesOwnership } from './items.js';
import { lpuState } from './lpu.js';

const ALL = ['', t('all')];
const withAll = (values) => [ALL, ...values.map((value) => [value, valueText(value)])];

/**
 * Every filter is a selection list. An empty value means "no restriction",
 * except for ownership, where it means "in the collection".
 */
export const FILTERS = [
  {
    name: 'mechanism',
    label: t('mechanism'),
    options: withAll(MECHANISMS),
    matches: (lock, value) => lock.mechanism === value,
  },
  {
    name: 'housing',
    label: t('housing'),
    options: withAll(HOUSINGS),
    matches: (lock, value) => lock.housing === value,
  },
  {
    name: 'belt',
    label: t('belt'),
    options: withAll(BELTS),
    matches: (lock, value) => beltOf(lock) === value,
  },
  {
    name: 'condition',
    label: t('condition'),
    options: withAll(LOCK_CONDITIONS),
    matches: (lock, value) => lock.condition === value,
  },
  {
    name: 'keys',
    label: t('keys'),
    options: [ALL, ['with', t('with_keys')], ['without', t('without_keys')], ['unknown', t('not_entered')]],
    matches: (lock, value) => {
      const count = keyCount(lock);
      if (count === null) return value === 'unknown';
      return value === (count > 0 ? 'with' : 'without');
    },
  },
  {
    name: 'lpu',
    label: t('lpu'),
    options: [
      ALL,
      ['match', t('matches_lpu')],
      ['different', t('differs_from_lpu')],
      ['unknown', t('not_matched')],
    ],
    matches: (lock, value) => lpuState(lock) === value,
  },
  {
    name: 'status',
    label: t('status'),
    options: [
      ALL,
      ['picked', t('picked')],
      ['not_picked', t('not_picked_yet')],
      ['for_sale', t('listed_for_sale')],
      ['key_card', t('with_key_card')],
      ['mastering', t('with_mastering')],
    ],
    matches: (lock, value) =>
      ({
        picked: lock.picked,
        not_picked: !lock.picked,
        for_sale: lock.forSale,
        key_card: lock.keyCard,
        mastering: lock.mastering,
      })[value],
  },
  {
    name: 'ownership',
    label: t('ownership'),
    options: [['', t('in_the_collection')], ['gone', t('sold_or_given_away')], ['all', t('all')]],
    matches: matchesOwnership,
  },
];

/** Highest value first, locks without a value last, then by inventory number */
const byHighest = (valueOf) => (a, b) => (valueOf(b) ?? -1) - (valueOf(a) ?? -1) || byInventoryNumber(a, b);
const LPU_RANK = { match: 0, different: 1, unknown: 2 };

export const SORT_ORDERS = {
  number: { label: t('inventory_number'), compare: byInventoryNumber },
  name: { label: t('brand_and_model'), compare: (a, b) => compareText(itemName(a), itemName(b)) },
  belt: { label: t('belt_highest_first'), compare: byHighest((lock) => BELTS.indexOf(beltOf(lock))) },
  keys: { label: t('keys_most_first'), compare: byHighest(keyCount) },
  price: {
    label: t('purchase_price_highest_first'),
    compare: byHighest((lock) => (isAmount(lock.purchasePrice) ? lock.purchasePrice : null)),
  },
  lpu: {
    label: t('matches_lpu_first'),
    compare: (a, b) => LPU_RANK[lpuState(a)] - LPU_RANK[lpuState(b)] || byInventoryNumber(a, b),
  },
  newest: { label: t('recently_added'), compare: (a, b) => (b.createdAt || 0) - (a.createdAt || 0) },
};

/** @typedef {Object<string, string>} Choice Chosen value per filter name, plus "sort" */

/** Nothing restricted, sorted by inventory number */
export const DEFAULT_CHOICE = Object.freeze({
  ...Object.fromEntries(FILTERS.map((filter) => [filter.name, ''])),
  sort: 'number',
});

/**
 * @param {Choice} choice
 * @returns {object[]} The matching locks, sorted
 */
export function queryLocks(locks, choice, searchText = '') {
  const active = FILTERS.filter(({ name }) => choice[name] || name === 'ownership');
  const words = searchWords(searchText);
  return locks
    .filter((lock) => active.every(({ name, matches }) => matches(lock, choice[name])))
    .filter((lock) => containsWords(lock, words))
    .sort(SORT_ORDERS[choice.sort].compare);
}

function containsWords(lock, words) {
  if (!words.length) return true;
  const text = [
    lock.inventoryNumber, lock.brand, lock.model, lock.description, lock.todo, lock.notes,
    ...[lock.mechanism, lock.housing, lock.condition, beltOf(lock)].map(searchableValue),
  ].join(' ').toLowerCase();
  return words.every((word) => text.includes(word));
}
