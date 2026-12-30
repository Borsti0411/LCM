/** Export and import of the collection. */

import { byId, joinParts } from '../core/dom.js';
import { datedFilename, downloadFile } from '../core/download.js';
import { formatDate } from '../core/format.js';
import { t } from '../core/i18n.js';
import { changeErrorText, createItems, store } from '../core/store.js';
import { collectionToJson, locksToCsv } from '../data/export.js';
import { readImportFile, selectNewItems } from '../data/import.js';
import { lpu } from '../data/lpu.js';
import { onAction } from '../ui/actions.js';
import { confirmDialog } from '../ui/confirm.js';
import { toast } from '../ui/toast.js';

// ---------- Export ----------

const saveCsv = () =>
  downloadFile(datedFilename([t('file_collection')], 'csv'), locksToCsv(store.locks), 'text/csv');

const saveJson = () =>
  downloadFile(
    datedFilename([t('file_collection')], 'json'),
    collectionToJson(store.locks, store.tools),
    'application/json',
  );

// ---------- Import ----------

async function importFile(file) {
  if (!store.isLoaded) {
    toast(t('error_not_loaded_yet'));
    return;
  }
  let content;
  try {
    content = await readImportFile(file);
  } catch (error) {
    console.error('Import failed', error);
    toast(t('error_import_unreadable'));
    return;
  }

  const { locks, tools, skippedCount } = selectNewItems(content, store);
  if (!locks.length && !tools.length) {
    toast(t('nothing_new', { n: skippedCount }));
    return;
  }

  const what = joinParts([
    t('n_locks', { n: locks.length }),
    tools.length && t('n_tools', { n: tools.length }),
  ]);
  if (await confirmDialog(t('start_import'), t('import_note', { what, n: skippedCount }), t('import'))) {
    byId('data-dialog').close();
    await saveAll([...locks, ...tools]);
  }
}

async function saveAll(items) {
  let savedCount = 0;
  try {
    await createItems(items, (count) => {
      savedCount = count;
      toast(t('import_progress', { x: count, y: items.length }));
    });
    toast(t('n_imported', { n: savedCount }));
  } catch (error) {
    toast(`${t('n_imported', { n: savedCount })} ${changeErrorText(error)}`);
  }
}

// ---------- Dialog ----------

export function initData() {
  onAction('open-data', () => {
    byId('data-lpu-note').textContent = lpu.date ? t('suggestions_note', { date: formatDate(lpu.date) }) : '';
    byId('data-dialog').showModal();
  });
  byId('export-csv').addEventListener('click', saveCsv);
  byId('export-json').addEventListener('click', saveJson);
  byId('import-file').addEventListener('change', ({ target }) => {
    const [file] = target.files;
    target.value = ''; // Allows choosing the same file again
    if (file) importFile(file);
  });
}

export const showZipExport = (isAvailable) => {
  byId('export-zip').hidden = !isAvailable;
};
