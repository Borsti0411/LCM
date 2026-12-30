/**
 * Turns the content of a CSV or JSON file into locks and tools.
 *
 * Field names and list values are recognized in every installed language, so a file
 * saved in German can be imported while the page is shown in English.
 */

import { api } from '../core/api.js';
import { lower } from '../core/dom.js';
import { isIsoDate, parseMoney } from '../core/format.js';
import { t, valueText } from '../core/i18n.js';
import { parseCsv } from './csv.js';
import { emptyValue, LOCK_FIELDS, TOOL_FIELDS } from './fields.js';
import { normalizeUrl, resolveContradictions } from './form-values.js';
import { itemName, nextInventoryNumber, normalizeInventoryNumber, parseMastering } from './items.js';

/** @returns {Promise<{locks: object[], tools: object[]}>} Throws if the content cannot be understood. */
export async function readImportFile(file) {
  const text = decodeText(await file.arrayBuffer());
  const dictionary = buildDictionary((await api.languages()).languages);

  if (/^\s*[[{]/.test(text)) {
    let backup = JSON.parse(text);
    if (Array.isArray(backup)) backup = { schloesser: backup }; // The very first backups were plain lists
    if (isFromVersion1(backup)) backup = await api.convertLegacyBackup(backup);
    return {
      locks: backup.locks.map((lock) => cleanLock(lock, dictionary)),
      tools: (backup.tools ?? []).map((tool) => cleanTool(tool, dictionary)).filter((tool) => tool.name),
    };
  }
  return { locks: readLockTable(parseCsv(text), dictionary), tools: [] };
}

const isFromVersion1 = (backup) => Array.isArray(backup.schloesser);

/** Older versions of Excel save CSV files in the Windows character set. */
function decodeText(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

function readLockTable([header, ...rows], dictionary) {
  const names = header.map((label) => dictionary.fieldNames.get(simplify(label)));
  if (!names.some(Boolean)) throw new Error('No known column');
  return rows.map((cells) => {
    const lock = {};
    names.forEach((name, column) => {
      // The images column only contains a number
      if (name && name !== 'images') lock[name] = cells[column];
    });
    return cleanLock(lock, dictionary);
  });
}

// ---------- Selecting what is new ----------

/**
 * Leaves out locks and tools that already exist. Locks without an inventory number get one.
 *
 * @param {{locks: object[], tools: object[]}} imported
 * @param {{locks: object[], tools: object[]}} existing
 * @returns {{locks: object[], tools: object[], skippedCount: number}} skippedCount only counts locks
 */
export function selectNewItems(imported, existing) {
  const knownNumbers = new Set(existing.locks.map((lock) => lower(lock.inventoryNumber)));
  const locks = [];
  let skippedCount = 0;
  for (const lock of imported.locks.filter((candidate) => candidate.inventoryNumber)) {
    const number = lower(lock.inventoryNumber);
    if (knownNumbers.has(number)) {
      skippedCount++;
    } else {
      knownNumbers.add(number);
      locks.push(lock);
    }
  }
  for (const lock of imported.locks.filter((candidate) => !candidate.inventoryNumber)) {
    locks.push({ ...lock, inventoryNumber: nextInventoryNumber([...existing.locks, ...locks]) });
  }

  // Tools have no number. Name and purchase date tell them apart.
  const toolKey = (tool) => `${lower(itemName(tool))}|${tool.purchaseDate || ''}`;
  const knownTools = new Set(existing.tools.map(toolKey));
  const tools = imported.tools.filter((tool) => !knownTools.has(toolKey(tool)));
  return { locks, tools, skippedCount };
}

// ---------- Recognizing words ----------

/** 'Keys (count)' => 'keys' */
const simplify = (text) =>
  String(text ?? '')
    .toLowerCase()
    .replace(/\(.*\)/, '')
    .replace(/[^\p{L}\p{N}]/gu, '');

function buildDictionary(languages) {
  const fieldNames = new Map();
  const valueNames = new Map(); // 'pin_tumbler' => Set of its names in all languages
  const yesWords = new Set(['yes', 'y', 'ja', 'j', 'x', '1', 'true', 'wahr', '✓']);
  const noWords = new Set(['no', 'nein']);
  const inCollectionWords = new Set();

  for (const { texts } of languages) {
    for (const field of LOCK_FIELDS) {
      const label = simplify(texts[field.label]);
      if (label && !fieldNames.has(label)) fieldNames.set(label, field.name);
    }
    for (const [key, text] of Object.entries(texts)) {
      if (!key.startsWith('value_')) continue;
      const value = key.slice('value_'.length);
      if (!valueNames.has(value)) valueNames.set(value, new Set([simplify(value)]));
      valueNames.get(value).add(simplify(text));
    }
    yesWords.add(simplify(texts.value_yes));
    noWords.add(simplify(texts.value_no));
    inCollectionWords.add(simplify(texts.in_the_collection));
  }
  return { fieldNames, valueNames, yesWords, noWords, inCollectionWords };
}

// ---------- Checking values ----------

function cleanLock(raw, dictionary) {
  const lock = cleanItem(raw, LOCK_FIELDS, dictionary);
  lock.inventoryNumber = normalizeInventoryNumber(lock.inventoryNumber);
  lock.belt ||= 'none';
  return resolveContradictions(lock);
}

const cleanTool = (raw, dictionary) => ({ kind: 'tool', ...cleanItem(raw, TOOL_FIELDS, dictionary) });

/** Values that do not fit their field are kept as a note instead of getting lost. */
function cleanItem(raw, fields, dictionary) {
  const item = {};
  const leftovers = [];
  for (const field of fields) {
    const value = cleanValue(raw[field.name], field, dictionary);
    item[field.name] = value ?? emptyValue(field);
    if (value === undefined) leftovers.push(`${t(field.label)}: ${raw[field.name]}`);
  }
  if (leftovers.length) item.notes = [item.notes, ...leftovers].filter(Boolean).join('\n');
  // Only JSON backups contain the following fields
  if (typeof raw.thumbnail === 'string' && raw.crop?.image === item.images[0]) {
    item.thumbnail = raw.thumbnail;
    item.crop = raw.crop;
  }
  if (typeof raw.lpuAccepted === 'string') item.lpuAccepted = raw.lpuAccepted;
  if (typeof raw.createdAt === 'number') item.createdAt = raw.createdAt;
  return item;
}

/** Returns undefined if the value does not fit, and null for an empty number. */
function cleanValue(raw, field, dictionary) {
  const text = String(raw ?? '').trim();
  switch (field.type) {
    case 'checkbox':
      return dictionary.yesWords.has(simplify(text)) || text === '✓';
    case 'number': {
      const number = Number(text.replace(',', '.'));
      if (!text) return null;
      return number >= 0 ? Math.round(number) : undefined;
    }
    case 'money': {
      const amount = parseMoney(typeof raw === 'number' ? raw.toFixed(2) : raw);
      return Number.isNaN(amount) ? undefined : amount;
    }
    case 'date':
      return cleanDate(text);
    case 'mastering':
      if (dictionary.yesWords.has(simplify(text))) return 'yes';
      if (dictionary.noWords.has(simplify(text))) return '';
      return parseMastering(text) ?? undefined;
    case 'select': {
      const word = simplify(text);
      if (!word || (field.name === 'ownership' && dictionary.inCollectionWords.has(word))) return '';
      return field.options.find((option) => dictionary.valueNames.get(option)?.has(word) || valueText(option) === text);
    }
    case 'images':
      return Array.isArray(raw) ? raw.filter((name) => typeof name === 'string') : [];
    case 'url':
      return normalizeUrl(text);
    default:
      return text;
  }
}

/** Accepts 2026-12-31 and 31.12.2026 */
function cleanDate(text) {
  const german = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
  const date = german ? `${german[3]}-${german[2].padStart(2, '0')}-${german[1].padStart(2, '0')}` : text;
  return !date || isIsoDate(date) ? date : undefined;
}
