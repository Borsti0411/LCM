/**
 * Lets the modules in js/core and js/data run without a browser.
 *
 * They read language and settings from the page (see js/core/i18n.js). Here a
 * stand-in delivers the English texts and the euro.
 */

import { readFileSync } from 'node:fs';

const readTexts = (code) => JSON.parse(readFileSync(new URL(`../languages/${code}.json`, import.meta.url), 'utf8'));

const config = {
  language: { code: 'en', locale: 'en-GB', texts: readTexts('en') },
  settings: { currencySymbol: '€', currencyPosition: '' },
  lpuSource: '',
};
globalThis.document = { getElementById: () => ({ textContent: JSON.stringify(config) }) };

/** Answers requests to api.php. Tests put the answers they need into this object. */
export const serverAnswers = {
  languages: {
    languages: ['en', 'de'].map((code) => ({ code, texts: readTexts(code) })),
    errors: [],
  },
};
globalThis.fetch = async (address) => {
  const action = new URLSearchParams(address.split('?')[1]).get('action');
  return new Response(JSON.stringify(serverAnswers[action]), { status: action in serverAnswers ? 200 : 404 });
};
