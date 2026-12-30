/** Asks a yes or no question. */

import { byId } from '../core/dom.js';

/** @returns {Promise<boolean>} */
export function confirmDialog(title, text, yesLabel) {
  const dialog = byId('confirm-dialog');
  byId('confirm-title').textContent = title;
  byId('confirm-text').textContent = text;
  byId('confirm-yes').textContent = yesLabel;

  return new Promise((resolve) => {
    let answer = false;
    byId('confirm-yes').onclick = () => {
      answer = true;
      dialog.close();
    };
    byId('confirm-no').onclick = () => dialog.close();
    dialog.onclose = () => resolve(answer); // Also called when Escape is pressed
    dialog.showModal();
    byId('confirm-no').focus();
  });
}
