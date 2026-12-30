/** The image part of the form. js/data/image-draft.js keeps track of the pictures, this module shows them. */

import { api, imageUrl } from '../core/api.js';
import { byId } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { deleteImages } from '../core/store.js';
import { ImageDraft } from '../data/image-draft.js';
import { openCropper } from './cropper.js';

const MAX_IMAGE_SIZE = 1600; // Longer side in pixels
const JPEG_QUALITY = 0.82;

/** @type {ImageDraft} The pictures of the form that is open right now */
let draft;

export const imagesHtml = () => `<div class="full-width">
    <div id="form-images"></div>
    <label class="button file-button"><span id="upload-label">${t('add_images')}</span>
      <input type="file" id="upload-files" accept="image/*" multiple></label>
    <span class="error" id="upload-error" role="alert"></span>
  </div>`;

/**
 * Shows the pictures of an item in the element created by imagesHtml().
 *
 * @param {() => void} onChange Called after every change and when an upload starts or ends
 * @returns {ImageDraft}
 */
export function openImageDraft(item, onChange) {
  const show = () => {
    render();
    onChange();
  };
  draft = new ImageDraft(item, { upload: api.uploadImage, remove: deleteImages }, show);
  render();
  return draft;
}

function render() {
  byId('upload-files').disabled = draft.isBusy; // One batch after the other
  byId('form-images').innerHTML = draft.values.images
    .map((_, index) => {
      const isPreview = index === 0;
      const label = t('image_n', { n: index + 1 }) + (isPreview ? `, ${t('preview_image')}` : '');
      const previewButton = `<button type="button" data-image-action="preview" data-index="${index}">${t('use_as_preview')}</button>`;
      return `<div class="form-image">
        <img src="${imageUrl(draft.previewAt(index))}" alt="${label}">
        ${isPreview ? `<span>${t('preview_image')}</span>` : previewButton}
        <button type="button" data-image-action="crop" data-index="${index}">${t('crop')}</button>
        <button type="button" class="danger" data-image-action="remove" data-index="${index}">${t('remove')}</button>
      </div>`;
    })
    .join('');
}

// ---------- Actions ----------

const IMAGE_ACTIONS = {
  preview: (index) => draft.usePreview(index),
  remove: (index) => draft.remove(index),
  crop: async (index) => {
    try {
      await draft.cropAt(index, openCropper);
    } catch {
      byId('upload-error').textContent = t('error_image_not_loaded');
    }
  },
};

async function upload(files) {
  const target = draft;
  const isOpen = () => target === draft;
  const failed = [];
  let reason = '';
  byId('upload-error').textContent = '';
  for (const [index, file] of files.entries()) {
    byId('upload-label').textContent = t('uploading', { x: index + 1, y: files.length });
    try {
      await target.add(() => shrink(file));
    } catch (error) {
      failed.push(file.name);
      if (error.status) reason = error.message || (error.status === 413 ? t('error_image_too_large') : '');
    }
    if (!isOpen()) return;
  }
  byId('upload-label').textContent = t('add_images');
  if (failed.length) {
    byId('upload-error').textContent =
      `${t('not_uploaded', { files: failed.join(', ') })} ${reason || t('use_image_types')}.`;
  }
  const photosTaken = byId('field-photosTaken'); // Tools do not have this field
  if (photosTaken && failed.length < files.length) photosTaken.checked = true;
}

/** Makes photos smaller in the browser. This saves space and works with every upload limit. */
async function shrink(file) {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const scale = Math.min(1, MAX_IMAGE_SIZE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/jpeg', JPEG_QUALITY));
  } finally {
    URL.revokeObjectURL(address);
  }
}

/** @param {HTMLElement} container The form. Its content may be replaced at any time. */
export function initFormImages(container) {
  container.addEventListener('click', ({ target }) => {
    IMAGE_ACTIONS[target.dataset.imageAction]?.(Number(target.dataset.index));
  });
  container.addEventListener('change', ({ target }) => {
    if (target.id !== 'upload-files') return;
    const files = [...target.files];
    target.value = ''; // Allows choosing the same file again
    upload(files);
  });
}
