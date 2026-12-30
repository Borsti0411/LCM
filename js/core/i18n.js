/**
 * Texts, plural forms and number format of the chosen language.
 * The texts come from languages/<code>.json. index.php puts them into the page.
 */

import { config } from './config.js';

const { texts } = config.language;

export const languageCode = config.language.code;
export const locale = usableLocale(config.language.locale);
export const { currencySymbol, currencyPosition } = config.settings;

const pluralRules = new Intl.PluralRules(locale);

function usableLocale(name) {
  try {
    const [canonical] = Intl.getCanonicalLocales(name);
    new Intl.NumberFormat(canonical);
    return canonical;
  } catch {
    return 'en';
  }
}

/**
 * Looks up a text and fills in placeholders: t('x_of_y', { x: 1, y: 5 }).
 *
 * With a value "n" the plural form is chosen: t('n_locks', { n: 2 }) uses
 * n_locks_one, n_locks_few, n_locks_many or n_locks_other, whatever the language needs.
 *
 * The result is safe to insert into HTML as long as the values are: the server has
 * removed all markup characters from the texts and from the currency symbol.
 */
export function t(key, values = {}) {
  let text = texts[key];
  if ('n' in values) {
    const form = pluralRules.select(Number(values.n) || 0);
    text = texts[`${key}_${form}`] ?? texts[`${key}_other`] ?? text;
  }
  const all = { currency: currencySymbol, example: formatNumber(12.5), ...values };
  return (text ?? key)
    .replace(/\{(\w+)\}/g, (placeholder, name) => (name in all ? all[name] : placeholder))
    .replace(/ ?\(\)/, ''); // "Price ()" if no currency symbol is set
}

/** Display text of a stored list value: 'black_1' => 'Black 1'. */
export const valueText = (value) => (value ? (texts[`value_${value}`] ?? value) : '');

/** All spellings a search should find: 'pin_tumbler' => 'Stiftzylinder pin-tumbler pin tumbler' */
export const searchableValue = (value) =>
  value ? [valueText(value), value.replaceAll('_', '-'), value.replaceAll('_', ' ')].join(' ') : '';

export const formatNumber = (number) =>
  number.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2, numberingSystem: 'latn' });

export const decimalSeparator =
  new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(1.5).find((part) => part.type === 'decimal')
    ?.value === ','
    ? ','
    : '.';
