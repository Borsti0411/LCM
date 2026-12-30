/** Page "Belts": how many locks of each belt are picked. */

import { byId } from '../core/dom.js';
import { locale, t, valueText } from '../core/i18n.js';
import { store } from '../core/store.js';
import { BELTS } from '../data/fields.js';
import { beltOf, countsForBelts, isOwned } from '../data/items.js';
import { onAction } from '../ui/actions.js';
import { beltColor } from '../ui/drawings.js';
import { showLocksOfBelt } from './locks.js';

export function renderBelts() {
  const locks = store.locks.filter(countsForBelts);
  const picked = locks.filter((lock) => lock.picked);
  const pickedGoneCount = picked.filter((lock) => !isOwned(lock)).length;
  const danPoints = picked.reduce((sum, lock) => sum + (lock.danPoints || 0), 0);

  byId('belt-summary').textContent = t('belt_summary', {
    x: picked.length,
    y: locks.length,
    points: danPoints.toLocaleString(locale),
  });
  byId('belt-gone-note').textContent = pickedGoneCount ? ` ${t('n_picked_gone', { n: pickedGoneCount })}` : '';

  const count = (list, belt) => list.filter((lock) => beltOf(lock) === belt).length;
  const rows = BELTS.map((belt) => ({ belt, all: count(locks, belt), picked: count(picked, belt) }));
  const longest = Math.max(1, ...rows.map((row) => row.all));
  byId('belt-list').innerHTML = rows.map((row) => rowHtml(row, longest)).join('');
}

function rowHtml({ belt, all, picked }, longest) {
  const width = (count) => `width:${(count / longest) * 100}%`;
  return `<button class="belt-row" data-action="show-belt" data-belt="${belt}" style="--belt:${beltColor(belt)}">
    <b>${valueText(belt)}</b>
    <span class="bar"><span class="bar-all" style="${width(all)}"></span><span style="${width(picked)}"></span></span>
    <span class="belt-count">${t('x_of_y_picked', { x: picked, y: all })}</span>
  </button>`;
}

export const initBelts = () => onAction('show-belt', ({ belt }) => showLocksOfBelt(belt));
