/** Page "To do": which steps are still missing for which lock, and the comparison with the LPU list. */

import { byId, emptyState, esc, joinParts } from '../core/dom.js';
import { t, valueText } from '../core/i18n.js';
import { changeErrorText, findItem, store, updateItems } from '../core/store.js';
import { byInventoryNumber, isOwned, itemName } from '../data/items.js';
import { lpu, lpuProposals, proposeLpuChange } from '../data/lpu.js';
import { onAction } from '../ui/actions.js';
import { changeItem } from '../ui/change.js';
import { confirmDialog } from '../ui/confirm.js';
import { beltDot } from '../ui/drawings.js';
import { toast } from '../ui/toast.js';
import { goToPage, renderCurrentPage } from './router.js';

/** A step is open as long as its field is not ticked. "done" is what to store once it is finished. */
const STEPS = [
  { field: 'todo', label: t('todo'), isOpen: (lock) => lock.todo, done: '' },
  { field: 'picked', label: t('step_pick') },
  { field: 'inspected', label: t('step_inspect') },
  { field: 'lockLabelled', label: t('step_label_lock') },
  // Without keys there is nothing to label
  { field: 'keysLabelled', label: t('step_label_keys'), isOpen: (lock) => !lock.keysLabelled && lock.keyCount !== 0 },
  { field: 'photosTaken', label: t('step_take_photos') },
  { field: 'videoRecorded', label: t('step_record_video') },
];
const COMPARISON = 'lpu-comparison';

let currentStep = 'todo';

const openLocks = (step) =>
  store.locks.filter((lock) => isOwned(lock) && (step.isOpen ? step.isOpen(lock) : !lock[step.field])).sort(byInventoryNumber);

export function renderTodo() {
  const differences = lpuProposals(store.locks);
  const stepButton = (name, label, count) =>
    `<button class="button" data-action="choose-step" data-step="${name}" aria-pressed="${name === currentStep}">
      ${label} <span>${count}</span>
    </button>`;
  byId('todo-steps').innerHTML =
    STEPS.map((step) => stepButton(step.field, step.label, openLocks(step).length)).join('') +
    stepButton(COMPARISON, t('lpu_comparison'), differences.length);

  byId('todo-list').innerHTML =
    currentStep === COMPARISON
      ? comparisonHtml(differences)
      : stepHtml(STEPS.find((step) => step.field === currentStep));
}

// ---------- Steps ----------

function stepHtml(step) {
  const locks = openLocks(step);
  if (locks.length) return locks.map((lock) => taskHtml(lock, step)).join('');
  if (!store.isLoaded) return '';
  return emptyState(t('nothing_left_here'), store.locks.length ? t('nothing_left_hint') : t('nothing_left_hint_empty'));
}

function taskHtml(lock, step) {
  const isNote = step.field === 'todo';
  const headline = isNote
    ? `<span class="task-text">${esc(lock.todo)}</span>`
    : `<span class="task-name">${esc(itemName(lock))}</span>`;
  const details = joinParts([lock.inventoryNumber, isNote ? itemName(lock) : valueText(lock.mechanism)]);
  return `<div class="task">
    <button class="task-item" data-action="open-item" data-id="${esc(lock.id)}">${headline}<span>${esc(details)}</span></button>
    <button class="button" data-action="finish-step" data-id="${esc(lock.id)}">${t('done')}</button>
  </div>`;
}

// ---------- Comparison with the LPU list ----------

function comparisonHtml(differences) {
  if (!differences.length) {
    if (!store.isLoaded) return '';
    return emptyState(t('everything_matches'), lpu.locks.length ? t('everything_matches_hint') : t('lpu_list_not_loaded'));
  }
  const applyAll = `<p><button class="button" data-action="apply-all-lpu">${t('apply_all_n', { n: differences.length })}</button></p>`;
  return (differences.length > 1 ? applyAll : '') + differences.map(differenceHtml).join('');
}

function differenceHtml({ lock, change }) {
  const id = esc(lock.id);
  return `<div class="task">
    <button class="task-item" data-action="open-item" data-id="${id}">
      <span class="task-name">${esc(itemName(lock))}</span>
      <span>${esc(lock.inventoryNumber)}</span>
      <span class="task-text">${beltDot(change.belt)}${esc(change.text)}</span>
    </button>
    <button class="button" data-action="keep-own" data-id="${id}">${t('keep_mine')}</button>
    <button class="button primary" data-action="apply-lpu" data-id="${id}">${t('apply')}</button>
  </div>`;
}

async function applyAll() {
  const differences = lpuProposals(store.locks);
  const note = t('apply_all_note', { n: differences.length });
  if (!(await confirmDialog(t('apply_all'), note, t('apply')))) return;

  let updated = 0;
  try {
    const updates = differences.map(({ lock, change }) => ({ id: lock.id, fields: change.fields }));
    await updateItems(updates, (count) => {
      updated = count;
      toast(t('x_of_y', { x: count, y: updates.length }));
    });
    toast(t('n_updated', { n: updated }));
  } catch (error) {
    toast(`${t('n_updated', { n: updated })} ${changeErrorText(error)}`);
  }
}

// ---------- Events ----------

export function initTodo() {
  onAction('open-comparison', () => {
    currentStep = COMPARISON;
    goToPage('todo');
  });
  onAction('choose-step', ({ step }) => {
    currentStep = step;
    renderCurrentPage();
    const button = document.querySelector(`[data-step="${step}"]`);
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
  onAction('finish-step', ({ id }) => {
    const step = STEPS.find(({ field }) => field === currentStep);
    changeItem(id, { [step.field]: step.done ?? true }, t('done'));
  });
  onAction('apply-lpu', ({ id }) => {
    const change = proposeLpuChange(findItem(id));
    if (change) changeItem(id, change.fields, t('applied'));
  });
  onAction('keep-own', ({ id }) => {
    const change = proposeLpuChange(findItem(id));
    if (change) changeItem(id, { lpuAccepted: change.acceptedKey }, t('left_unchanged'));
  });
  onAction('apply-all-lpu', applyAll);
}
