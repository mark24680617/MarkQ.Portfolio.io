import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clamp, ease, mix, progress, activeChannel } from '../station/js/maths.js';

test('ease is smoothstep on a clamped input', () => {
  assert.equal(ease(-1), 0);
  assert.equal(ease(0.25), 0.15625);
  assert.equal(ease(0.5), 0.5);
  assert.equal(ease(2), 1);
});
test('mix and clamp', () => {
  assert.equal(mix(10, 20, 0.25), 12.5);
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-0.1), 0);
});
test('progress runs 0 to 1 across the pinned distance', () => {
  assert.equal(progress(0, 100, 3000, 900), 0);
  assert.equal(progress(1150, 100, 3000, 900), 0.5);
  assert.equal(progress(9999, 100, 3000, 900), 1);
  assert.equal(progress(50, 0, 800, 900), 1); // section shorter than the screen: no division by zero
});
test('activeChannel is the last section whose top is above mid-screen', () => {
  const tops = [0, 2970, 6390];
  assert.equal(activeChannel(0, 900, tops), 0);
  assert.equal(activeChannel(2519, 900, tops), 0);
  assert.equal(activeChannel(2520, 900, tops), 1);
  assert.equal(activeChannel(99999, 900, tops), 2);
});
