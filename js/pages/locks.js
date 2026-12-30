/** Start page: all locks as tiles or list, with search and filters. js/data/lock-query.js defines what the filters mean. */

import { byId, emptyState, esc, joinParts, optionsHtml } from '../core/dom.js';
import { t, valueText } from '../core/i18n.js';
import { store } from '../core/store.js';
import { beltOf, isOwned, itemName, matchesOwnership } from '../data/items.js';
import { DEFAULT_CHOICE, FILTERS, queryLocks, SORT_ORDERS } from '../data/lock-query.js';
import { onAction } from '../ui/actions.js';
import { beltBand, drawHousing } from '../ui/drawings.js';
import { badgesHtml, beltSquare, legendHtml, pictureHtml } from '../ui/item-parts.js';
import { isListLayout } from '../ui/layout-switch.js';
import { goToPage } from './router.js';

/** Showing thousands of locks at once would be slow. */
const PAGE_SIZE = 60;

let shownCount = PAGE_SIZE;
/** @type {import('../data/lock-query.js').Choice} */
let choice = { ...DEFAULT_CHOICE };

export function renderLocks() {
  const locks = foundLocks();
  const shown = locks.slice(0, shownCount);
  const asList = isListLayout();

  renderCounts(locks.length);
  byId('show-more').hidden = locks.length <= shownCount;
  byId('legend').innerHTML = legendHtml(shown);

  const list = byId('lock-list');
  list.classList.toggle('tiles', !asList && shown.length > 0);
  if (shown.length) list.innerHTML = asList ? listHead() + shown.map(rowHtml).join('') : shown.map(tileHtml).join('');
  else list.innerHTML = store.isLoaded ? emptyHtml() : '';
}

/** Used by the belts page */
export function showLocksOfBelt(belt) {
  resetFilters({ belt, ownership: 'all' });
  openFilterPanel(true);
  goToPage('locks');
}

function renderCounts(foundCount) {
  const { ownership } = choice;
  const filterCount = activeFilterCount();
  byId('filter-count').textContent = filterCount || '';
  byId('toggle-filters').setAttribute('aria-label', filterCount ? t('filter_active', { n: filterCount }) : t('filter'));

  let html = '';
  if (store.locks.length && (filterCount || searchText())) {
    const total = store.locks.filter((lock) => matchesOwnership(lock, ownership)).length;
    html = t('x_of_n_locks', { x: foundCount, n: total });
  }
  // A search should not miss locks that were sold
  const goneCount = searchText() && !ownership ? foundLocks({ ownership: 'gone' }).length : 0;
  if (goneCount) html += ` <button class="button" data-action="include-gone">${t('n_gone_show', { n: goneCount })}</button>`;
  byId('result-count').innerHTML = html;
}

// ---------- Search and filters ----------

/** After a change of search, filters or sorting the list starts at the top again. */
function showFromStart() {
  shownCount = PAGE_SIZE;
  renderLocks();
}

const searchText = () => byId('lock-search').value.trim();
const activeFilterCount = () => FILTERS.filter((filter) => choice[filter.name]).length;

/** The locks that match search and filters, sorted. "changes" tries out other filters without choosing them. */
const foundLocks = (changes = {}) => queryLocks(store.locks, { ...choice, ...changes }, searchText());

/** Changes some filters or the sorting. */
function changeFilters(changes) {
  choice = { ...choice, ...changes };
  for (const [name, value] of Object.entries(choice)) byId(`filter-${name}`).value = value;
  showFromStart();
}

/** Clears search and filters, but keeps the sorting. Then applies the given filters. */
function resetFilters(filters = {}) {
  byId('lock-search').value = '';
  changeFilters({ ...DEFAULT_CHOICE, sort: choice.sort, ...filters });
}

function openFilterPanel(isOpen) {
  byId('filters').hidden = !isOpen;
  byId('toggle-filters').setAttribute('aria-expanded', isOpen);
}

