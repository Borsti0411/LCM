/** The Lock Pickers United list: loading, synchronizing and comparing it with the own collection. */

import { api } from '../core/api.js';
import { config } from '../core/config.js';
import { joinParts, lower } from '../core/dom.js';
import { t, valueText } from '../core/i18n.js';
import { beltOf, byInventoryNumber, countsForBelts } from './items.js';

/**
 * @typedef {{brand: string, model: string, version: string, belt: string, danPoints: number,
 *            mechanism: string, id: string, otherNames: string[]}} LpuLock
 *   otherNames  further locks of the same LPU entry, for example "ABUS E50" for "Citadel N"
 */

export const lpu = {
  /** @type {LpuLock[]} An LPU entry that covers several models appears once per model. */
  locks: [],
  /** Day of the last update, YYYY-MM-DD */
  date: '',
  /** One entry per sync, newest first, see server/lpu_sync.php. null until loaded. */
  changelog: null,
};

const locksById = new Map();
const idsByName = new Map();

const nameKey = (brand, model) => `${lower(brand)}|${lower(model)}`;

// ---------- Loading and synchronizing ----------

/** Loads list and changelog. If one of them fails, the other is still loaded before this rejects. */
export async function loadLpu() {
  const results = await Promise.allSettled([loadList(), loadChangelog()]);
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
}

async function loadChangelog() {
  lpu.changelog = await api.lpuChangelog();
}

async function loadList() {
  const list = await api.lpuList();
  lpu.date = list.date;
  lpu.locks = list.locks.map(([brand, model, version, belt, danPoints, mechanism, id]) => ({
    brand, model, version, belt, danPoints, mechanism, id, otherNames: [],
  }));
  const namesById = new Map();
  for (const { id, brand, model } of lpu.locks) {
    namesById.set(id, [...(namesById.get(id) ?? []), joinParts([brand, model], ' ')]);
  }
  for (const lock of lpu.locks) {
    const ownName = joinParts([lock.brand, lock.model], ' ');
    lock.otherNames = namesById.get(lock.id).filter((name) => name !== ownName);
  }

  locksById.clear();
  idsByName.clear();
  for (const lock of lpu.locks) {
    if (!locksById.has(lock.id)) locksById.set(lock.id, lock); // The first name is the main one
    const key = nameKey(lock.brand, lock.model);
    if (!idsByName.has(key)) idsByName.set(key, new Set());
    idsByName.get(key).add(lock.id);
  }
}

/**
 * Lets the server fetch the current list and loads the result.
 *
 * @returns {Promise<{added: number, changed: number, removed: number}>}
 */
export async function syncLpu() {
  const counts = await updateOnServer();
  try {
    await loadLpu();
  } catch {
    throw new Error(t('error_synced_not_loaded'));
  }
  return counts;
}

async function updateOnServer() {
  try {
    return await api.syncLpu();
  } catch (error) {
    if (error.status !== 502) throw nothingChanged(error);
  }
  // The server could not reach GitHub (firewall, missing certificates). The browser may be able to.
  try {
    return await api.syncLpu(await downloadInBrowser());
  } catch (error) {
    throw nothingChanged(error);
  }
}

async function downloadInBrowser() {
  try {
    const response = await fetch(config.lpuSource, { cache: 'no-store' });
    if (response.ok) return await response.text();
  } catch {
    // Same message as for an error status
  }
  throw new Error(t('server_lpu_unreachable'));
}

const nothingChanged = (error) => new Error(`${error.message || t('server_offline')}. ${t('nothing_changed')}`);

// ---------- Finding and comparing ----------

export const lpuEntryCount = () => locksById.size;

export const lpuUrl = (id) => `https://lpubelts.com/locks/${id}.html`;

/** Finds the id in links such as /locks/683e4f33.html or /#/locks?tab=Blue&id=683e4f33 */
function idFromUrl(url) {
  const match = /lpubelts\.com\/(?:#\/)?locks(?:\/|\?(?:.*&)?id=)([0-9a-f]{8})/i.exec(url || '');
  return match?.[1].toLowerCase();
}

export const isLpuUrl = (url) => Boolean(idFromUrl(url));

/**
 * The LPU entry of a lock. The LPU link decides. Without a link brand and model
 * must match exactly one entry, because some models are listed in several versions.
 */
export function findLpuEntry(lock) {
  const id = idFromUrl(lock.lpuUrl);
  if (id) return locksById.get(id) ?? null;
  const ids = lock.model ? idsByName.get(nameKey(lock.brand, lock.model)) : null;
  return ids?.size === 1 ? locksById.get([...ids][0]) : null;
}

/**
 * Some LPU entries only name a brand. Whether such an entry is meant for this lock is
 * for the user to decide, so it is only proposed and does not count as a match by itself.
 */
function findWholeBrandEntry(lock) {
  if (isLpuUrl(lock.lpuUrl) || !lock.brand) return null;
  const ids = idsByName.get(nameKey(lock.brand, ''));
  return ids?.size === 1 ? locksById.get([...ids][0]) : null;
}

/** 'match', 'different', or 'unknown' if the lock is not in the LPU list */
export function lpuState(lock) {
  const entry = findLpuEntry(lock);
  if (!entry) return 'unknown';
  return hasSameBelt(lock, entry) && hasSameDanPoints(lock, entry) ? 'match' : 'different';
}

const hasSameBelt = (lock, entry) => beltOf(lock) === entry.belt;
const hasSameDanPoints = (lock, entry) => (lock.danPoints || 0) === entry.danPoints;

/**
 * What would change if the lock took over the LPU values. Returns null if there is
 * nothing to do or the user has decided to keep the own values.
 */
export function proposeLpuChange(lock) {
  const wholeBrand = findLpuEntry(lock) ? null : findWholeBrandEntry(lock);
  const entry = findLpuEntry(lock) ?? wholeBrand;
  if (!entry) return null;

  // Remembers which LPU state was declined. If the LPU changes it, the proposal comes back.
  const acceptedKey = `${entry.id}|${entry.belt}|${entry.danPoints}`;
  if (lock.lpuAccepted === acceptedKey) return null;

  const changes = [];
  if (!hasSameBelt(lock, entry)) {
    const before = valueText(beltOf(lock));
    const after = valueText(entry.belt);
    changes.push(t('belt_becomes', { old: before, new: after, old_lower: before.toLowerCase(), new_lower: after.toLowerCase() }));
  }
  if (!hasSameDanPoints(lock, entry)) {
    changes.push(t('dan_points_become', { old: lock.danPoints || 0, new: entry.danPoints }));
  }
  if (wholeBrand) {
    const name = joinParts([wholeBrand.brand, wholeBrand.version]);
    changes.unshift(t('lpu_entry_will_be_assigned', { name }));
  } else if (!isLpuUrl(lock.lpuUrl)) {
    changes.push(t('lpu_link_will_be_added'));
  }
  if (!changes.length) return null;

  return {
    text: changes.join(', '),
    belt: entry.belt,
    acceptedKey,
    fields: { belt: entry.belt, danPoints: entry.danPoints, lpuUrl: lpuUrl(entry.id) },
  };
}

/** Locks for which the LPU list proposes a change. Sometimes only the link to the LPU page is missing. */
export const lpuProposals = (locks) =>
  locks
    .filter(countsForBelts)
    .sort(byInventoryNumber)
    .map((lock) => ({ lock, change: proposeLpuChange(lock) }))
    .filter(({ change }) => change);
