/**
 * Position of an image inside a tile. Every function returns a new, valid crop.
 *
 * @typedef {{image: string, rotation: number, x: number, y: number, scale: number}} Crop
 *   image     name of the original file
 *   rotation  number of quarter turns
 *   x, y      point of the rotated image in the middle of the tile, from 0 to 1
 *   scale     tile pixels per image pixel
 * @typedef {{width: number, height: number}} Size Of the original image in pixels
 */

/** Size of the result, 4:3 like the tiles */
export const TILE = { width: 800, height: 600 };
const MAX_ZOOM = 5; // Compared to an image that fills the tile

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const rotatedSize = ({ rotation }, { width, height }) =>
  rotation % 2 ? { width: height, height: width } : { width, height };

/** whole: the entire image is visible. fill: no empty edges. */
export function scaleLimits(crop, size) {
  const { width, height } = rotatedSize(crop, size);
  const fill = Math.max(TILE.width / width, TILE.height / height);
  return { whole: Math.min(TILE.width / width, TILE.height / height), fill, max: fill * MAX_ZOOM };
}

/** Limits the zoom and keeps the image inside the tile. */
export function fitted(crop, size) {
  const { width, height } = rotatedSize(crop, size);
  const { whole, max } = scaleLimits(crop, size);
  const scale = clamp(crop.scale, whole, max);
  return {
    ...crop,
    scale,
    x: clampCenter(crop.x, width * scale, TILE.width),
    y: clampCenter(crop.y, height * scale, TILE.height),
  };
}

/** An image that is smaller than the tile stays in the middle. */
function clampCenter(center, shownLength, tileLength) {
  if (shownLength <= tileLength + 0.01) return 0.5;
  const margin = tileLength / 2 / shownLength;
  return clamp(center, margin, 1 - margin);
}

/** @param {'whole'|'fill'} fit */
export const centered = (crop, size, fit) => ({ ...crop, x: 0.5, y: 0.5, scale: scaleLimits(crop, size)[fit] });

/** Changes the size. The point of the tile at x, y stays where it is. */
export function zoomed(crop, size, factor, x = TILE.width / 2, y = TILE.height / 2) {
  const { width, height } = rotatedSize(crop, size);
  const { whole, max } = scaleLimits(crop, size);
  const scale = clamp(crop.scale * factor, whole, max);
  const shift = 1 / crop.scale - 1 / scale;
  return fitted(
    {
      ...crop,
      scale,
      x: crop.x + ((x - TILE.width / 2) * shift) / width,
      y: crop.y + ((y - TILE.height / 2) * shift) / height,
    },
    size,
  );
}

/** Distances in tile pixels */
export function moved(crop, size, distanceX, distanceY) {
  const { width, height } = rotatedSize(crop, size);
  const x = crop.x - distanceX / crop.scale / width;
  const y = crop.y - distanceY / crop.scale / height;
  return fitted({ ...crop, x, y }, size);
}

/** Turns clockwise by 90 degrees and keeps the middle and the zoom. */
export function turned(crop, size) {
  const zoom = crop.scale / scaleLimits(crop, size).fill;
  const result = { ...crop, rotation: (crop.rotation + 1) % 4, x: 1 - crop.y, y: crop.x };
  return fitted({ ...result, scale: zoom * scaleLimits(result, size).fill }, size);
}
