/** Form for adding, editing and duplicating locks and tools. It is built from js/data/fields.js. */

import { byId, esc, optionsHtml } from '../core/dom.js';
import { compareText, moneyToInput, today } from '../core/format.js';
import { t, valueText } from '../core/i18n.js';
import { changeErrorText, createItem, deleteImages, findItem, reload, store, updateItem } from '../core/store.js';
import { EditSession } from '../data/edit-session.js';
import { findErrors, parseInput, resolveContradictions } from '../data/form-values.js';
import {
  fieldsOf, inventoryNumberForCopy, isTool, leavingChanges, nextInventoryNumber, returningChanges, sectionsOf,
} from '../data/items.js';
import { onAction } from '../ui/actions.js';
import { confirmDialog } from '../ui/confirm.js';
import { toast } from '../ui/toast.js';
import { imagesHtml, initFormImages, openImageDraft } from './form-images.js';
import { closeSuggestions, comboboxHtml, hasOpenSuggestions, initSuggestions, resetSuggestions } from './suggestions.js';

/** The values the form was opened with */
let template = {};
/** @type {EditSession} */
let session;
/** @type {import('../data/image-draft.js').ImageDraft} */
let draft;
let isSaving = false;

const input = (field) => byId(`field-${field.name ?? field}`);

// ---------- Opening ----------

export function openItemForm(item) {
  open(item, isTool(item) ? t('edit_tool') : t('edit_lock'), isTool(item) ? 'name' : 'inventoryNumber');
}

const openLockForm = () =>
  open({ inventoryNumber: nextInventoryNumber(store.locks), belt: 'none' }, t('add_lock'), 'brand');

const openToolForm = () => open({ kind: 'tool', quantity: 1 }, t('add_tool'), 'name');

/** What describes one single item and therefore is not copied */
const INDIVIDUAL_FIELDS = [
  'id', 'images', 'thumbnail', 'crop', 'purchasePrice', 'purchaseDate', 'ownership', 'removedDate', 'salePrice',
  'createdAt', 'updatedAt', 'lpuUrl', 'lpuAccepted', 'inspected', 'picked', 'lockLabelled', 'keysLabelled',
  'photosTaken', 'videoRecorded', 'videoUrl', 'todo',
];

export function openCopyForm(item) {
  const copy = { ...item };
  INDIVIDUAL_FIELDS.forEach((name) => delete copy[name]);
  if (isTool(item)) {
    open(copy, t('add_tool'), 'name');
  } else {
    copy.inventoryNumber = inventoryNumberForCopy(item.inventoryNumber, store.locks);
    open(copy, t('add_lock'), 'brand');
  }
}

function open(values, title, focusedField) {
  template = values;
  resetSuggestions();
  byId('form-title').textContent = title;
  byId('form-error').textContent = '';
  byId('form-body').innerHTML = sectionsOf(values).map(sectionHtml).join('') + (isTool(values) ? brandListHtml() : '');
  draft = openImageDraft(values, updateSaveButton);
  session = new EditSession(values, readForm());
  updateSaveButton();

  byId('form-dialog').showModal();
  byId('form-body').scrollTop = 0;
  input(focusedField).focus({ preventScroll: true });
}

// ---------- HTML ----------

const sectionHtml = ({ title, fields }) =>
  `<fieldset><legend>${title}</legend><div class="form-grid">${fields.map(fieldHtml).join('')}</div></fieldset>`;

/** Type and further attributes of the <input> element */
const INPUT_ATTRIBUTES = {
  text: 'type="text"',
  mastering: 'type="text"',
  money: 'type="text" inputmode="decimal"',
  number: 'type="number" min="0" step="1" inputmode="numeric"',
  date: 'type="date"',
  url: 'type="url" inputmode="url"',
};

function fieldHtml(field) {
  const { name, type, hint } = field;
  const label = t(field.label);
  const value = template[name];
  const id = `id="field-${name}"`;

  switch (type) {
    case 'images':
      return imagesHtml();
    case 'suggest':
      return comboboxHtml(name, label, value);
    case 'checkbox':
      return `<label class="checkbox"><input type="checkbox" ${id}${value ? ' checked' : ''}>${label}</label>`;
    case 'longtext':
      return `<label class="field full-width">${label}<textarea ${id}>${esc(value)}</textarea></label>`;
    case 'select': {
      const options = field.options.map((option) => [option, valueText(option)]);
      // Every lock has a belt, even if it is "none"
      if (name !== 'belt') options.unshift(['', field.emptyOption ?? t('please_choose')]);
      return `<label class="field">${label}<select ${id}>${optionsHtml(options, value)}</select></label>`;
    }
    default: {
      const placeholder = { money: t('example_amount'), url: 'https://' }[type] ?? field.placeholder ?? '';
      const brandList = isTool(template) && name === 'brand' ? ' list="tool-brands"' : '';
      const describedBy = `${hint ? `hint-${name} ` : ''}error-${name}`;
      const shownValue = { money: moneyToInput, mastering: valueText }[type]?.(value) ?? value;
      return `<label class="field${type === 'url' ? ' full-width' : ''}">${label}
        <input ${id} ${INPUT_ATTRIBUTES[type]} value="${esc(shownValue)}"
          placeholder="${esc(placeholder)}"${brandList} aria-describedby="${describedBy}">
        ${hint ? `<span class="hint" id="hint-${name}">${hint}</span>` : ''}
        <span class="error" id="error-${name}"></span></label>`;
    }
  }
}

