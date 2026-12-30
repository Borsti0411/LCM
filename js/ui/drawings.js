/** SVG drawings: housings and tools without a photo, and the belt under each tile. */

import { esc } from '../core/dom.js';
import { BELTS } from '../data/fields.js';
import { beltText } from '../data/items.js';

// ---------- Belts ----------

const BELT_COLORS = {
  none: '#9aa3a8',
  white: '#ffffff',
  yellow: '#ffd91a',
  orange: '#f5821f',
  green: '#2e9b4f',
  blue: '#2467c4',
  purple: '#7a3fa8',
  brown: '#7b4a26',
  red: '#cf2127',
};
const BLACK_BELT_COLOR = '#1c1c1c'; // The same for all five degrees
const DEGREE_STRIPE_COLOR = '#e8b73a';

export const beltColor = (belt) => BELT_COLORS[belt] ?? (BELTS.includes(belt) ? BLACK_BELT_COLOR : BELT_COLORS.none);

/** 3 for 'black_3', otherwise 0 */
export const blackBeltDegree = (belt) => Number(/^black_(\d)$/.exec(belt ?? '')?.[1] ?? 0);

/** Small colour sample in front of a belt name */
export const beltDot = (belt) => `<span class="belt-dot" style="--belt:${beltColor(belt)}"></span>`;

/** A band in the belt colour with a knot. Black belts have one stripe per degree. */
export function beltBand(belt) {
  const label = esc(beltText(belt));
  const attributes = `role="img" aria-label="${label}" title="${label}" style="--belt:${beltColor(belt)}"`;
  if (!belt || belt === 'none') return `<span class="belt-band no-belt" ${attributes}></span>`;

  let stripes = '';
  for (let i = 0; i < blackBeltDegree(belt); i++) {
    stripes += `<path d="M${33.6 - i * 0.9} ${32.5 - i * 3}l5.6-2" stroke="${DEGREE_STRIPE_COLOR}" stroke-width="1.6"/>`;
  }
  return `<span class="belt-band" ${attributes}>
    <svg viewBox="0 0 44 40">
      <path d="M17 14 5 33l7 4 11-19zM25 14l8 23 7-3-9-20z"/>
      <path d="M13 5q9-4 18 0v14q-9 4-18 0z"/>
      <path d="M14 16 30 7" fill="none"/>
      ${stripes}
    </svg>
  </span>`;
}

// ---------- Locks and tools, drawn on a 120 × 96 grid ----------

const BRASS = '#d9a62e';
const BRASS_DARK = '#a97a16';
const BRASS_LIGHT = '#f3cf6d';
const STEEL = '#9aa5ab';
const STEEL_DARK = '#6c777d';
const KEYWAY = '#2a2410';

const drawing = (shapes) => `<svg viewBox="0 0 120 96" aria-hidden="true">${shapes}</svg>`;

const keyway = (x, y) => `
    <circle cx="${x}" cy="${y}" r="5" fill="${KEYWAY}"/>
    <path d="M${x - 2} ${y}h4v13h-4z" fill="${KEYWAY}"/>`;

/** Side view of one half of a euro cylinder */
const cylinderHalf = (x, width) => `
    <path d="M${x} 30h${width}v26h${-width}z" fill="${BRASS}"/>
    <path d="M${x} 30h${width}v6h${-width}z" fill="${BRASS_LIGHT}"/>
    <path d="M${x} 56h${width}v24h${-width}z" fill="${BRASS_DARK}"/>`;

const cam = (x) => `
    <path d="M${x} 26h10v34h-10z" fill="${STEEL}"/>
    <path d="M${x + 2} 14h6v14h-6z" fill="${STEEL_DARK}"/>`;

const doubleCylinder = () => cylinderHalf(8, 46) + cam(55) + cylinderHalf(66, 46);

/** Front view of a round or oval cylinder */
const roundFace = (radiusX, radiusY) => `
    <ellipse cx="60" cy="48" rx="${radiusX}" ry="${radiusY}" fill="${BRASS_DARK}"/>
    <ellipse cx="58" cy="46" rx="${radiusX - 3}" ry="${radiusY - 3}" fill="${BRASS}"/>
    <circle cx="58" cy="46" r="15" fill="${BRASS_LIGHT}"/>
    ${keyway(58, 42)}`;

/** Cuts in the housing that show the inside */
const cutaways = () =>
  [14, 22, 30, 38, 72, 80, 88, 96]
    .map((x, i) => `<path d="M${x} 42h4v${24 + (i % 3) * 4}h-4z" fill="#fff" stroke="${KEYWAY}"/>`)
    .join('');

