import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { centered, moved, scaleLimits, turned, zoomed } = await import('../js/data/crop-geometry.js');

const size = { width: 1600, height: 900 };
const start = centered({ image: 'a', rotation: 0 }, size, 'fill');
const isClose = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('a filled tile has no empty edges, however far the image is moved', () => {
  isClose(start.scale, 600 / 900);
  const far = moved(start, size, 100_000, 100_000);
  isClose(far.x * size.width * far.scale, 400); // The left edge of the image touches the tile
  isClose(far.y, 0.5);
});

test('zooming stays within the limits', () => {
  const { whole, max } = scaleLimits(start, size);
  isClose(zoomed(start, size, 1000).scale, max);
  isClose(zoomed(start, size, 0.001).scale, whole);
});

test('the point under the mouse stays in place while zooming', () => {
  const imageX = (crop, tileX) => crop.x + (tileX - 400) / crop.scale / size.width;
  isClose(imageX(zoomed(start, size, 2, 600, 300), 600), imageX(start, 600));
});

test('four quarter turns lead back to the start', () => {
  const crop = moved(zoomed(start, size, 2), size, 50, 30);
  let result = crop;
  for (let i = 0; i < 4; i++) result = turned(result, size);
  assert.equal(result.rotation, 0);
  isClose(result.x, crop.x);
  isClose(result.scale, crop.scale);
});
