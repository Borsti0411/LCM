/** Shows everything about one lock or tool. Progress can be ticked off here. */

import { imageUrl } from '../core/api.js';
import { byId, esc } from '../core/dom.js';
import { formatDate, formatMoney, isAmount } from '../core/format.js';
import { t, valueText } from '../core/i18n.js';
import { changeErrorText, deleteImages, deleteItem, findItem } from '../core/store.js';
import { beltOf, imageFilesOf, isOwned, isTool, itemName, returningChanges, sectionsOf } from '../data/items.js';
import { lpuState } from '../data/lpu.js';
import { onAction } from '../ui/actions.js';
import { changeItem } from '../ui/change.js';
import { confirmDialog } from '../ui/confirm.js';
import { beltBand, drawHousing, drawTool } from '../ui/drawings.js';
import { toast } from '../ui/toast.js';
import { openCopyForm, openItemForm } from './form.js';
import { openRemovalDialog } from './removal.js';

let currentId = null;

function openDetail(id) {
  currentId = id;
  render();
  byId('detail-dialog').showModal();
  byId('detail-body').scrollTop = 0;
  byId('detail-body').focus();
}

/** Called after every change of the collection */
export function refreshDetail() {
  if (!currentId) return;
  if (findItem(currentId)) render();
  else byId('detail-dialog').close();
}

function render() {
  const item = findItem(currentId);
  byId('detail-title').textContent = itemName(item);
  byId('detail-body').innerHTML =
    galleryHtml(item) +
    (isTool(item) ? '' : beltBand(beltOf(item))) +
    stateHtml(item) +
    sectionsOf(item).map((section) => sectionHtml(section, item)).join('') +
    (isOwned(item)
      ? `<button class="button" data-action="remove-item">${t('remove_from_collection')}</button>`
      : `<button class="button" data-action="return-item">${t('return_to_collection')}</button>`);
}

// ---------- HTML ----------

function galleryHtml(item) {
  const images = item.images ?? [];
  if (!images.length) return `<div class="gallery"><div>${isTool(item) ? drawTool() : drawHousing(item.housing)}</div></div>`;
  const name = esc(itemName(item));
  // Only a gallery that can be scrolled needs keyboard focus
  const attributes = images.length > 1 ? `tabindex="0" aria-label="${t('images_scroll_sideways')}"` : '';
  return `<div class="gallery" ${attributes}>${images
    .map((image, i) => `<img src="${imageUrl(image)}" alt="${t('image_n_of', { n: i + 1, name })}">`)
    .join('')}</div>`;
}

function stateHtml(item) {
  const states = [];
  if (!isTool(item)) {
    const lpuText = { match: `🥋 ${t('matches_lpu')}`, different: `≠🥋 ${t('differs_from_lpu')}` }[lpuState(item)];
    if (lpuText) states.push(lpuText);
  }
  if (!isOwned(item)) states.push(t('no_longer_in_the_collection'));
  else if (item.forSale) states.push(`🏷️ ${t('listed_for_sale')}`);
  return states.length ? `<div class="state-badges">${states.map((state) => `<span>${state}</span>`).join('')}</div>` : '';
}

function sectionHtml(section, item) {
  if (section.isProgress) {
    const checkboxes = section.fields.map(({ name, label }) =>
      `<label class="checkbox"><input type="checkbox" data-field="${name}"${item[name] ? ' checked' : ''}>${t(label)}</label>`);
    return `<h3>${section.title}</h3><div class="progress">${checkboxes.join('')}</div>`;
  }

  const entries = section.fields
    .filter((field) => field.type !== 'images') // Already shown in the gallery
    .map((field) => ({ field, value: valueHtml(item[field.name], field) }))
    .filter(({ value }) => value);
  if (!entries.length) return '';
  const isWide = ({ type }) => type === 'longtext' || type === 'url';
  return `<h3>${section.detailTitle ?? section.title}</h3><dl>${entries
    .map(({ field, value }) => `<div${isWide(field) ? ' class="full-width"' : ''}><dt>${t(field.label)}</dt><dd>${value}</dd></div>`)
    .join('')}</dl>`;
}

/** Empty if there is nothing to show */
function valueHtml(value, field) {
  switch (field.type) {
    case 'checkbox':
      return valueText(value ? 'yes' : 'no');
    case 'money':
      return isAmount(value) ? esc(formatMoney(value)) : '';
    case 'date':
      return esc(formatDate(value));
    case 'url':
      return linkHtml(value);
    case 'select':
    case 'mastering':
      return esc(valueText(value));
    default:
      return esc(value);
  }
}

function linkHtml(url) {
  if (!/^https?:\/\//i.test(url || '')) return esc(url);
  const text = url.replace(/^https?:\/\/(www\.)?/, '');
  return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
}

// ---------- Actions ----------

async function deleteCurrentItem() {
  const item = findItem(currentId);
  if (!item) return;
  const name = itemName(item) + (item.inventoryNumber ? ` (${item.inventoryNumber})` : '');
  const isConfirmed = await confirmDialog(
    isTool(item) ? t('delete_tool') : t('delete_lock'),
    t('delete_note', { name, n: item.images?.length || 0 }),
    t('delete_permanently'),
  );
  if (!isConfirmed) return;
  try {
    await deleteItem(item.id);
    byId('detail-dialog').close();
    deleteImages(imageFilesOf(item));
    toast(t('deleted'));
  } catch (error) {
    toast(changeErrorText(error));
  }
}

export function initDetail() {
  const dialog = byId('detail-dialog');
  dialog.addEventListener('close', () => {
    currentId = null;
  });
  byId('detail-body').addEventListener('change', async ({ target }) => {
    const isSaved = await changeItem(currentId, { [target.dataset.field]: target.checked });
    if (!isSaved) refreshDetail(); // Put the tick back
  });
  byId('detail-edit').addEventListener('click', () => {
    const item = findItem(currentId);
    dialog.close();
    openItemForm(item);
  });
  byId('detail-duplicate').addEventListener('click', () => {
    const item = findItem(currentId);
    dialog.close();
    openCopyForm(item);
  });
  byId('detail-delete').addEventListener('click', deleteCurrentItem);

  onAction('open-item', ({ id }) => findItem(id) && openDetail(id));
  onAction('remove-item', () => openRemovalDialog(findItem(currentId)));
  onAction('return-item', () =>
    changeItem(currentId, returningChanges(), t('back_in_the_collection')));
}
