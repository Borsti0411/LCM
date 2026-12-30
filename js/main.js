/** Starts the page and keeps everything up to date. README.md explains how the modules fit together. */

import { api } from './core/api.js';
import { byId, joinParts } from './core/dom.js';
import { t } from './core/i18n.js';
import { onStoreChange, startStore, store } from './core/store.js';
import { BELTS } from './data/fields.js';
import { beltOf, isOwned } from './data/items.js';
import { loadLpu } from './data/lpu.js';
import { initCropper } from './dialogs/cropper.js';
import { initData, showZipExport } from './dialogs/data.js';
import { initDetail, refreshDetail } from './dialogs/detail.js';
import { initForm } from './dialogs/form.js';
import { initRemoval } from './dialogs/removal.js';
import { initSettings } from './dialogs/settings.js';
import { initBelts, renderBelts } from './pages/belts.js';
import { initFinances, renderFinances } from './pages/finances.js';
import { initLocks, renderLocks } from './pages/locks.js';
import { initLpuChanges, renderLpuChanges, showLastSync, showLpuLoadError } from './pages/lpu-changes.js';
import { registerPage, renderCurrentPage, startRouter } from './pages/router.js';
import { initTodo, renderTodo } from './pages/todo.js';
import { initTools, renderTools } from './pages/tools.js';
import { beltColor } from './ui/drawings.js';
import { initLayoutSwitch } from './ui/layout-switch.js';

const SLOW_SERVER_AFTER = 10_000;

/** Number of locks and the coloured strip with the share of each belt */
function renderHeader() {
  const owned = store.locks.filter(isOwned);
  const goneCount = store.locks.length - owned.length;
  const pickedCount = store.locks.filter((lock) => lock.picked).length;
  byId('summary').textContent = store.locks.length
    ? joinParts([
        t('n_locks', { n: owned.length }),
        t('n_picked', { n: pickedCount }),
        goneCount && t('n_gone', { n: goneCount }),
      ])
    : t('no_locks_yet');

  byId('belt-strip').innerHTML = BELTS.map((belt) => {
    const count = owned.filter((lock) => beltOf(lock) === belt).length;
    return count ? `<span style="--share:${count};--belt:${beltColor(belt)}"></span>` : '';
  }).join('');
}

function showNotice(text) {
  byId('notice').textContent = text;
  byId('notice').hidden = !text;
}

registerPage('locks', renderLocks);
registerPage('todo', renderTodo);
registerPage('belts', renderBelts);
registerPage('lpu', renderLpuChanges);
registerPage('tools', renderTools);
registerPage('finances', renderFinances);

[
  initLocks, initTodo, initBelts, initLpuChanges, initTools, initFinances, initDetail, initForm, initCropper,
  initRemoval, initData, initSettings,
].forEach((init) => init());
initLayoutSwitch(renderCurrentPage);

onStoreChange(() => {
  showNotice('');
  renderHeader();
  renderCurrentPage();
  refreshDetail();
});

setTimeout(() => {
  if (!store.isLoaded) showNotice(t('error_server_slow'));
}, SLOW_SERVER_AFTER);

startRouter();
startStore().catch(() => showNotice(t('error_collection_not_loaded')));

loadLpu()
  .catch(showLpuLoadError) // Everything else works without the list
  .then(() => {
    renderCurrentPage();
    refreshDetail(); // Whether a lock matches the LPU list is only known now
  });
api
  .status()
  .then(({ lastSync, backupAvailable }) => {
    showLastSync(lastSync);
    showZipExport(backupAvailable);
  })
  .catch(() => {}); // Both are only additions
