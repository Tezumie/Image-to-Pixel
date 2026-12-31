import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractPalette, extractSharedPalette, defaultSettings, mergeSettings } from '../lib/index.js';
import { clipSettings, paletteTimes } from '../lib/editor/exporter.js';

const flat = (r, g, b, w = 4, h = 4) => ({ width: w, height: h, data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => [r, g, b, 255][i % 4]) });

test('extractSharedPalette sees the colours of every image and is deterministic', () => {
  const images = [flat(255, 0, 0), flat(0, 0, 255)];
  assert.deepEqual(extractSharedPalette(images, 2).sort(), ['#0000ff', '#ff0000']);
  assert.deepEqual(extractSharedPalette(images, 2), extractSharedPalette(images, 2));
  assert.deepEqual(extractSharedPalette([images[0]], 2), extractPalette(images[0], 2));
});

test('paletteTimes stays inside the exported range', () => {
  const t = paletteTimes(2, 4, 4);
  assert.deepEqual(t, [2.25, 2.75, 3.25, 3.75]);
});

test('a clip with an extracted palette gets one fixed palette from the whole range', async () => {
  const frames = [flat(255, 0, 0), flat(0, 0, 255)];
  let now = 0, invalidated = 0;
  const engine = { invalidate: () => { invalidated++; }, process: async (_, s) => { assert.equal(s.palette.source, 'none'); return frames[now]; } };
  const visit = async (_, o) => { for (let i = 0; i < o.times.length; i++) { now = o.times[i] < 1 ? 0 : 1; await o.onFrame({ index: i, time: o.times[i], total: o.times.length }); } };
  const s = mergeSettings(defaultSettings(), { palette: { source: 'extract', count: 2 } });
  const out = await clipSettings(s, { engine, video: {}, start: 0, end: 2, visit });
  assert.equal(out.palette.source, 'custom');
  assert.deepEqual([...out.palette.colors].sort(), ['#0000ff', '#ff0000']);
  assert.equal(invalidated, 8);
  assert.deepEqual(out.dither, s.dither);
  assert.deepEqual(out.outline, s.outline);
});

test('fixed palettes are left alone', async () => {
  const s = defaultSettings();
  assert.equal(await clipSettings(s, { visit: () => assert.fail('no frame should be read') }), s);
});
