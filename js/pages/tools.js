/** Page "Tools": all tools, grouped by type. */

import { byId, emptyState, esc, joinParts, optionsHtml, searchWords } from '../core/dom.js';
import { compareText, formatMoney, isAmount } from '../core/format.js';
import { searchableValue, t, valueText } from '../core/i18n.js';
import { store } from '../core/store.js';
import { TOOL_TYPES } from '../data/fields.js';
import { isOwned, itemName, matchesOwnership } from '../data/items.js';
import { ownershipTag, pictureHtml } from '../ui/item-parts.js';
import { isListLayout } from '../ui/layout-switch.js';

const typeOf = (tool) => (TOOL_TYPES.includes(tool.type) ? tool.type : '');
const price = (tool) => (isAmount(tool.purchasePrice) ? formatMoney(tool.purchasePrice) : '');
const pieces = (tool) => t('n_pieces', { n: tool.quantity });

export function renderTools() {
  const ownedCount = store.tools.filter(isOwned).length;
  byId('tool-count').textContent = ownedCount ? t('n_tools', { n: ownedCount }) : t('tools');

  const tools = filteredTools();
  const groups = [...TOOL_TYPES, '']
    .map((type) => ({ type, tools: tools.filter((tool) => typeOf(tool) === type) }))
    .filter((group) => group.tools.length);
  byId('tool-list').innerHTML = groups.map(groupHtml).join('') || emptyHtml();
}

function filteredTools() {
  const words = searchWords(byId('tool-search').value);
  const type = byId('tool-type').value;
  const ownership = byId('tool-ownership').value;
  return store.tools
    .filter((tool) => matchesOwnership(tool, ownership) && (!type || tool.type === type))
    .filter((tool) => {
      const text = [tool.name, tool.brand, searchableValue(tool.type), tool.notes].join(' ').toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => compareText(itemName(a), itemName(b)));
}

function emptyHtml() {
  if (!store.isLoaded) return '';
  return store.tools.length
    ? emptyState(t('no_tool_matches'), t('no_tool_matches_hint'))
    : emptyState(t('add_your_first_tool'), t('add_your_first_tool_hint'));
}

const groupHtml = ({ type, tools }) =>
  `<h3>${valueText(type) || t('no_type')} <small>${tools.length}</small></h3>
  <div class="${isListLayout() ? '' : 'tiles tools-as-tiles'}">${tools.map(isListLayout() ? rowHtml : tileHtml).join('')}</div>`;

function tileHtml(tool) {
  const details = joinParts([tool.quantity > 1 && pieces(tool), price(tool), valueText(tool.condition)]);
  return `<button class="tile${isOwned(tool) ? '' : ' is-gone'}" data-action="open-item" data-id="${esc(tool.id)}">
    <span class="picture">${pictureHtml(tool)}</span>
    <span class="tile-name">${esc(itemName(tool))}</span>
    <span class="tile-details">${esc(details)}</span>
    <span class="badges">${ownershipTag(tool)}</span>
  </button>`;
}

function rowHtml(tool) {
  const hasQuantity = typeof tool.quantity === 'number';
  const details = joinParts([tool.quantity > 1 && pieces(tool), valueText(tool.condition)]);
  return `<button class="list-row tool-columns${isOwned(tool) ? '' : ' is-gone'}" data-action="open-item" data-id="${esc(tool.id)}">
    <span class="picture">${pictureHtml(tool)}</span>
    <span>
      <span class="row-name">${esc(itemName(tool))}</span>
      <span class="row-details">${esc(details)}</span>
    </span>
    <span class="wide-only">${hasQuantity ? pieces(tool) : ''}</span>
    <span class="wide-only">${esc(valueText(tool.condition))}</span>
    <span class="wide-only">${isOwned(tool) ? '' : esc(valueText(tool.ownership))}</span>
    <span class="amount">${esc(price(tool))}</span>
  </button>`;
}

export function initTools() {
  byId('tool-type').innerHTML = optionsHtml([['', t('all')], ...TOOL_TYPES.map((type) => [type, valueText(type)])]);
  byId('tool-search').addEventListener('input', renderTools);
  byId('tool-type').addEventListener('change', renderTools);
  byId('tool-ownership').addEventListener('change', renderTools);
}
