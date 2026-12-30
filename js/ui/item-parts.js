/** Pieces of HTML that show a lock or a tool in tiles, rows and the detail view. */

import { imageUrl } from '../core/api.js';
import { esc } from '../core/dom.js';
import { t, valueText } from '../core/i18n.js';
import { beltText, isOwned, isTool, keyCount } from '../data/items.js';
import { lpuState } from '../data/lpu.js';
import { blackBeltDegree, drawHousing, drawTool } from './drawings.js';

/** The cropped preview image, otherwise the first image, otherwise a drawing. */
export function pictureHtml(item) {
  const image = item.images?.[0] && (item.thumbnail || item.images[0]);
  if (image) return `<img loading="lazy" src="${imageUrl(image)}" alt="">`;
  return isTool(item) ? drawTool() : drawHousing(item.housing);
}

const emojiHtml = (emoji, label, extra = '') =>
  `<span class="emoji" role="img" aria-label="${esc(label)}" title="${esc(label)}">${emoji}${extra}</span>`;

// ---------- Badges ----------

/** Shown in this order. "applies" decides whether a lock has the badge. */
const BADGES = [
  { emoji: '🥋', label: t('matches_lpu'), applies: (lock) => lpuState(lock) === 'match' },
  { emoji: '≠🥋', label: t('differs_from_lpu'), applies: (lock) => lpuState(lock) === 'different' },
  { emoji: '🏷️', label: t('listed_for_sale'), applies: (lock) => isOwned(lock) && lock.forSale },
  { emoji: '🔓', label: t('picked'), applies: (lock) => lock.picked },
  { emoji: '🔑', label: t('has_keys'), applies: (lock) => keyCount(lock) > 0, count: keyCount },
  { emoji: '💳', label: t('key_card'), applies: (lock) => lock.keyCard },
  { emoji: '📷', label: t('photos_taken'), applies: (lock) => lock.photosTaken },
  { emoji: '🎬', label: t('video_recorded'), applies: (lock) => lock.videoRecorded },
];

/** 'Sold' or 'Given away' */
export const ownershipTag = (item) =>
  isOwned(item) ? '' : `<span class="tag">${esc(valueText(item.ownership))}</span>`;

export function badgesHtml(lock) {
  const badges = BADGES.filter((badge) => badge.applies(lock)).map((badge) => {
    if (!badge.count) return emojiHtml(badge.emoji, badge.label);
    const count = badge.count(lock);
    return emojiHtml(badge.emoji, t('n_keys', { n: count }), `<small>${count}</small>`);
  });
  return ownershipTag(lock) + badges.join('');
}

/** Explains the badges that appear on at least one of the locks. */
export const legendHtml = (locks) =>
  BADGES.filter((badge) => locks.some(badge.applies))
    .map((badge) => `<span>${badge.emoji} ${badge.label}</span>`)
    .join('');

// ---------- Belt as a coloured square ----------

const BELT_SQUARES = {
  white: '⬜', yellow: '🟨', orange: '🟧', green: '🟩', blue: '🟦', purple: '🟪', brown: '🟫', red: '🟥',
};

export function beltSquare(belt) {
  const degree = blackBeltDegree(belt);
  if (degree) return emojiHtml('⬛', beltText(belt), `<small>${degree}</small>`);
  if (BELT_SQUARES[belt]) return emojiHtml(BELT_SQUARES[belt], beltText(belt));
  return `<span title="${t('no_belt')}">–</span>`;
}
