/** Which brands and models fit what was typed. Own entries come first, then those of the LPU list. */

import { joinParts, lower, searchWords } from '../core/dom.js';
import { compareText } from '../core/format.js';
import { t } from '../core/i18n.js';
import { beltText, itemName } from './items.js';

/**
 * @typedef {{text: string, details: string, isOwn: boolean, brand: string, model?: string,
 *            lpuLock?: import('./lpu.js').LpuLock, isWholeBrand?: boolean}} Suggestion
 */

/** @returns {Suggestion[]} */
export function suggestBrands(typedBrand, ownLocks, lpuLocks) {
  const typed = lower(typedBrand);
  const found = new Map();
  const add = (brand, isOwn) => {
    const key = lower(brand);
    if (!key || found.has(key) || !key.includes(typed)) return;
    found.set(key, { text: brand, details: isOwn ? t('already_in_your_records') : '', isOwn, brand });
  };
  ownLocks.forEach((lock) => add(lock.brand, true));
  lpuLocks.forEach((lock) => add(lock.brand, false));

  const startsWithTyped = (option) => typed !== '' && lower(option.text).startsWith(typed);
  return [...found.values()].sort(
    (a, b) => startsWithTyped(b) - startsWithTyped(a) || b.isOwn - a.isOwn || compareText(a.text, b.text),
  );
}

/**
 * Some LPU entries only name a brand, for example "Citadel". They are always offered for
 * this brand, after the exact models, and leave the typed model as it is.
 *
 * @returns {Suggestion[]}
 */
export function suggestModels(typedBrand, typedModel, ownLocks, lpuLocks) {
  const brand = lower(typedBrand);
  const words = searchWords(typedModel);
  const isKnownBrand = brand !== '' && [...ownLocks, ...lpuLocks].some((lock) => lower(lock.brand) === brand);

  // As long as the brand is incomplete or empty, the suggestions show brand and model
  const fitsBrand = (lock) =>
    !brand || (isKnownBrand ? lower(lock.brand) === brand : lower(lock.brand).startsWith(brand));
  const fitsWords = (lock, text) => {
    const searched = lower(brand ? text : `${lock.brand} ${text}`);
    return words.every((word) => searched.includes(word));
  };

  const found = [];
  const ownNames = new Set();
  for (const lock of [...ownLocks].sort((a, b) => compareText(itemName(a), itemName(b)))) {
    const key = `${lower(lock.brand)}|${lower(lock.model)}`;
    if (!lock.model || ownNames.has(key) || !fitsBrand(lock) || !fitsWords(lock, lock.model)) continue;
    ownNames.add(key);
    found.push({
      text: isKnownBrand ? lock.model : itemName(lock),
      details: t('already_in_your_records'),
      isOwn: true,
      brand: lock.brand,
      model: lock.model,
    });
  }
  for (const lock of lpuLocks) {
    const isWholeBrand = !lock.model;
    const isAlwaysOffered = isWholeBrand && isKnownBrand;
    if (!fitsBrand(lock) || !(isAlwaysOffered || fitsWords(lock, `${lock.model} ${lock.version}`))) continue;
    const modelText = isKnownBrand ? lock.model : `${lock.brand} ${lock.model}`;
    found.push({
      text: isWholeBrand ? t('brand_without_model', { brand: lock.brand }) : modelText,
      details: joinParts([
        lock.version,
        beltText(lock.belt),
        lock.otherNames?.length && t('same_entry_as', { names: lock.otherNames.join(', ') }),
      ]),
      isOwn: false,
      brand: lock.brand,
      model: isAlwaysOffered ? typedModel.trim() : lock.model,
      lpuLock: lock,
      isWholeBrand,
    });
  }

  const startsWithTyped = (option) => words.length > 0 && lower(option.model).startsWith(words[0]);
  return found.sort(
    (a, b) =>
      b.isOwn - a.isOwn ||
      Boolean(a.isWholeBrand) - Boolean(b.isWholeBrand) ||
      startsWithTyped(b) - startsWithTyped(a) ||
      compareText(a.text, b.text) ||
      compareText(a.details, b.details),
  );
}
