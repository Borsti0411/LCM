/**
 * Describes which data a lock and a tool consist of.
 *
 * The form, the detail view, the CSV file and the import are all built from these
 * lists. A new field therefore needs a line here and its label in the language
 * files. If it describes one single piece, add it to INDIVIDUAL_FIELDS in
 * js/dialogs/form.js as well, so that it is not copied when duplicating.
 *
 * Every selection list stores the values shown here. What the user sees is the
 * text "value_<value>" of the language files.
 */

import { t } from '../core/i18n.js';

export const MECHANISMS = [
  'dimple', 'disc_detainer', 'pin_slider', 'pin_tumbler', 'slider', 'tubular', 'wafer', 'combination', 'warded',
];

export const HOUSINGS = [
  'bike_lock', 'cupboard', 'euro_double', 'euro_double_cut', 'euro_double_knob', 'euro_double_module',
  'euro_double_side', 'euro_half', 'handle', 'mortise_cylinder', 'oval_cylinder', 'oval_cylinder_half', 'padlock',
  'rim_cylinder', 'round_cylinder', 'single_cylinder', 'swiss_round_cylinder_double',
];

export const LOCK_CONDITIONS = ['original', 'new_inspected', 'new', 'refurbished', 'used', 'bricked'];

/** From lowest to highest. The order is used for sorting. */
export const BELTS = [
  'none', 'white', 'yellow', 'orange', 'green', 'blue', 'purple', 'brown', 'red',
  'black_1', 'black_2', 'black_3', 'black_4', 'black_5',
];

/** An empty value means that the item is still in the collection. */
export const REMOVAL_REASONS = ['sold', 'given_away'];

export const TOOL_TYPES = [
  'pick', 'pick_set', 'tension_tool', 'dimple_pick', 'disc_detainer_pick', 'tubular_pick', 'lever_pick', 'pick_gun',
  'bump_key', 'pinning_and_gutting', 'vice_and_holder', 'other',
];

const TOOL_CONDITIONS = ['tool_new', 'tool_used', 'tool_broken'];

/**
 * Field types:
 *   text, longtext, url, date   plain text, dates as YYYY-MM-DD
 *   suggest                     text with suggestions, only for brand and model, see js/dialogs/suggestions.js
 *   number, money               number or null
 *   select                      one of "options"
 *   checkbox                    true or false
 *   mastering                   ratio such as "4:1", "yes" if the ratio is unknown, or empty
 *   images                      names of uploaded files, the first one is the preview
 *
 * @typedef {{name: string, label: string, type: string, options?: string[], placeholder?: string,
 *            hint?: string, emptyOption?: string}} Field
 * @typedef {{title: string, fields: Field[], isProgress?: boolean,
 *            detailTitle?: string}} Section
 */

/** @type {Section[]} */
export const LOCK_SECTIONS = [
  {
    title: t('lock'),
    fields: [
      {
        name: 'inventoryNumber',
        label: 'inventory_number',
        type: 'text',
        placeholder: t('example_inventory_number'),
        hint: t('inventory_number_hint'),
      },
      { name: 'brand', label: 'brand', type: 'suggest' },
      { name: 'model', label: 'model', type: 'suggest' },
      { name: 'description', label: 'description', type: 'longtext' },
    ],
  },
  {
    title: t('details'),
    fields: [
      { name: 'mechanism', label: 'mechanism', type: 'select', options: MECHANISMS },
      { name: 'housing', label: 'housing', type: 'select', options: HOUSINGS },
      { name: 'elements', label: 'elements', type: 'text', placeholder: t('example_elements') },
      { name: 'mastering', label: 'mastering_ratio', type: 'mastering', placeholder: t('example_mastering') },
      { name: 'guttable', label: 'guttable', type: 'checkbox' },
    ],
  },
  {
    title: t('condition_and_accessories'),
    fields: [
      { name: 'condition', label: 'condition', type: 'select', options: LOCK_CONDITIONS },
      { name: 'keyCount', label: 'keys_count', type: 'number' },
      { name: 'keyCard', label: 'key_card', type: 'checkbox' },
    ],
  },
  {
    title: t('purchase_and_sale'),
    fields: [...purchaseFields('purchase_price'), { name: 'forSale', label: 'for_sale', type: 'checkbox' }],
  },
  {
    title: t('belt'),
    fields: [
      { name: 'belt', label: 'belt', type: 'select', options: BELTS },
      { name: 'danPoints', label: 'dan_points', type: 'number' },
      { name: 'lpuUrl', label: 'lpu_link', type: 'url' },
    ],
  },
  {
    title: t('progress'),
    isProgress: true, // Can be ticked off directly in the detail view
    fields: [
      { name: 'inspected', label: 'inspected', type: 'checkbox' },
      { name: 'picked', label: 'picked', type: 'checkbox' },
      { name: 'lockLabelled', label: 'lock_labelled', type: 'checkbox' },
      { name: 'keysLabelled', label: 'keys_labelled', type: 'checkbox' },
      { name: 'photosTaken', label: 'photos_taken', type: 'checkbox' },
      { name: 'videoRecorded', label: 'video_recorded', type: 'checkbox' },
    ],
  },
  {
    title: t('images_and_video'),
    detailTitle: t('video'), // The detail view shows the images at the top
    fields: [
      { name: 'images', label: 'images', type: 'images' },
      { name: 'videoUrl', label: 'video_link', type: 'url' },
    ],
  },
  {
    title: t('section_notes'),
    fields: [
      { name: 'todo', label: 'todo', type: 'longtext' },
      { name: 'notes', label: 'notes', type: 'longtext' },
    ],
  },
];

/** @type {Section[]} */
export const TOOL_SECTIONS = [
  {
    title: t('tool'),
    fields: [
      { name: 'name', label: 'name', type: 'text', placeholder: t('example_tool_name') },
      { name: 'brand', label: 'brand', type: 'text' },
      { name: 'type', label: 'type', type: 'select', options: TOOL_TYPES },
      { name: 'quantity', label: 'quantity', type: 'number' },
      { name: 'condition', label: 'condition', type: 'select', options: TOOL_CONDITIONS },
      { name: 'url', label: 'link', type: 'url' },
    ],
  },
  { title: t('purchase_and_sale'), fields: purchaseFields('total_purchase_price') },
  { title: t('images'), fields: [{ name: 'images', label: 'images', type: 'images' }] },
  { title: t('section_notes'), fields: [{ name: 'notes', label: 'notes', type: 'longtext' }] },
];

function purchaseFields(purchasePriceLabel) {
  return [
    { name: 'purchasePrice', label: purchasePriceLabel, type: 'money' },
    { name: 'purchaseDate', label: 'purchased_on', type: 'date' },
    {
      name: 'ownership',
      label: 'ownership',
      type: 'select',
      options: REMOVAL_REASONS,
      emptyOption: t('in_the_collection'),
    },
    { name: 'removedDate', label: 'left_collection_on', type: 'date' },
    { name: 'salePrice', label: 'sale_price', type: 'money', hint: t('sale_price_hint') },
  ];
}

export const LOCK_FIELDS = LOCK_SECTIONS.flatMap((section) => section.fields);
export const TOOL_FIELDS = TOOL_SECTIONS.flatMap((section) => section.fields);

/** What a field contains if nothing was entered. */
export function emptyValue(field) {
  switch (field?.type) {
    case 'number':
    case 'money':
      return null;
    case 'checkbox':
      return false;
    case 'images':
      return [];
    default:
      return '';
  }
}
