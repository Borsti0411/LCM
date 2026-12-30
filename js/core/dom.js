/** Small helpers for working with the page. */

export const byId = (id) => document.getElementById(id);

/** Escapes a value for use inside HTML text and attributes. */
export const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** Joins the parts that are not empty. */
export const joinParts = (parts, separator = ', ') => parts.filter(Boolean).join(separator);

export const lower = (value) => String(value ?? '').trim().toLowerCase();

/** Splits a search text into lower case words. */
export const searchWords = (text) => lower(text).split(/\s+/).filter(Boolean);

/** Builds the <option> elements of a list from [value, label] pairs. */
export const optionsHtml = (pairs, selected) =>
  pairs
    .map(([value, label]) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`)
    .join('');

/** A block with a headline and a hint for lists that have nothing to show. */
export const emptyState = (title, hint, extra = '') =>
  `<div class="empty"><h2>${title}</h2><p>${hint}</p>${extra}</div>`;

/** A new random id. crypto.randomUUID() would only exist on https pages and localhost. */
export function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
