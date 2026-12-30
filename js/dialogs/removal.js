/** Marks an item as sold or given away. It stays on record. */

import { byId } from '../core/dom.js';
import { moneyToInput, parseMoney, today } from '../core/format.js';
import { t } from '../core/i18n.js';
import { isTool, itemName, leavingChanges } from '../data/items.js';
import { changeItem } from '../ui/change.js';

let currentItem = null;

export function openRemovalDialog(item) {
  currentItem = item;
  byId('removal-note').textContent = isTool(item)
    ? t('remove_note_tool', { name: itemName(item) })
    : t('remove_note_lock', { name: itemName(item), number: item.inventoryNumber });
  byId('removal-date').value = today();
  byId('removal-price').value = moneyToInput(item.salePrice);
  byId('removal-price').placeholder = t('example_amount');
  byId('removal-error').textContent = '';
  byId('removal-dialog').showModal();
}

function save(ownership) {
  const changes = leavingChanges(currentItem, ownership, byId('removal-date').value);
  if (ownership === 'sold') {
    changes.salePrice = parseMoney(byId('removal-price').value);
    if (Number.isNaN(changes.salePrice)) {
      byId('removal-error').textContent = t('error_amount');
      return;
    }
  }
  byId('removal-dialog').close();
  changeItem(currentItem.id, changes, ownership === 'sold' ? t('marked_as_sold') : t('marked_as_given_away'));
}

export function initRemoval() {
  byId('removal-price-label').textContent = t('sale_price');
  document.querySelectorAll('[data-removal]').forEach((button) =>
    button.addEventListener('click', () => save(button.dataset.removal)));
}
