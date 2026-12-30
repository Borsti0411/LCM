/** Short message at the bottom of the screen, optionally with an undo button. */

import { byId } from '../core/dom.js';

let timer;

const isOpen = () => byId('toast').matches(':popover-open');

function hide() {
  if (isOpen()) byId('toast').hidePopover();
}

export function toast(message, undo) {
  byId('toast-text').textContent = message;
  byId('toast-undo').hidden = !undo;
  byId('toast-undo').onclick = () => {
    hide();
    undo();
  };
  // Opening it again puts it in front of a dialog that was opened in the meantime
  hide();
  byId('toast').showPopover();
  clearTimeout(timer);
  timer = setTimeout(hide, undo ? 7000 : 4000);
}
