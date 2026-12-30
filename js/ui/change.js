/** Changes some fields of an item right away and offers to undo it. */

import { changeErrorText, findItem, updateItem } from '../core/store.js';
import { emptyValue } from '../data/fields.js';
import { fieldsOf } from '../data/items.js';
import { toast } from './toast.js';

/** @returns {Promise<boolean>} Whether the change was saved */
export async function changeItem(id, changes, message) {
  const item = findItem(id);
  if (!item) return false;

  const previous = {};
  for (const name of Object.keys(changes)) {
    previous[name] = item[name] ?? emptyValue(fieldsOf(item).find((field) => field.name === name));
  }
  try {
    await updateItem(id, changes);
  } catch (error) {
    toast(changeErrorText(error));
    return false;
  }
  if (message) toast(message, () => changeItem(id, previous));
  return true;
}
