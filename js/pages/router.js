/** Shows one page at a time. The part of the address behind # names the page. */

import { byId } from '../core/dom.js';

const DEFAULT_PAGE = 'locks';
const pages = new Map();

/** @param {() => void} render Fills the page with the current data */
export const registerPage = (name, render) => pages.set(name, render);

function currentPage() {
  const name = location.hash.slice(1);
  return pages.has(name) ? name : DEFAULT_PAGE;
}

export const goToPage = (name) => {
  location.hash = name;
};

export const renderCurrentPage = () => pages.get(currentPage())();

function showCurrentPage() {
  const current = currentPage();
  for (const name of pages.keys()) {
    byId(`page-${name}`).hidden = name !== current;
    const link = document.querySelector(`[data-page-link="${name}"]`);
    if (name === current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  renderCurrentPage();
}

export function startRouter() {
  addEventListener('hashchange', () => {
    showCurrentPage();
    scrollTo(0, 0);
  });
  showCurrentPage();
}
