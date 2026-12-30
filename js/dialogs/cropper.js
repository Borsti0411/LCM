/** Crops an image to the shape of a tile. The original image is kept. */

import { api, imageUrl } from '../core/api.js';
import { byId } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { centered, fitted, moved, rotatedSize, scaleLimits, TILE, turned, zoomed } from '../data/crop-geometry.js';

const JPEG_QUALITY = 0.86;
const ARROW_KEY_STEP = 20;

/** @type {import('../data/crop-geometry.js').Crop} */
let crop;
/** @type {HTMLImageElement} */
let image;
let finish = () => {};

const canvas = byId('crop-canvas');
const context = canvas.getContext('2d');

/**
 * @param {string} name File name of the original image
 * @param {import('../data/crop-geometry.js').Crop|null} previous
 * @param {() => boolean} isStillWanted Asked after loading the image, which can take a while
 * @returns {Promise<{thumbnail: string, crop: object}|null>} null if the user cancels
 */
export async function openCropper(name, previous, isStillWanted) {
  const loading = new Image();
  loading.src = imageUrl(name);
  await loading.decode();
  if (!isStillWanted()) return null;

  image = loading;
  crop =
    previous?.image === name
      ? fitted(previous, imageSize())
      : centered({ image: name, rotation: 0 }, imageSize(), 'fill');
  byId('crop-error').textContent = '';
  byId('crop-dialog').showModal();
  draw();
  canvas.focus();
  return new Promise((resolve) => {
    finish = resolve;
  });
}

const imageSize = () => ({ width: image.naturalWidth, height: image.naturalHeight });

/** Shows the crop that a function of js/data/crop-geometry.js has calculated. */
function change(calculate, ...values) {
  crop = calculate(crop, imageSize(), ...values);
  draw();
}

// ---------- Drawing ----------

function draw() {
  const { width, height } = rotatedSize(crop, imageSize());
  const { whole, max } = scaleLimits(crop, imageSize());
  context.imageSmoothingQuality = 'high';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, TILE.width, TILE.height);
  const hasEmptyEdges = width * crop.scale < TILE.width - 1 || height * crop.scale < TILE.height - 1;
  if (hasEmptyEdges) drawBlurredBackground();
  drawImage(context, TILE.width, TILE.height, crop);

  byId('crop-zoom').value = (100 * Math.log(crop.scale / whole)) / Math.log(max / whole);
}

function drawImage(target, targetWidth, targetHeight, { scale, x, y }) {
  const { width, height } = rotatedSize(crop, imageSize());
  target.save();
  target.translate(targetWidth / 2, targetHeight / 2);
  target.scale(scale, scale);
  target.translate((0.5 - x) * width, (0.5 - y) * height);
  target.rotate((crop.rotation * Math.PI) / 2);
  target.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  target.restore();
}

/** Fills empty edges with the image itself: a tiny copy becomes blurred when it is enlarged. */
function drawBlurredBackground() {
  const tiny = document.createElement('canvas');
  tiny.width = 16;
  tiny.height = 12;
  const tinyContext = tiny.getContext('2d');
  tinyContext.fillStyle = '#fff';
  tinyContext.fillRect(0, 0, tiny.width, tiny.height);
  const { width, height } = rotatedSize(crop, imageSize());
  const scale = Math.max(tiny.width / width, tiny.height / height);
  drawImage(tinyContext, tiny.width, tiny.height, { scale, x: 0.5, y: 0.5 });
  // The outermost pixels may be mixed with white
  context.drawImage(tiny, 1, 1, tiny.width - 2, tiny.height - 2, 0, 0, TILE.width, TILE.height);
}

// ---------- Saving ----------

async function apply() {
  const buttons = [byId('crop-apply'), byId('crop-cancel')];
  buttons.forEach((button) => (button.disabled = true));
  byId('crop-error').textContent = '';
  try {
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('No image'))), 'image/jpeg', JPEG_QUALITY));
    const thumbnail = await api.uploadImage(blob);
    finish({ thumbnail, crop });
    byId('crop-dialog').close();
  } catch {
    byId('crop-error').textContent = t('error_crop_not_saved');
  }
  buttons.forEach((button) => (button.disabled = false));
}

// ---------- Mouse, touch and keyboard ----------

/** Fingers or mouse pointers that touch the canvas, by their id */
const pointers = new Map();

function positionOf(event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - box.left) * TILE.width) / box.width,
    y: ((event.clientY - box.top) * TILE.height) / box.height,
  };
}

function handlePointerMove(event) {
  const before = pointers.get(event.pointerId);
  if (!before) return;
  const now = positionOf(event);
  const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
  if (other) {
    // Two fingers: their distance changes the size, their middle moves the image
    const distance = (point) => Math.hypot(point.x - other.x, point.y - other.y) || 1;
    change(zoomed, distance(now) / distance(before), (now.x + other.x) / 2, (now.y + other.y) / 2);
    change(moved, (now.x - before.x) / 2, (now.y - before.y) / 2);
  } else {
    change(moved, now.x - before.x, now.y - before.y);
  }
  pointers.set(event.pointerId, now);
}

const KEYS = {
  ArrowLeft: () => change(moved, ARROW_KEY_STEP, 0),
  ArrowRight: () => change(moved, -ARROW_KEY_STEP, 0),
  ArrowUp: () => change(moved, 0, ARROW_KEY_STEP),
  ArrowDown: () => change(moved, 0, -ARROW_KEY_STEP),
  '+': () => change(zoomed, 1.1),
  '-': () => change(zoomed, 1 / 1.1),
};

export function initCropper() {
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, positionOf(event));
  });
  canvas.addEventListener('pointermove', handlePointerMove);
  const release = (event) => pointers.delete(event.pointerId);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const { x, y } = positionOf(event);
      change(zoomed, Math.exp(-event.deltaY * 0.0015), x, y);
    },
    { passive: false },
  );
  canvas.addEventListener('keydown', (event) => {
    if (!KEYS[event.key]) return;
    event.preventDefault();
    KEYS[event.key]();
  });

  byId('crop-zoom').addEventListener('input', ({ target }) => {
    // Logarithmic, so that every step of the slider enlarges by the same factor
    const { whole, max } = scaleLimits(crop, imageSize());
    change(zoomed, (whole * (max / whole) ** (target.value / 100)) / crop.scale);
  });
  byId('crop-fit').addEventListener('click', () => change(centered, 'whole'));
  byId('crop-fill').addEventListener('click', () => change(centered, 'fill'));
  byId('crop-rotate').addEventListener('click', () => change(turned));
  byId('crop-apply').addEventListener('click', apply);
  byId('crop-cancel').addEventListener('click', () => byId('crop-dialog').close());

  byId('crop-dialog').addEventListener('cancel', (event) => {
    if (byId('crop-apply').disabled) event.preventDefault(); // Wait for the upload
  });
  byId('crop-dialog').addEventListener('close', () => {
    pointers.clear();
    finish(null); // Has no effect if the crop was applied
  });
}
