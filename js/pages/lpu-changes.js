/** Page "LPU": synchronize with Lock Pickers United and see what has changed in their list. */

import { byId, esc, joinParts } from '../core/dom.js';
import { formatDate, formatDateTime } from '../core/format.js';
import { locale, t } from '../core/i18n.js';
import { store } from '../core/store.js';
import { beltText, isOwned } from '../data/items.js';
import { findLpuEntry, lpu, lpuEntryCount, lpuProposals, lpuState, lpuUrl, syncLpu } from '../data/lpu.js';
import { beltDot } from '../ui/drawings.js';
import { renderCurrentPage } from './router.js';

export function renderLpuChanges() {
  byId('lpu-state').textContent = lpu.locks.length
    ? t('lpu_state', { count: lpuEntryCount().toLocaleString(locale), date: formatDate(lpu.date) })
    : t('lpu_list_not_loaded');

  const differenceCount = lpuProposals(store.locks).filter(({ lock }) => lpuState(lock) === 'different').length;
  byId('lpu-differences').hidden = !differenceCount;
  byId('lpu-differences').innerHTML =
    `${t('n_locks_differ', { n: differenceCount })} ` +
    `<button class="button" data-action="open-comparison">${t('open_comparison')}</button>`;

  const ownedIds = new Set(store.locks.filter(isOwned).map((lock) => findLpuEntry(lock)?.id));
  if (lpu.changelog) {
    byId('lpu-changelog').innerHTML = lpu.changelog.map((entry) => entryHtml(entry, ownedIds)).join('');
  }
}

/** Called if list or changelog could not be loaded when the page was opened */
export function showLpuLoadError() {
  if (!lpu.changelog) byId('lpu-changelog').innerHTML = `<p>${t('error_changelog_not_loaded')}</p>`;
}

// ---------- HTML ----------

function entryHtml(entry, ownedIds) {
  const { added, changed, removed } = entry;
  let content;
  if (entry.initial) {
    content = `<p>${t('first_import', { count: entry.total.toLocaleString(locale) })}</p>`;
  } else if (!added.length && !changed.length && !removed.length) {
    content = `<p>${t('no_changes')}</p>`;
  } else {
    const summary = joinParts([
      t('n_new_locks', { n: added.length }),
      t('n_changed_belts', { n: changed.length }),
      removed.length && t('n_removed', { n: removed.length }),
    ]);
    const lockRow = (id, name, details, belt) => lockHtml(id, name, details, belt, ownedIds.has(id));
    content =
      `<p>${summary}</p>` +
      groupHtml(t('newly_added'), added, ([id, name, version, belt]) =>
        lockRow(id, name, joinParts([version, beltText(belt)]), belt)) +
      groupHtml(t('belt_changed'), changed, ([id, name, before, after]) =>
        lockRow(id, name, t('belt_now', { old: beltText(before), new: beltText(after) }), after)) +
      groupHtml(t('removed'), removed, ([, name, belt]) => `<li>${beltDot(belt)}<span>${esc(name)}</span></li>`);
  }
  return `<article class="sync-entry"><h3>${t('sync_of', { date: esc(formatDate(entry.date)) })}</h3>${content}</article>`;
}

const groupHtml = (title, rows, rowHtml) =>
  rows.length ? `<h4>${title}</h4><ul>${rows.map(rowHtml).join('')}</ul>` : '';

function lockHtml(id, name, details, belt, isInCollection) {
  return `<li>
    ${beltDot(belt)}
    <a href="${esc(lpuUrl(id))}" target="_blank" rel="noopener"><b>${esc(name)}</b><small>${esc(details)}</small></a>
    ${isInCollection ? `<span class="tag">${t('in_your_collection')}</span>` : ''}
  </li>`;
}

// ---------- Synchronizing ----------

async function sync() {
  const button = byId('lpu-sync');
  const status = byId('lpu-sync-status');
  button.disabled = true;
  status.textContent = t('fetching_lpu');
  try {
    const { added, changed, removed } = await syncLpu();
    status.textContent = t('sync_done', { new: added, belts: changed, removed });
  } catch (error) {
    status.textContent = error.message;
  }
  renderCurrentPage();
  button.disabled = false;
}

export function initLpuChanges() {
  byId('lpu-sync').addEventListener('click', sync);
}

export function showLastSync(unixSeconds) {
  if (unixSeconds) byId('lpu-sync-status').textContent = t('last_synced', { date: formatDateTime(unixSeconds) });
}