function initFilterPanel() {
  const sortOptions = Object.entries(SORT_ORDERS).map(([name, order]) => [name, order.label]);
  const lists = [...FILTERS, { name: 'sort', label: t('sort_by'), options: sortOptions }];
  byId('filters').innerHTML =
    lists
      .map(({ name, label, options }) =>
        `<label>${esc(label)}<select id="filter-${name}" data-filter="${name}">${optionsHtml(options)}</select></label>`)
      .join('') + `<button class="button" data-action="reset-filters">${t('reset')}</button>`;

  byId('filters').addEventListener('change', ({ target }) => changeFilters({ [target.dataset.filter]: target.value }));
  byId('toggle-filters').addEventListener('click', () => openFilterPanel(byId('filters').hidden));
  byId('lock-search').addEventListener('input', showFromStart);
}

// ---------- HTML ----------

function tileHtml(lock) {
  return `<button class="tile${isOwned(lock) ? '' : ' is-gone'}" data-action="open-item" data-id="${esc(lock.id)}">
    <span class="picture">${pictureHtml(lock)}</span>
    ${beltBand(beltOf(lock))}
    <span class="tile-name">${esc(itemName(lock))}</span>
    <span class="tile-details">${esc(joinParts([lock.inventoryNumber, valueText(lock.mechanism)]))}</span>
    <span class="badges">${badgesHtml(lock)}</span>
  </button>`;
}

function rowHtml(lock) {
  const belt = beltOf(lock);
  const details = esc(joinParts([lock.inventoryNumber, valueText(lock.mechanism)]));
  return `<button class="list-row lock-columns${isOwned(lock) ? '' : ' is-gone'}" data-action="open-item" data-id="${esc(lock.id)}">
    <span class="picture">${pictureHtml(lock)}</span>
    <span class="wide-only">${esc(lock.inventoryNumber)}</span>
    <span>
      <span class="row-name">${esc(itemName(lock))}</span>
      <span class="row-details">${belt === 'none' ? '' : `${beltSquare(belt)} `}${details}</span>
    </span>
    <span class="wide-only">${esc(valueText(lock.mechanism))}</span>
    <span class="wide-only">${esc(valueText(lock.housing))}</span>
    <span class="wide-only">${beltSquare(belt)}</span>
    <span class="badges">${badgesHtml(lock)}</span>
  </button>`;
}

function listHead() {
  const sortable = (order, label) =>
    `<button data-action="sort-locks" data-order="${order}" aria-pressed="${choice.sort === order}">${label}</button>`;
  return `<div class="list-head lock-columns">
    <span></span>
    ${sortable('number', t('number_short'))}
    ${sortable('name', t('lock'))}
    <span>${t('mechanism')}</span>
    <span>${t('housing')}</span>
    ${sortable('belt', t('belt'))}
    <span>${t('status')}</span>
  </div>`;
}

function emptyHtml() {
  if (store.locks.length) {
    const reset = `<button class="button" data-action="reset-filters">${t('reset_search_and_filters')}</button>`;
    return emptyState(t('no_lock_matches'), t('no_lock_matches_hint'), reset);
  }
  return `<div class="empty">
    ${drawHousing('padlock')}
    <h2>${t('add_your_first_lock')}</h2>
    <p>${t('add_your_first_lock_hint')}</p>
    <button class="button primary" data-action="add-lock">${t('add_lock')}</button>
    <button class="button" data-action="open-data">${t('import_csv')}</button>
  </div>`;
}

// ---------- Events ----------

export function initLocks() {
  initFilterPanel();
  byId('show-more').addEventListener('click', () => {
    shownCount += PAGE_SIZE;
    renderLocks();
  });
  onAction('reset-filters', () => resetFilters());
  onAction('include-gone', () => changeFilters({ ownership: 'all' }));
  onAction('sort-locks', ({ order }) => {
    changeFilters({ sort: order });
    document.querySelector(`[data-order="${order}"]`).focus();
  });
}
