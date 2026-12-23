import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { STOPS, FRAMES, FLIGHTS, COARSE, frameFile, frameAt, nearest, blend, nextFrame, held } from '../station/js/scene-bar.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(ROOT + f, 'utf8');
const all = () => true;
const none = () => false;

test('Bar: the film runs from its first frame at p 0 to its last at p 1, and never backwards', () => {
  assert.equal(frameAt(0), 0);
  assert.equal(frameAt(1), FRAMES - 1);
  assert.equal(frameAt(-1), 0);
  assert.equal(frameAt(2), FRAMES - 1);
  for (const [p, f] of STOPS) assert.ok(Math.abs(frameAt(p) - f) < 1e-9, `frame ${f} is not at p ${p}`);
  let last = -1;
  for (let p = 0; p <= 1; p += 0.001) {
    assert.ok(frameAt(p) > last, `the film stands still or turns back at p ${p}`);
    last = frameAt(p);
  }
});

test('Bar: the timeline keeps the moments the copy beside the scene is timed to', () => {
  const at = STOPS.map(([p]) => p);
  for (const p of [0.14, 0.40, 0.43, 0.52, 0.66, 0.74, 0.82, 0.92]) assert.ok(at.includes(p), `no stop at p ${p}`);
});

test('Bar: frames are spent where the bottles move', () => {
  const density = (a, b) => (frameAt(b) - frameAt(a)) / (b - a);
  for (const [a, b] of [[0.43, 0.52], [0.66, 0.74], [0.82, 0.862]]) {
    assert.ok(density(a, b) > 3 * density(0.52, 0.66), `p ${a} to ${b} has too few frames`);
  }
});

test('Bar: two neighbours are mixed by their distance, their shares adding up to 1', () => {
  assert.deepEqual(blend(8, all), [[8, 1]]);
  assert.deepEqual(blend(8.25, all), [[8, 0.75], [9, 0.25]]);
  assert.deepEqual(blend(FRAMES - 1, all), [[FRAMES - 1, 1]]);
  for (let at = 0; at < FRAMES - 1; at += 0.07) {
    assert.ok(Math.abs(blend(at, all).reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9);
  }
});

test('Bar: what is in the air is never drawn twice', () => {
  for (const [from, to] of FLIGHTS) {
    for (const f of [from, to]) assert.ok(STOPS.some(([, at]) => at === f), `frame ${f} is no stop of the timeline`);
    for (let at = from + 0.1; at < to; at += 0.3) assert.equal(blend(at, all).length, 1, `frame ${at} is a mix`);
  }
});

test('Bar: while a frame is missing the nearest loaded one is drawn, and nothing before any is loaded', () => {
  const coarse = (f) => f % COARSE === 0;
  assert.deepEqual(blend(5.5, coarse), [[8, 1]]);
  assert.deepEqual(blend(19.5, coarse), [[16, 1]]);
  assert.deepEqual(blend(20.5, none), []);
  assert.equal(nearest(3, none), -1);
});

test('Bar: every eighth frame loads first, the last one among them, then those nearest to the visitor, each once', () => {
  assert.equal((FRAMES - 1) % COARSE, 0, 'the finished picture is not in the coarse set');
  const asked = [];
  const left = (f) => !asked.includes(f);
  for (let f = nextFrame(50, left); f >= 0; f = nextFrame(50, left)) asked.push(f);
  assert.equal(asked.length, FRAMES);
  assert.equal(new Set(asked).size, FRAMES);
  const rough = (FRAMES - 1) / COARSE + 1;
  assert.ok(asked.slice(0, rough).every((f) => f % COARSE === 0));
  assert.deepEqual(asked.slice(rough, rough + 4).sort(), [49, 50, 51, 52]);
});

test('Bar: every frame has its file, nothing else is in the folder, and all of them weigh 1.6 MB or less', () => {
  const files = Array.from({ length: FRAMES }, (_, f) => frameFile(f));
  assert.deepEqual(readdirSync(ROOT + 'station/bar').sort(), files.map((f) => f.split('/').pop()).sort());
  let total = 0;
  for (const f of files) {
    const bytes = readFileSync(ROOT + f);
    assert.equal(bytes.subarray(8, 12).toString('latin1'), 'WEBP', f);
    total += statSync(ROOT + f).size;
  }
  assert.ok(total <= 1600000, `the film weighs ${total} bytes`);
});

test('Bar: no frame loads from the markup or a stylesheet, and the canvas is hidden from screen readers', () => {
  for (const f of ['index.html', 'station/station.css', 'station/channels.css', 'station/bar.css']) assert.ok(!read(f).includes('station/bar/') && !/url\(\s*['"]?bar\//.test(read(f)), f);
  assert.match(read('index.html'), /<canvas class="c-film"[^>]*aria-hidden="true"/);
});

test('Bar: the film changes nothing unless motion is on and the section has its class', () => {
  const css = read('station/bar.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '');
  const selectors = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim());
  assert.ok(selectors.length > 5);
  for (const s of selectors) assert.ok(s === '.c-film' || /^html\.motion .*\.film/.test(s), `${s} applies without the film`);
});

test('Bar: only the rough film and the frames around the visitor are held decoded', () => {
  for (const at of [0, 8, 25.4, FRAMES - 1]) {
    const kept = held(at);
    for (let f = 0; f < FRAMES; f += COARSE) assert.ok(kept.includes(f), `coarse frame ${f} is dropped at ${at}`);
    assert.ok(kept.includes(Math.floor(at)) && kept.includes(Math.ceil(at)), `a frame drawn at ${at} is not held`);
    assert.ok(kept.length <= 22, `${kept.length} frames of 4 MB are held at ${at}`);
  }
});
