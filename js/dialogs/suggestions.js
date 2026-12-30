/**
 * The list of suggestions for brand and model while typing.
 *
 * js/data/suggestions.js finds them. If an LPU lock is chosen, js/data/lpu-takeover.js
 * decides which of its values are filled in.
 */

import { byId, esc, joinParts } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { store } from '../core/store.js';
import { filledInByLink, isStillNamedLike, takeOver, withoutTakeover } from '../data/lpu-takeover.js';
import { lpu } from '../data/lpu.js';
import { suggestBrands, suggestModels } from '../data/suggestions.js';
import { beltDot } from '../ui/drawings.js';

const MAX_OPTIONS = 60;

/** Name of the field whose list is open: 'brand', 'model' or '' */
let openField = '';
/** @type {import('../data/suggestions.js').Suggestion[]} */
let options = [];
let activeIndex = -1;
/** The LPU lock chosen last and the values it has filled in, null if there is none */
let takeover = null;

const input = (field) => byId(`field-${field}`);
const listOf = (field) => byId(`options-${field}`);

/** HTML of a text field with suggestions, used by the form */
export const comboboxHtml = (field, label, value) => `<div class="field combobox">
    <label for="field-${field}">${label}</label>
    <input type="text" id="field-${field}" value="${esc(value)}" role="combobox" data-suggest="${field}"
      aria-expanded="false" aria-autocomplete="list" aria-controls="options-${field}">
    <div class="options" id="options-${field}" role="listbox" aria-label="${label}" hidden></div>
    ${field === 'model' ? '<span class="hint" id="lpu-note" role="status"></span>' : ''}
  </div>`;

export function resetSuggestions() {
  openField = '';
  activeIndex = -1;
  takeover = null;
}

export const hasOpenSuggestions = () => openField !== '';

// ---------- Showing the list ----------

function openSuggestions(field) {
  closeSuggestions();
  const all =
    field === 'brand'
      ? suggestBrands(input('brand').value, store.locks, lpu.locks)
      : suggestModels(input('brand').value, input('model').value, store.locks, lpu.locks);
  const isAlreadyComplete = field === 'brand' && all.length === 1 && all[0].text === input('brand').value;
  if (!all.length || isAlreadyComplete) return;

  options = all.slice(0, MAX_OPTIONS);
  openField = field;
  const list = listOf(field);
  list.innerHTML =
    options.map(optionHtml).join('') +
    (all.length > MAX_OPTIONS ? `<div class="more">${t('n_more_type', { n: all.length - MAX_OPTIONS })}</div>` : '');
  list.hidden = false;
  list.scrollTop = 0;
  input(field).setAttribute('aria-expanded', 'true');
}

function optionHtml({ text, details, lpuLock }, index) {
  const small = details && `<small>${lpuLock ? beltDot(lpuLock.belt) : ''}${esc(details)}</small>`;
  return `<div role="option" id="option-${index}" data-option="${index}" aria-selected="false">${esc(text)}${small}</div>`;
}

export function closeSuggestions() {
  if (!openField) return;
  listOf(openField).hidden = true;
  input(openField).setAttribute('aria-expanded', 'false');
  input(openField).removeAttribute('aria-activedescendant');
  openField = '';
  activeIndex = -1;
}

function moveSelection(step) {
  if (activeIndex < 0 && step < 0) activeIndex = 0; // Arrow up starts at the end of the list
  activeIndex = (activeIndex + step + options.length) % options.length;
  listOf(openField).querySelectorAll('[role=option]').forEach((element, index) =>
    element.setAttribute('aria-selected', index === activeIndex));
  byId(`option-${activeIndex}`).scrollIntoView({ block: 'nearest' });
  input(openField).setAttribute('aria-activedescendant', `option-${activeIndex}`);
}

// ---------- Choosing a suggestion ----------

const TAKEOVER_FIELDS = ['belt', 'danPoints', 'mechanism', 'lpuUrl'];

const readTakeoverFields = () => Object.fromEntries(TAKEOVER_FIELDS.map((field) => [field, input(field).value]));
const writeTakeoverFields = (values) => TAKEOVER_FIELDS.forEach((field) => (input(field).value = values[field]));

function choose(option) {
  const field = openField;
  closeSuggestions();
  input('brand').value = option.brand;
  if (field === 'brand') {
    undoTakeoverIfRenamed();
    return;
  }
  input('model').value = option.model;
  if (option.lpuLock) applyLpuLock(option.lpuLock);
  else undoTakeoverIfRenamed();
}

function applyLpuLock(lock) {
  const current = readTakeoverFields();
  const previous = { ...filledInByLink(current), ...takeover?.filledIn };
  const { values, filledIn, takenTexts, keptTexts } = takeOver(current, previous, lock);
  writeTakeoverFields(values);
  takeover = { lock, filledIn };
  byId('lpu-note').textContent = joinParts(
    [
      takenTexts.length && t('taken_from_lpu', { list: takenTexts.join(', ') }),
      keptTexts.length && t('entry_kept', { list: keptTexts.join(', ') }),
    ],
    ' ',
  );
}

/** The LPU values must not stay if the user turns the lock into another one. */
function undoTakeoverIfRenamed() {
  if (!takeover || isStillNamedLike(takeover.lock, input('brand').value, input('model').value)) return;
  writeTakeoverFields(withoutTakeover(readTakeoverFields(), takeover.filledIn));
  takeover = null;
  byId('lpu-note').textContent = '';
}

// ---------- Events ----------

/** @param {HTMLElement} container The form. Its content may be replaced at any time. */
export function initSuggestions(container) {
  const fieldOf = (event) => event.target.dataset.suggest;

  container.addEventListener('input', (event) => {
    if (fieldOf(event)) openSuggestions(fieldOf(event));
  });
  container.addEventListener('change', (event) => {
    if (fieldOf(event)) undoTakeoverIfRenamed();
  });
  container.addEventListener('click', (event) => {
    const option = event.target.closest('[data-option]');
    if (option) choose(options[option.dataset.option]);
    else if (fieldOf(event) && fieldOf(event) !== openField) openSuggestions(fieldOf(event));
  });
  container.addEventListener('mousedown', (event) => {
    // The text field must keep the focus, otherwise the list closes before the click arrives
    if (event.target.closest('.options')) event.preventDefault();
  });
  container.addEventListener('focusout', (event) => {
    if (fieldOf(event)) closeSuggestions();
  });
  container.addEventListener('keydown', (event) => {
    const field = fieldOf(event);
    if (!field) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!openField) openSuggestions(field);
      if (openField) moveSelection(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' && openField) {
      event.preventDefault();
      if (activeIndex >= 0) choose(options[activeIndex]);
      else closeSuggestions();
    } else if (event.key === 'Escape' && openField) {
      event.preventDefault();
      event.stopPropagation();
      closeSuggestions();
    }
  });
}
