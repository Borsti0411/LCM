/** All calls to api.php. */

/** A failed request. "message" is a text for the user if the server sent one. */
class ApiError extends Error {
  constructor(status, message = '') {
    super(message);
    this.status = status; // 0 if the server could not be reached
  }
}

const address = (action, id) => `api.php?action=${action}${id ? `&id=${encodeURIComponent(id)}` : ''}`;

async function request(action, { id, body } = {}) {
  const options =
    body === undefined
      ? { cache: 'no-store' }
      : {
          method: 'POST',
          body,
          headers: { 'X-Lock-Collection': '1', 'Content-Type': 'application/octet-stream' },
        };
  let response;
  try {
    response = await fetch(address(action, id), options);
  } catch {
    throw new ApiError(0);
  }
  if (!response.ok) {
    const answer = await response.json().catch(() => ({}));
    throw new ApiError(response.status, answer.error);
  }
  return response.json();
}

const post = (action, value, id) => request(action, { id, body: JSON.stringify(value) });

export const imageUrl = (name) => address('image', name);

export const api = {
  revision: () => request('revision'),
  items: () => request('items'),
  status: () => request('status'),
  languages: () => request('languages'),
  lpuList: () => request('lpu-list'),
  lpuChangelog: () => request('lpu-changelog'),

  saveItem: (id, fields) => post('save-item', fields, id),
  updateItem: (id, fields) => post('update-item', fields, id),
  deleteItem: (id) => request('delete-item', { id, body: '' }),
  uploadImage: async (blob) => (await request('upload-image', { body: blob })).name,
  deleteImage: (name) => request('delete-image', { id: name, body: '' }),
  /** Translates a JSON backup of version 1, which used German names, without storing it. */
  convertLegacyBackup: (backup) => post('convert-legacy-backup', backup),
  saveSettings: (settings) => post('save-settings', settings),

  /** Without a list the server downloads it itself. */
  syncLpu: (list = '') => request('sync-lpu', { body: list }),
};
