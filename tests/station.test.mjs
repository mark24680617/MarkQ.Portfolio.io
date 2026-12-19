import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clamp, ease, mix, progress, activeChannel } from '../station/js/maths.js';
import { layWall } from '../station/js/wall.js';
import { CUTS, FALLBACK, total, findCut, mmss, seatFraction, locate } from '../station/js/cuts.js';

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

const near = (r, tol) => Math.abs(r[2] / r[3] - 16 / 9) / (16 / 9) <= tol;
for (const [W, H, strip] of [[1440, 900, 112], [1920, 1080, 112], [1024, 768, 112], [768, 1024, 112], [2560, 1440, 112], [390, 844, 178], [360, 640, 178]]) {
  test(`layWall ${W}x${H}`, () => {
    const { phone, from, wall, full, clock } = layWall(W, H, strip);
    assert.equal(wall.length, 7);
    assert.equal(from.length, 7);
    assert.deepEqual(full, [0, 0, W, H]);
    const eps = 1e-6;
    for (const [x, y, w, h] of wall) {
      assert.ok(w > 0 && h > 0);
      assert.ok(x >= -eps && x + w <= W + eps && y >= -eps && y + h <= H - strip + eps);
    }
    const all = clock ? [...wall, clock] : wall;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      assert.ok(!(a[0] < b[0] + b[2] - eps && b[0] < a[0] + a[2] - eps && a[1] < b[1] + b[3] - eps && b[1] < a[1] + a[3] - eps), `rects ${i} and ${j} overlap`);
    }
    for (let i = 1; i < 7; i++) assert.ok(near(wall[i], 0.005), `wall[${i}] is 16:9`);
    if (clock) assert.ok(near(clock, 0.005));
    assert.ok(near(wall[0], phone ? 0.005 : 0.05));
    assert.equal(phone, W <= 760);
    if (phone) {
      assert.equal(clock, null);
      from.forEach((r, i) => { assert.ok(Math.abs(r[3] - (H - strip) / 7) < eps && r[2] === W); assert.ok(Math.abs(r[1] - i * (H - strip) / 7) < eps); });
      assert.ok(wall[0][2] > wall[1][2]);
      assert.equal(wall[1][1], wall[2][1]);
    } else {
      from.forEach((r, i) => { assert.ok(Math.abs(r[2] - W / 7) < eps && r[3] === H - strip); assert.ok(Math.abs(r[0] - i * W / 7) < eps); });
      assert.ok(wall[0][2] >= 2.9 * wall[1][2]);
      assert.notEqual(clock, null);
    }
  });
}

test('each cut adds up to the time it quotes', () => {
  assert.deepEqual(CUTS.map(total), [30, 60, 45, 120]);
  assert.deepEqual(CUTS.map((c) => c.segs.map((s) => s[0])), [[1, 5, 7], [1, 3, 5, 7], [2, 5, 7], [1, 2, 3, 4, 5, 6, 7]]);
  assert.equal(total(CUTS[FALLBACK]), 120);
});
test('findCut matches by keyword in both languages, first cut in order wins', () => {
  const hit = { 'The 30-second version': 0, 'The AI work, in a minute': 1, 'The App Store apps': 2,
    'Everything, in two minutes': 3, 'show me the AI agent work': 1, 'AI作品': 1, 'iphone apps': 2,
    'everything': 3, '快一点': 0, '智能体': 1, '手机应用': 2, '全部': 3, 'quick AI tour': 0 };
  for (const [text, want] of Object.entries(hit)) assert.equal(findCut(text), want, text);
});
test('findCut refuses empty, unrelated and look-alike input', () => {
  for (const text of ['', '   ', 'blockchain', 'happy', 'small', 'curious', 'breakfast',
    '<img src=x onerror=alert(1)>', 'z'.repeat(5000)]) assert.equal(findCut(text), -1, text.slice(0, 20));
});
test('time helpers', () => {
  assert.equal(mmss(30), '0:30'); assert.equal(mmss(61), '1:01'); assert.equal(mmss(120), '2:00');
  assert.equal(seatFraction(0, 14), 0); assert.equal(seatFraction(14, 14), 1);
  assert.ok(Math.abs(seatFraction(6.44, 14) - 0.5) < 1e-9);
  assert.deepEqual(locate(CUTS[0], 0), { i: 0, at: 0 });
  assert.deepEqual(locate(CUTS[0], 14), { i: 1, at: 0 });
  assert.deepEqual(locate(CUTS[0], 30), { i: 3, at: 0 });
});
