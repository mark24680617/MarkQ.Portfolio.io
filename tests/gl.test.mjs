import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { liftAt, liveAt, canSwap, LIFTED } from '../station/js/gl-live.js';
import { onStage } from '../station/js/wall.js';

const ROOT = new URL('../', import.meta.url).pathname;
const read = (f) => readFileSync(ROOT + f, 'utf8');
const VH = 800;
// Eight sections, each two stages tall but the last, which is one.
const page = (y, ps = []) => ({ y, vh: VH, tops: [0, 1, 2, 3, 4, 5, 6, 7].map((n) => n * 1600), heights: [1600, 1600, 1600, 1600, 1600, 1600, 1600, 800], ps });

test('the live picture is the wall until the next section comes on screen', () => {
  assert.deepEqual(liveAt(page(0, [0])), { n: 0, kind: 'scene', a: 1, k: 1, p: 0 });
  assert.equal(liveAt(page(800, [1])).n, 0, 'section 1 is still just under the edge');
  assert.equal(liveAt(page(801, [1])).n, 1);
});

test('a section shows its number until its title card has lifted, then its scene', () => {
  const at = (y, p) => liveAt(page(y, [1, 1, p]));
  assert.deepEqual(at(2800, 0), { n: 2, kind: 'number', a: 0.5, k: 0, p: 0 });
  assert.equal(at(3200, 0).a, 1);
  assert.equal(at(3260, 0.06).kind, 'number');
  assert.equal(at(3300, LIFTED + 0.001).kind, 'scene');
});

test('the lift is station.css\'s own', () => {
  const css = read('station/station.css');
  assert.ok(css.includes('html.motion .ch { --k: clamp(0, calc((var(--p, 0) - .025) / .085), 1); }'), 'every channel\'s lift has changed');
  assert.ok(/html\.motion \.out \{[^}]*--k: clamp\(0, calc\(\(var\(--p, 0\) - \.02\) \/ \.18\), 1\); \}/.test(css), 'channel 6\'s lift on the phone station has changed');
  assert.equal(liftAt(2, 0.025), 0);
  assert.ok(liftAt(2, LIFTED) > 0.9999);
  assert.equal(liftAt(6, LIFTED, true) < 1, true, 'channel 6 lifts more slowly on the phone station');
});

test('the sign-off has no title card', () => {
  assert.equal(liveAt(page(11200, [1, 1, 1, 1, 1, 1, 1, 0])).kind, 'scene');
});

test('a flat picture gives way to its 3D one only out of sight, or at rest on the first screen', () => {
  assert.equal(canSwap(page(0, [0]), 0), true);
  assert.equal(canSwap(page(100, [0.1]), 0), false);
  assert.equal(canSwap(page(1600, [1]), 0), true);
  assert.equal(canSwap(page(2400, [1, 1]), 2), true, 'its top is just at the bottom edge');
  assert.equal(canSwap(page(2401, [1, 1]), 2), false);
  assert.equal(canSwap(page(4800, [1, 1, 1]), 2), true);
});

test('the 3D files stay small, and nothing asks for them in the markup', () => {
  const kb = (f) => statSync(ROOT + f).size / 1024;
  const models = readdirSync(ROOT + 'station/models');
  assert.deepEqual(models.sort(), ['guitar.glb', 'numerals.glb', 'road.glb', 'wall.glb']);
  assert.ok(models.reduce((sum, f) => sum + kb('station/models/' + f), 0) < 320, 'the models are over 320 KB');
  assert.ok(kb('station/vendor/three.js') < 700, 'the 3D library is over 700 KB before compression');
  assert.doesNotMatch(read('index.html'), /three\.js|\.glb|gl\.js/);
});

test('only gl.js loads the 3D library, and only when the browser can use it', () => {
  const dir = ROOT + 'station/js/';
  const using = readdirSync(dir).filter((f) => readFileSync(dir + f, 'utf8').includes('vendor/three.js'));
  assert.deepEqual(using, ['gl.js']);
  const src = read('station/js/gl.js');
  assert.match(src, /if \(asked \|\| !state\.motion \|\| navigator\.connection\?\.saveData\) return;/);
  assert.ok(src.indexOf("getContext('webgl2')") < src.indexOf("import('../vendor/three.js')"), 'it loads the library before it has checked for WebGL 2');
});

test('gl.css never puts a pseudo-element inside :is(), which would drop the rule without a word', () => {
  for (const f of ['gl.css', 'station.css', 'channels.css']) {
    const bad = read('station/' + f).match(/:(?:is|where)\([^()]*::[^()]*\)/g);
    assert.equal(bad, null, `${f}: ${bad}`);
  }
});

test('with motion off the page keeps its flat pictures', () => {
  const css = read('station/gl.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /html:not\(\.motion\) :is\(canvas\.gl, \.gl-tag, \.g-room\) \{ display: none; \}/);
  // Every rule that hides something flat is scoped to html.motion.
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/\.(three|numbered)\b/.test(sel)) continue;
    assert.match(sel, /html\.motion/, `not scoped to motion: ${sel.trim()} { ${body.trim()} }`);
  }
});

test('3D: a set\'s link is the part of it on the stage, and none once the set has left', () => {
  const stage = [0, 0, 1000, 600];
  assert.deepEqual(onStage([100, 50, 200, 120], stage), [100, 50, 200, 120]);
  assert.deepEqual(onStage([-80, 500, 200, 200], stage), [0, 500, 120, 100]);
  assert.deepEqual(onStage([900, -40, 300, 200], stage), [900, 0, 100, 160]);
  for (const gone of [[1000, 0, 200, 100], [-200, 0, 210, 100], [300, 590, 200, 100], [1400, 900, 50, 50]]) assert.equal(onStage(gone, stage), null);
});