const HOUSING_SHAPES = {
  padlock: () => `
    <path d="M38 44V28a22 22 0 0 1 44 0v16" fill="none" stroke="${STEEL}" stroke-width="9"/>
    <rect x="26" y="42" width="68" height="46" rx="5" fill="${BRASS}"/>
    <path d="M26 47a5 5 0 0 1 5-5h58a5 5 0 0 1 5 5v3H26z" fill="${BRASS_LIGHT}"/>
    <path d="M26 78h68v5a5 5 0 0 1-5 5H31a5 5 0 0 1-5-5z" fill="${BRASS_DARK}"/>
    ${keyway(60,60)}`,
  bike_lock: () => `
    <path d="M34 68V34a26 26 0 0 1 52 0v34" fill="none" stroke="${STEEL_DARK}" stroke-width="10"/>
    <rect x="14" y="62" width="92" height="20" rx="8" fill="#3a4247"/>
    <rect x="14" y="62" width="92" height="7" rx="3.5" fill="${STEEL}"/>
    <circle cx="60" cy="74" r="5" fill="${BRASS_LIGHT}"/>`,
  cupboard: () => `
    <path d="M44 34h42v24H44z" fill="${STEEL}"/>
    <path d="M50 34v24m8-24v24m8-24v24m8-24v24" stroke="${STEEL_DARK}" stroke-width="2"/>
    <path d="M34 26h10v40H34z" fill="${BRASS_LIGHT}"/>
    <path d="M86 38h6v44h-6z" fill="${STEEL_DARK}"/>`,
  euro_double: () => doubleCylinder(),
  euro_double_cut: () => doubleCylinder() + cutaways(),
  euro_double_knob: () => cylinderHalf(8,46) + cam(55) + cylinderHalf(66,24) + `
    <path d="M90 36h8v14h-8z" fill="${STEEL_DARK}"/>
    <rect x="96" y="26" width="18" height="34" rx="4" fill="${STEEL}"/>`,
  euro_double_module: () => doubleCylinder() + `<path d="M20 30v50m12-50v50m12-50v50m34-50v50m12-50v50m12-50v50" stroke="${KEYWAY}" stroke-width="1.5"/>`,
  euro_double_side: () => doubleCylinder() + `<path d="M8 40h34v5H8z" fill="${KEYWAY}"/>`,
  euro_half: () => cylinderHalf(26,58) + cam(85),
  handle: () => `
    <rect x="22" y="12" width="26" height="70" rx="6" fill="${STEEL}"/>
    <rect x="28" y="20" width="76" height="13" rx="6" fill="${STEEL_DARK}"/>
    <rect x="28" y="20" width="76" height="5" rx="2.5" fill="#cbd2d6"/>
    ${keyway(35,56)}`,
  mortise_cylinder: () => `
    <path d="M40 30h58v36H40z" fill="${BRASS}"/>
    <path d="M46 30v36m7-36v36m7-36v36m7-36v36m7-36v36m7-36v36m7-36v36" stroke="${BRASS_DARK}" stroke-width="2.5"/>
    <path d="M28 24h12v48H28z" fill="${BRASS_LIGHT}"/>`,
  oval_cylinder: () => roundFace(24,40),
  oval_cylinder_half: () => roundFace(24,34),
  rim_cylinder: () => `<path d="M58 44h50v8H58z" fill="${STEEL}"/>` + roundFace(34,34),
  round_cylinder: () => roundFace(36,36),
  single_cylinder: () => `
    <rect x="20" y="28" width="80" height="38" rx="4" fill="${BRASS}"/>
    <path d="M20 32a4 4 0 0 1 4-4h72a4 4 0 0 1 4 4v4H20z" fill="${BRASS_LIGHT}"/>
    ${keyway(60,44)}`,
  swiss_round_cylinder_double: () => `
    <rect x="8" y="26" width="46" height="38" rx="3" fill="${BRASS}"/>
    <rect x="66" y="26" width="46" height="38" rx="3" fill="${BRASS}"/>
    <path d="M8 32h46v5H8zm58 0h46v5H66z" fill="${BRASS_LIGHT}"/>
    <path d="M12 64h38v14H12zm58 0h38v14H70z" fill="${BRASS_DARK}"/>` + cam(55)
};

export const drawHousing = (housing) => drawing((HOUSING_SHAPES[housing] ?? HOUSING_SHAPES.padlock)());

export const drawTool = () =>
  drawing(`
    <g transform="rotate(-18 60 48)">
      <rect x="8" y="34" width="50" height="13" rx="6" fill="#3a4247"/>
      <rect x="8" y="34" width="50" height="5" rx="2.5" fill="#6c777d"/>
      <path d="M58 38h42q8 0 9 -7l3 1q-1 11 -12 11H58z" fill="#9aa5ab"/>
      <path d="M14 62h80v5H14z" fill="#9aa5ab"/>
      <path d="M89 62h5v17h-5zM14 62h5v-7h-5z" fill="#6c777d"/>
      </g>`);