/** Brands of the other tools as suggestions */
function brandListHtml() {
  const brands = [...new Set(store.tools.map((tool) => tool.brand).filter(Boolean))].sort(compareText);
  return `<datalist id="tool-brands">${brands.map((brand) => `<option value="${esc(brand)}">`).join('')}</datalist>`;
}

// ---------- Reading and checking ----------

function readForm() {
  const item = isTool(template) ? { kind: 'tool' } : {};
  for (const field of fieldsOf(template)) {
    if (field.type === 'images') Object.assign(item, draft.values);
    else item[field.name] = parseInput(field, rawValue(input(field)));
  }
  return item;
}

function rawValue(element) {
  if (element.type === 'checkbox') return element.checked;
  // Number fields hide what they do not understand behind an empty value
  return element.validity.badInput ? '?' : element.value;
}

/** Shows the errors next to the fields. Returns whether everything is fine. */
function validate(values) {
  const otherLocks = store.locks.filter((lock) => lock.id !== session.id);
  const errors = findErrors(values, otherLocks);
  for (const { name } of fieldsOf(template)) {
    const errorElement = byId(`error-${name}`);
    if (!errorElement) continue; // This kind of field cannot be wrong
    errorElement.textContent = errors[name] ?? '';
    input(name).setAttribute('aria-invalid', name in errors);
  }
  const [firstInvalid] = Object.keys(errors);
  if (!firstInvalid) return true;
  input(firstInvalid).focus();
  byId('form-error').textContent = t('error_marked_fields');
  return false;
}

// ---------- Saving and closing ----------

function updateSaveButton() {
  byId('form-save').disabled = isSaving || draft.isBusy;
}

async function save(event) {
  event.preventDefault();
  if (byId('form-save').disabled) return;
  if (!store.isLoaded) {
    byId('form-error').textContent = t('error_not_loaded_yet');
    return;
  }
  if (!validate(readForm())) return;

  isSaving = true;
  updateSaveButton();
  byId('form-error').textContent = '';
  try {
    await reload(); // Another device may have changed the item since the form was opened
    const values = resolveContradictions(readForm());
    if (validate(values)) await saveChanges(values);
  } catch (error) {
    byId('form-error').textContent = changeErrorText(error);
  }
  isSaving = false;
  updateSaveButton();
}

async function saveChanges(values) {
  const latest = findItem(session.id);
  if (!session.isNew && !latest) {
    byId('form-error').textContent = t('error_deleted_elsewhere');
    return;
  }
  const changes = session.changes(values, latest);
  if (session.isNew) await createItem(session.id, changes);
  else if (Object.keys(changes).length) await updateItem(session.id, changes);

  deleteImages(session.unusedFiles(draft.uploads, changes, latest));
  draft.close();
  byId('form-dialog').close();
  toast(t('saved'));
}

async function cancel() {
  if (isSaving) return;
  const isChanged = draft.isBusy || draft.uploads.length > 0 || session.isChanged(readForm());
  if (isChanged && !(await confirmDialog(t('discard_changes'), t('discard_changes_hint'), t('discard')))) return;
  draft.discard();
  byId('form-dialog').close();
}

/** Fields that follow from others */
function updateDependentFields({ target }) {
  if (target.id === 'field-videoUrl' && target.value.trim()) {
    input('videoRecorded').checked = true;
  }
  if (target.id === 'field-ownership') {
    const changes = target.value
      ? leavingChanges(template, target.value, input('removedDate').value || today())
      : returningChanges();
    input('removedDate').value = changes.removedDate;
    if ('forSale' in changes) input('forSale').checked = changes.forSale;
  }
}

export function initForm() {
  const body = byId('form-body');
  initSuggestions(body);
  initFormImages(body);
  body.addEventListener('change', updateDependentFields);

  byId('item-form').addEventListener('submit', save);
  byId('item-form').addEventListener('input', () => {
    byId('form-error').textContent = '';
  });
  byId('form-close').addEventListener('click', cancel);
  byId('form-cancel').addEventListener('click', cancel);
  byId('form-dialog').addEventListener('cancel', (event) => {
    if (event.target !== event.currentTarget) return; // From the file selection inside the form
    event.preventDefault();
    if (hasOpenSuggestions()) closeSuggestions();
    else cancel();
  });
  onAction('add-lock', openLockForm);
  onAction('add-tool', openToolForm);
}
