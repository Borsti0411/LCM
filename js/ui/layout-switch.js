/** Tiles or list. The choice applies to locks and tools and is remembered in this browser. */

const STORAGE_KEY = 'layout';

let layout = 'tiles';
try {
  // 'ansicht' and 'liste' are the names used by version 1
  const stored = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('ansicht');
  if (stored === 'list' || stored === 'liste') layout = 'list';
} catch {
  // Storage may be blocked. The choice then only lasts until the page is closed.
}

export const isListLayout = () => layout === 'list';

export function initLayoutSwitch(onChange) {
  const buttons = document.querySelectorAll('[data-layout]');
  const showChoice = () =>
    buttons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.layout === layout));

  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      layout = button.dataset.layout;
      try {
        localStorage.setItem(STORAGE_KEY, layout);
      } catch {
        // See above
      }
      showChoice();
      onChange();
    }),
  );
  showChoice();
}
