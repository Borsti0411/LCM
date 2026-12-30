/**
 * Clicks on buttons that are created and replaced while the page is running.
 *
 * A button carries the name of its action: <button data-action="open-item" data-id="…">.
 * The module responsible for the action registers what should happen.
 */

const actions = new Map();

/** @param {(data: DOMStringMap, button: HTMLElement) => void} handler */
export const onAction = (name, handler) => actions.set(name, handler);

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action], [data-close]');
  if (!button) return;
  if ('close' in button.dataset) button.closest('dialog').close();
  else actions.get(button.dataset.action)?.(button.dataset, button);
});
