/**
 * The locks and tools as the page currently knows them.
 *
 * The server counts a revision number up with every change. The page asks for it
 * every few seconds, so changes made on another device appear by themselves.
 */

import { api } from './api.js';
import { randomId } from './dom.js';
import { t } from './i18n.js';
import { isTool } from '../data/items.js';

const POLL_INTERVAL = 5000;
const RETRY_DELAY = 3000;

export const store = { locks: [], tools: [], isLoaded: false };

let revision = -1;
let runningLoad = null;
const listeners = [];

/** Calls the listener after every change of the store. */
export const onStoreChange = (listener) => listeners.push(listener);

export const findItem = (id) => [...store.locks, ...store.tools].find((item) => item.id === id);

function load() {
  runningLoad ??= (async () => {
    try {
      const answer = await api.items();
      revision = answer.revision;
      store.locks = answer.items.filter((item) => !isTool(item));
      store.tools = answer.items.filter(isTool);
      store.isLoaded = true;
      listeners.forEach((listener) => listener());
    } finally {
      runningLoad = null;
    }
  })();
  return runningLoad;
}

/** Loads the latest state. If the server cannot be reached, the known state stays. */
export async function reload() {
  // A load that is already running may have started before the latest change
  if (runningLoad) await runningLoad.catch(() => {});
  await load().catch(() => {}); // The next poll tries again
}

async function poll() {
  if (document.hidden) return;
  try {
    if (!store.isLoaded || (await api.revision()).revision !== revision) await load();
  } catch {
    // The server is not reachable right now. The next poll tries again.
  }
}

export function startStore() {
  setInterval(poll, POLL_INTERVAL);
  document.addEventListener('visibilitychange', poll);
  return load();
}

// ---------- Changes ----------

/** Changes to the same item must arrive in the order in which they were made. */
const queues = new Map();

function enqueue(id, change) {
  const previous = queues.get(id) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(change);
  queues.set(id, next);
  return next;
}

/** Runs one change and shows the result. */
const change = (id, request) => enqueue(id, request).then(reload);

const sendNew = (id, item) => {
  const { id: _, ...fields } = item;
  const now = Date.now();
  return api.saveItem(id, { ...fields, createdAt: item.createdAt || now, updatedAt: now });
};
const sendUpdate = (id, fields) => api.updateItem(id, { ...fields, updatedAt: Date.now() });

export const createItem = (id, item) => change(id, () => sendNew(id, item));
export const updateItem = (id, fields) => change(id, () => sendUpdate(id, fields));

export const createItems = (items, onSaved) =>
  changeMany(items.map((item) => ({ id: randomId(), fields: item, send: sendNew })), onSaved);

/** @param {{id: string, fields: object}[]} updates */
export const updateItems = (updates, onSaved) =>
  changeMany(updates.map((update) => ({ ...update, send: sendUpdate })), onSaved);

/**
 * Runs many changes and loads the collection only once at the end. Stops at the first error.
 *
 * @param {(count: number) => void} onSaved Called after every change with the number of finished ones
 */
async function changeMany(changes, onSaved) {
  let count = 0;
  try {
    for (const { id, fields, send } of changes) {
      await enqueue(id, () => withRetry(() => send(id, fields)));
      onSaved(++count);
    }
  } finally {
    await reload();
  }
}

/** A short interruption should not abort a long import. */
async function withRetry(request) {
  try {
    return await request();
  } catch (error) {
    if (error.status !== 0) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
    return request();
  }
}

export const deleteItem = (id) => change(id, () => api.deleteItem(id));

/** Removes image files that are no longer used. A failure only leaves a file behind. */
export const deleteImages = (names) => names.forEach((name) => name && api.deleteImage(name).catch(() => {}));

/** What to tell the user after a failed change. */
export function changeErrorText(error) {
  if (error?.status === 507) return t('error_storage_full');
  if (error?.message) return `${error.message}.`;
  return t('error_not_saved');
}
