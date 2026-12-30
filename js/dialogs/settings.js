/** Language and currency. The language applies to this browser, the currency to everyone. */

import { api } from '../core/api.js';
import { byId, joinParts, optionsHtml } from '../core/dom.js';
import { formatMoney } from '../core/format.js';
import { currencyPosition, currencySymbol, languageCode, t } from '../core/i18n.js';
import { changeErrorText } from '../core/store.js';
import { toast } from '../ui/toast.js';

const ONE_YEAR = 31_536_000; // Seconds

let available = { languages: [], errors: [] };

async function openSettings() {
  try {
    available = await api.languages();
  } catch (error) {
    toast(error.message || t('server_offline'));
    return;
  }
  const languages = available.languages.map(({ code, name }) => [code, name]);
  byId('settings-language').innerHTML = optionsHtml(languages, languageCode);
  byId('settings-symbol').value = currencySymbol;
  byId('settings-position').value = currencyPosition;
  byId('settings-error').textContent = '';
  updateNotes();
  byId('settings-dialog').showModal();
}

const enteredSymbol = () => byId('settings-symbol').value.trim();

function updateNotes() {
  const language = available.languages.find(({ code }) => code === byId('settings-language').value);
  byId('settings-language-note').textContent = joinParts(
    [
      language?.missing && t('language_missing_n', { n: language.missing }),
      ...available.errors.map((error) => t('language_file_error', error)),
    ],
    ' ',
  );
  byId('settings-example').textContent = formatMoney(1234.5, enteredSymbol(), byId('settings-position').value);
}

async function save() {
  const settings = { currencySymbol: enteredSymbol(), currencyPosition: byId('settings-position').value };
  const isCurrencyChanged =
    settings.currencySymbol !== currencySymbol || settings.currencyPosition !== currencyPosition;
  byId('settings-save').disabled = true;
  try {
    if (isCurrencyChanged) await api.saveSettings(settings);
    const folder = location.pathname.replace(/[^/]*$/, '');
    const code = byId('settings-language').value;
    document.cookie = `language=${code};path=${folder};max-age=${ONE_YEAR};samesite=lax`; // Read by server/languages.php
    location.reload();
  } catch (error) {
    byId('settings-error').textContent = changeErrorText(error);
    byId('settings-save').disabled = false;
  }
}

export function initSettings() {
  byId('open-settings').addEventListener('click', openSettings);
  byId('settings-language').addEventListener('change', updateNotes);
  byId('settings-symbol').addEventListener('input', updateNotes);
  byId('settings-position').addEventListener('change', updateNotes);
  byId('settings-save').addEventListener('click', save);
}
