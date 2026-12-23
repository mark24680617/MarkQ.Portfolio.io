import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clamp, ease, mix, progress, activeChannel, motionAllowed, placeOf, placeTop, relaidOut, staticAllowed, askShown } from '../station/js/maths.js';
import { fill } from '../station/js/strings.js';
import { on, emit } from '../station/js/state.js';
import { layWall } from '../station/js/wall.js';
import { CUTS, FALLBACK, total, findCut, mmss, seatFraction, locate, nextInCut } from '../station/js/cuts.js';
import { LEGACY, resolveHash } from '../station/js/anchors.js';
import { syncVideo } from '../station/js/video.js';
import { typed, cardTakesClicks } from '../station/js/scene-movie.js';
import { carAt, agreeAt, riderAt } from '../station/js/scene-shunlu.js';
import { SUN_POINTS, makePoints } from '../station/js/sunpoints.js';
import { gatherAt, copyInAt } from '../station/js/scene-suns.js';
import { slideAt, travel, revealAt, rowWindows } from '../station/js/guide.js';
import { dockSide } from '../station/js/info.js';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createContext, runInContext } from 'node:vm';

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

test('fill replaces named placeholders and leaves unknown ones alone', () => {
  assert.equal(fill("That's about {t}. Go ahead?", { t: '60 seconds' }), "That's about 60 seconds. Go ahead?");
  assert.equal(fill('{n} {name}, Mark Qiu', { n: 3, name: 'CocktailSteps' }), '3 CocktailSteps, Mark Qiu');
  assert.equal(fill('{missing} stays', {}), '{missing} stays');
});
test('motion is off for reduced motion, short screens and after Pause motion', () => {
  assert.equal(motionAllowed({ reduced: false, vh: 900, paused: false }), true);
  assert.equal(motionAllowed({ reduced: true, vh: 900, paused: false }), false);
  assert.equal(motionAllowed({ reduced: false, vh: 519, paused: false }), false);
  assert.equal(motionAllowed({ reduced: false, vh: 520, paused: false }), true);
  assert.equal(motionAllowed({ reduced: false, vh: 900, paused: true }), false);
});

test('a place survives a change of layout and keeps its place', () => {
  const tops = [0, 3000, 6400], heights = [3000, 3400, 2000];
  assert.deepEqual(placeOf(0, tops, heights), { n: 0, f: 0 });
  assert.deepEqual(placeOf(-50, tops, heights), { n: 0, f: 0 });
  assert.deepEqual(placeOf(3000, tops, heights), { n: 1, f: 0 });
  assert.equal(placeTop({ n: 1, f: 0 }, tops, heights), 3000);
  assert.deepEqual(placeOf(99999, tops, heights), { n: 2, f: 1 });
  assert.deepEqual(placeOf(7, [0, 5], [5, 0]), { n: 1, f: 0 }); // zero height
  const p = placeOf(4700, tops, heights);
  assert.deepEqual(p, { n: 1, f: 0.5 });
  const tops2 = [0, 1000, 2100], heights2 = [1000, 1100, 700]; // the plain page, much shorter
  const y2 = placeTop(p, tops2, heights2);
  assert.equal(y2, 1550);
  assert.deepEqual(placeOf(y2, tops2, heights2), p);
  assert.equal(placeTop(placeOf(4700, tops, heights), tops, heights), 4700);
  // The place is put back after any real change of layout, with motion on or off: motion turning on or off,
  // the stage's height, or the window's width. A phone's toolbar showing or hiding changes none of them.
  const phone = { motion: false, vh: 844, width: 390 }; // the plain page (paused, or reduced motion)
  assert.equal(relaidOut(phone, { ...phone }), false);
  assert.equal(relaidOut(phone, { motion: false, vh: 390, width: 844 }), true); // turned sideways
  assert.equal(relaidOut(phone, { motion: false, vh: 844, width: 600 }), true); // the plain page reflows with the width
  assert.equal(relaidOut(phone, { motion: true, vh: 844, width: 390 }), true);
  const laptop = { motion: true, vh: 900, width: 1440 };
  assert.equal(relaidOut(laptop, { ...laptop }), false);
  assert.equal(relaidOut(laptop, { motion: true, vh: 800, width: 1440 }), true);
  assert.equal(relaidOut(laptop, { motion: true, vh: 900, width: 990 }), true); // channel 6 is shorter on the phone station
  assert.equal(relaidOut(laptop, { motion: false, vh: 900, width: 1440 }), true);
});
test('static shows at most once in any 400 ms, so rocking across a channel\'s edge flashes three times a second at most', () => {
  assert.equal(staticAllowed(0, -Infinity), true); // the first change of channel
  assert.equal(staticAllowed(399, 0), false);
  assert.equal(staticAllowed(400, 0), true);
  // Ten crossings a second for three seconds.
  let last = -Infinity;
  const shown = [];
  for (let t = 0; t < 3000; t += 100) if (staticAllowed(t, last)) { last = t; shown.push(t); }
  assert.deepEqual(shown, [0, 400, 800, 1200, 1600, 2000, 2400, 2800]);
  for (let from = 0; from < 3000; from += 10) {
    assert.ok(shown.filter((t) => t >= from && t < from + 1000).length <= 3, `three flashes at most in the second from ${from} ms`);
  }
});
test('the first screen\'s Ask field takes taps while it shows at half or more, and none (out of the Tab order) below', () => {
  // station.css fades the field with the card's move m as 1 - 3m: half shown at m = 1/6.
  const css = readFileSync(new URL('../station/station.css', import.meta.url), 'utf8');
  assert.match(css, /\.card\.moving :is\(\.who, \.strip \.mid\) \{ opacity: calc\(1 - var\(--m\) \* 3\); \}/);
  assert.equal(askShown(0), true);
  assert.equal(askShown(0.1), true); // shown at .7
  assert.equal(askShown(1 / 6), true); // exactly half
  assert.equal(askShown(0.17), false);
  assert.equal(askShown(1), false);
  // scene-card.js makes the field inert exactly when it shows under half.
  const card = readFileSync(new URL('../station/js/scene-card.js', import.meta.url), 'utf8');
  assert.match(card, /ask\.inert = !askShown\(m\);/);
  assert.doesNotMatch(card, /ask\.inert = true/);
});
test('emit isolates listeners: a throwing one does not stop the next, a late one waits for the next emit', () => {
  const seen = [];
  const realError = console.error;
  const errors = [];
  console.error = (...a) => errors.push(a);
  const realReport = globalThis.reportError;
  globalThis.reportError = undefined;
  try {
    on('t', () => { throw new Error('boom'); });
    on('t', () => { seen.push('second'); on('t', () => seen.push('late')); });
    emit('t');
    assert.deepEqual(seen, ['second']);
    assert.equal(errors.length, 1, 'the error still surfaces');
    emit('t');
    assert.ok(seen.includes('late'));
  } finally { console.error = realError; globalThis.reportError = realReport; }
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
    assert.equal(phone, W <= 1000);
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

test('layWall follows the phone rule it is given: a 993-wide stage in a desktop window gets the desktop wall', () => {
  // A 1008 px window with a 15 px scrollbar: the page shows the desktop station, its stage is 993 px wide.
  const W = 993, H = 700, strip = 112;
  const d = layWall(W, H, strip, { phone: false });
  assert.equal(d.phone, false);
  assert.ok(Array.isArray(d.clock) && d.clock.length === 4 && d.clock[2] > 0 && d.clock[3] > 0);
  d.from.forEach((r, i) => assert.deepEqual(r, [i * W / 7, 0, W / 7, H - strip]));
  assert.ok(d.wall[0][2] >= 2.9 * d.wall[1][2]);
  const left = layWall(W, H, strip);   // left out, the rule is still W <= 1000
  assert.equal(left.phone, true);
  assert.equal(left.clock, null);
});

test('layWall left to its own rule takes the phone wall up to 1000 px wide and the desktop wall from 1001', () => {
  assert.equal(layWall(1000, 700, 178).phone, true);
  assert.equal(layWall(768, 954, 178).phone, true);
  assert.equal(layWall(1001, 632, 112).phone, false);
});

test("layWall leaves a phone's name row between bands 3 and 4", () => {
  const W = 390, H = 844, strip = 178, nameRow = 76, eps = 1e-9;
  const { from } = layWall(W, H, strip, { nameRow });
  const bh = (H - strip - nameRow) / 7;
  from.forEach(([x, y, w, h], i) => {
    assert.equal(x, 0);
    assert.equal(w, W);
    assert.ok(Math.abs(h - bh) < eps);
    assert.ok(Math.abs(y - (i * bh + (i > 2 ? nameRow : 0))) < eps, `band ${i + 1} starts at ${y}`);
  });
  assert.ok(Math.abs(from[3][1] - (from[2][1] + from[2][3] + nameRow)) < eps);   // the row sits between bands 3 and 4
  assert.ok(Math.abs(from[6][1] + from[6][3] - (H - strip)) < eps);              // bands and row fill the space exactly
  assert.deepEqual(layWall(W, H, strip, { nameRow: 0 }), layWall(W, H, strip));
});

test("layWall starts a phone's bands under the controls when given a head, and leaves the wall where it was", () => {
  const W = 360, H = 572, strip = 178, nameRow = 72, head = 60, eps = 1e-9;
  const { from, wall } = layWall(W, H, strip, { nameRow, head });
  const bh = (H - head - strip - nameRow) / 7;
  from.forEach(([x, y, w, h], i) => {
    assert.equal(x, 0);
    assert.equal(w, W);
    assert.ok(Math.abs(h - bh) < eps);
    assert.ok(Math.abs(y - (head + i * bh + (i > 2 ? nameRow : 0))) < eps, `band ${i + 1} starts at ${y}`);
  });
  assert.equal(from[0][1], head);                                                 // band 1 starts at the head
  assert.ok(Math.abs(from[6][1] + from[6][3] - (H - strip)) < eps);              // and band 7 still ends on the strip
  assert.deepEqual(wall, layWall(W, H, strip, { nameRow }).wall);
  assert.deepEqual(layWall(W, H, strip, { nameRow, head: 0 }), layWall(W, H, strip, { nameRow }));
});

test('each cut adds up to the time it quotes', () => {
  assert.deepEqual(CUTS.map(total), [30, 60, 45, 120]);
  assert.deepEqual(CUTS.map((c) => c.segs.map((s) => s[0])), [[1, 5, 7], [1, 3, 5, 7], [2, 5, 7], [1, 2, 3, 4, 5, 6, 7]]);
  assert.equal(total(CUTS[FALLBACK]), 120);
});
test('findCut matches by keyword in both languages, first cut in order wins', () => {
  const hit = { 'The 30-second version': 0, 'The AI work, in a minute': 1, 'The App Store apps': 2,
    'Everything, in two minutes': 3, 'show me the AI agent work': 1, 'AI作品': 1, 'iphone apps': 2,
    'everything': 3, '快一点': 0, '快点': 0, '短一点的': 0, '最短的版本': 0, '简短介绍': 0, '智能体': 1, '手机应用': 2, '全部': 3, 'quick AI tour': 0 };
  for (const [text, want] of Object.entries(hit)) assert.equal(findCut(text), want, text);
});
test('findCut refuses empty, unrelated and look-alike input', () => {
  for (const text of ['', '   ', 'blockchain', 'happy', 'small', 'curious', 'breakfast', '我的简历', '短片', '快乐',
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
test('in a cut the Next bumper names the next channel for the last 3.5 seconds of a segment', () => {
  const cut = CUTS[0]; // [1, 14], [5, 10], [7, 6]
  assert.equal(nextInCut(cut, 0), 0);
  assert.equal(nextInCut(cut, 10.49), 0);
  assert.equal(nextInCut(cut, 10.5), 5);
  assert.equal(nextInCut(cut, 13.99), 5);
  assert.equal(nextInCut(cut, 14), 0); // a boundary belongs to the next segment
  assert.equal(nextInCut(cut, 20.5), 7);
  assert.equal(nextInCut(cut, 24), 0); // the last segment has no next one
  assert.equal(nextInCut(cut, 29.9), 0);
  assert.equal(nextInCut(cut, 30), 0); // over
});

test('channel 1\'s card takes clicks only once it is half shown, on either station', () => {
  // channels.css fades the card in with --f: the first definition is the laptop's, the second the phone station's.
  const css = readFileSync(new URL('../station/channels.css', import.meta.url), 'utf8');
  const fades = [...css.matchAll(/--f: clamp\(0, calc\(\(var\(--p, 0\) - ([.\d]+)\) \/ ([.\d]+)\), 1\);/g)].map((m) => [+m[1], +m[2]]);
  assert.equal(fades.length, 2);
  for (const [phone, [from, len]] of [[false, fades[0]], [true, fades[1]]]) {
    const half = from + len / 2;
    assert.equal(cardTakesClicks(from, phone), false);
    assert.equal(cardTakesClicks(half - 0.0005, phone), false, `${phone ? 'phone' : 'laptop'}: under half shown`);
    assert.equal(cardTakesClicks(half + 0.0005, phone), true, `${phone ? 'phone' : 'laptop'}: half shown`);
    assert.equal(cardTakesClicks(1, phone), true);
  }
});
test('the brief types from p 0.06 to 0.21, one character at a time in either language', () => {
  const en = 'Make a 30-second film about a shy dragon and a wise old tortoise.';
  assert.equal(typed(en, 0), '');
  assert.equal(typed(en, 0.06), '');
  assert.equal(typed(en, 0.135), en.slice(0, Math.round(en.length / 2)));
  assert.equal(typed(en, 0.21), en);
  assert.equal(typed(en, 1), en);
  const zh = '做一部 30 秒的短片，讲一条害羞的小龙和一只睿智的老乌龟。';
  assert.equal(typed(zh, 0.135), [...zh].slice(0, Math.round([...zh].length / 2)).join(''));
  assert.equal(typed(zh, 0.21), zh);
  // A character outside the basic plane is two UTF-16 units: it appears whole, never half of it.
  assert.equal(typed('龙𠀀龙', 0.135), '龙𠀀');
  assert.equal(typed('龙𠀀龙', 0.16), '龙𠀀');
});

test('Shunlu: the car drives 0.4 of the route by p 0.42, waits, then finishes at p 0.9', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  near(carAt(0), 0); near(carAt(0.12), 0); near(carAt(0.27), 0.2); near(carAt(0.42), 0.4);
  near(carAt(0.5), 0.4); near(carAt(0.58), 0.4); near(carAt(0.74), 0.7); near(carAt(0.9), 1); near(carAt(1), 1);
});
test('Shunlu: both sides agree between p 0.44 and 0.54', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  near(agreeAt(0), 0); near(agreeAt(0.4), 0); near(agreeAt(0.44), 0); near(agreeAt(0.49), 0.5);
  near(agreeAt(0.54), 1); near(agreeAt(0.6), 1); near(agreeAt(1), 1);
});
test('Shunlu: the rider waits at 0.4 of the route, then rides just behind the car', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  near(riderAt(0), 0.4); near(riderAt(0.5), 0.4); near(riderAt(0.539), 0.4);
  near(riderAt(0.54), 0.365); near(riderAt(0.74), 0.665); near(riderAt(1), 0.965);
});

/* syncVideo with a stand-in for the browser: a navigator that may ask to save data, and a duck-typed video. */
function withNavigator(nav, fn) {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  try {
    return fn();
  } finally {
    if (saved) Object.defineProperty(globalThis, 'navigator', saved);
    else delete globalThis.navigator;
  }
}
function fakeVideo({ paused = true, play = () => Promise.resolve() } = {}) {
  return {
    paused, loop: false, plays: 0, pauses: 0,
    play() { this.plays++; this.paused = false; return play(); },
    pause() { this.pauses++; this.paused = true; },
  };
}

test('syncVideo never plays when the visitor asks to save data', () => {
  withNavigator({ connection: { saveData: true } }, () => {
    const idle = fakeVideo();
    syncVideo(idle, true);
    assert.equal(idle.plays, 0);
    const running = fakeVideo({ paused: false });
    syncVideo(running, true);
    assert.equal(running.pauses, 1, 'a clip already playing is stopped');
  });
});

test('syncVideo plays a paused clip once, looping, and leaves a playing one alone', () => {
  withNavigator({}, () => {
    const v = fakeVideo();
    syncVideo(v, true);
    assert.equal(v.plays, 1);
    assert.equal(v.loop, true);
    syncVideo(v, true);
    assert.equal(v.plays, 1);
    assert.equal(v.pauses, 0);
  });
});

test('syncVideo calls pause() only on a clip that is playing', () => {
  withNavigator({}, () => {
    const idle = fakeVideo();
    syncVideo(idle, false);
    assert.equal(idle.pauses, 0);
    const running = fakeVideo({ paused: false });
    syncVideo(running, false);
    assert.equal(running.pauses, 1);
  });
});

test('a refused play() leaves no unhandled rejection', async () => {
  const seen = [];
  const note = (reason) => seen.push(reason);
  process.on('unhandledRejection', note);
  try {
    withNavigator({ connection: { saveData: false } }, () => {
      const refusal = Object.assign(new Error('play() was refused'), { name: 'NotAllowedError' });
      syncVideo(fakeVideo({ play: () => Promise.reject(refusal) }), true);
    });
    for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
  } finally {
    process.off('unhandledRejection', note);
  }
  assert.deepEqual(seen, []);
});

test('the sun has ten thousand points, all inside their ranges', () => {
  assert.equal(SUN_POINTS, 10000);
  let seed = 1; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pts = makePoints(SUN_POINTS, rand);
  assert.equal(pts.length, 50000);
  for (let i = 0; i < SUN_POINTS; i++) {
    assert.ok(pts[i * 5] >= -0.25 && pts[i * 5] <= 1.25);
    assert.ok(pts[i * 5 + 3] >= 0 && pts[i * 5 + 3] <= 1);
  }
});
test('Suns: the sun gathers between p 0.1 and 0.6', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  near(gatherAt(0), 0); near(gatherAt(0.1), 0); near(gatherAt(0.35), 0.5); near(gatherAt(0.6), 1); near(gatherAt(1), 1);
});
test('Suns: the copy is in, and takes clicks, from p 0.3', () => {
  assert.equal(copyInAt(0), false);
  assert.equal(copyInAt(0.2999), false);
  assert.equal(copyInAt(0.3), true);
  assert.equal(copyInAt(1), true);
});

test('Guide: the rows slide from p 0.12 to 0.92', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  near(slideAt(0), 0); near(slideAt(0.12), 0); near(slideAt(0.52), 0.5); near(slideAt(0.92), 1); near(slideAt(1), 1);
});
test("Guide: a row's travel is how far it is wider than the page, never less than 0", () => {
  assert.equal(travel(3000, 1440), 1560);
  assert.equal(travel(1200, 1440), 0);
  assert.equal(travel(1440, 1440), 0);
});
test('Guide: a focused block is brought on screen at the nearest progress, from its own row', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  // A block spanning 1500 to 1900 px at the start, in a row that travels 1000 px, shown inside 72 to 1376 px.
  // Already inside at g 0.6 (900 to 1300): nothing moves.
  assert.equal(revealAt(0.6, 1500, 1900, 1000, 72, 1376), 0.6);
  // Off to the right at the start: the row moves just far enough for its right edge to meet 1376 (g .524).
  near(revealAt(0.12, 1500, 1900, 1000, 72, 1376), 0.12 + 0.8 * 0.524);
  // Before the slide starts (the ident is still lifting) it counts from g 0, too.
  near(revealAt(0.05, 1500, 1900, 1000, 72, 1376), 0.12 + 0.8 * 0.524);
  // Off to the left at the end (going back with Shift+Tab): the row moves back until its left edge meets 72.
  near(revealAt(1, 400, 800, 1000, 72, 1376), 0.12 + 0.8 * 0.328);
  // The same block from the other row, which travels 2000 px: the target follows that row's travel.
  near(revealAt(1, 400, 800, 2000, 72, 1376), 0.12 + 0.8 * 0.164);
  // A row that does not slide moves nothing.
  assert.equal(revealAt(0.5, 1500, 1900, 0, 72, 1376), 0.5);
  // A block wider than the room shows its start: its left edge meets 72 (g .428).
  near(revealAt(0.12, 500, 2000, 1000, 72, 1376), 0.12 + 0.8 * 0.428);
});

test('Guide on a phone: one row on the stage at a time, in order, each sliding by its own travel at one speed', () => {
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} vs ${b}`);
  // Travels of 1200, 2400 and 800 px, a pinned span of 4000 px of scroll, a stage 640 px tall: the change between two
  // rows is 0.2 of the stage (128 px, 0.032 of the span) and the rest at the end 0.3 of it (192 px, 0.048).
  const w = rowWindows([1200, 2400, 800], 4000, 640);
  assert.equal(w.length, 3);
  near(w[0].a, 0.12, 'the first row slides once the title card is up');
  near(w[2].b, 1 - 0.048, 'the last row stops 0.3 of a stage before the end');
  near(w[1].a - w[0].b, 0.032, 'the change from row 1 to row 2'); near(w[2].a - w[1].b, 0.032, 'the change from row 2 to row 3');
  // One speed: each row's share of the slide follows its travel, so every row slides as many px per px of scroll.
  const speed = w.map((r, i) => [1200, 2400, 800][i] / ((r.b - r.a) * 4000));
  near(speed[1], speed[0], 'row 2 against row 1'); near(speed[2], speed[0], 'row 3 against row 1');
  near(speed[0], 4400 / (4000 * (1 - 0.12 - 0.048 - 2 * 0.032)), 'the speed');
  // Each row is on the stage from halfway through the change before it to halfway through the change after it: the
  // first from the start, the last to the end, and the second comes in where the first has gone.
  near(w[0].from, 0, 'row 1 from'); near(w[0].to, w[0].b + 0.016, 'row 1 to');
  near(w[1].from, w[0].to, 'row 2 from'); near(w[1].to, w[1].b + 0.016, 'row 2 to');
  near(w[2].from, w[1].to, 'row 3 from'); near(w[2].to, 1, 'row 3 to');
  // Each half of a change, the fade out and the fade in, is 0.1 of a stage of scroll.
  w.forEach((r, i) => near(r.fade, 0.016, `row ${i + 1} fade`));
});
test('Guide on a phone: rows that do not slide share the room evenly', () => {
  const w = rowWindows([0, 0], 2000, 500);
  assert.ok(Math.abs((w[0].b - w[0].a) - (w[1].b - w[1].a)) < 1e-9);
  assert.ok(w[0].b > w[0].a);
});
test('Guide on a phone: a focused block is brought on screen inside its own row\'s window', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  // Row 2's window is .4 to .7; its block spans 700 to 1000 px at the start of the slide, the row travels 1500 px,
  // and the room is 20 to 370 px. From the first row (p .2) the page moves into row 2's window, just far enough for
  // the block's right edge to meet 370 (g .42).
  near(revealAt(0.2, 700, 1000, 1500, 20, 370, [0.4, 0.7]), 0.4 + 0.3 * 0.42);
  // From the third row (p .9) it moves back, until the block's left edge meets 20 (g .4533).
  near(revealAt(0.9, 700, 1000, 1500, 20, 370, [0.4, 0.7]), 0.4 + 0.3 * (680 / 1500));
  // Inside the window with the block already on screen: nothing moves.
  near(revealAt(0.4 + 0.3 * 0.44, 700, 1000, 1500, 20, 370, [0.4, 0.7]), 0.4 + 0.3 * 0.44);
  // A first block that is on screen at the start of its row: from before the row, the start of its window; from
  // after it, the latest place in the window where the block is still wholly in (its left edge on 20, g .0133).
  near(revealAt(0.05, 40, 350, 1500, 20, 370, [0.4, 0.7]), 0.4);
  near(revealAt(0.95, 40, 350, 1500, 20, 370, [0.4, 0.7]), 0.4 + 0.3 * (20 / 1500));
});

test('Info: the panel docks on the side away from its Details control', () => {
  assert.equal(dockSide(100, 192, 1440), 'end');
  assert.equal(dockSide(1100, 1192, 1440), 'start');
  assert.equal(dockSide(674, 766, 1440), 'end'); // centred at 720: the right side, as for a control on the left
  assert.equal(dockSide(675, 767, 1440), 'start');
});

/* ───────── The page: structure every later task styles and scripts ───────── */

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PAGE = readFileSync(ROOT + 'index.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '');

/** Every start tag in a piece of HTML, with its attributes (a bare attribute reads as ''). */
function startTags(src) {
  const tags = [];
  for (const m of src.matchAll(/<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g)) {
    const attrs = {};
    for (const a of m[2].matchAll(/([^\s="'/]+)(?:\s*=\s*"([^"]*)")?/g)) attrs[a[1]] = a[2] ?? '';
    tags.push({ tag: m[1].toLowerCase(), attrs, at: m.index, end: m.index + m[0].length });
  }
  return tags;
}
const TAGS = startTags(PAGE);
const hasClass = (t, c) => (t.attrs.class || '').split(/\s+/).includes(c);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** The keys index.html hands to the translation engine, as tests/i18n.test.mjs reads them. */
function keysIn(src) {
  const keys = [...src.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)].map((m) => m[1]);
  for (const m of src.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const pair of m[1].split(',')) keys.push(pair.split(':')[1].trim());
  }
  return keys;
}

// [tag, id, classes, --len, --c, --ink], from "Shared contracts"
const CHANNELS = [
  ['header', 'test-card', 'ch card', '3.3'],
  ['section', 'make-me-a-movie', 'ch movie', '3.8', '#ECE658', '#000'],
  ['section', 'shunlu', 'ch shunlu', '3.4', '#C4321C', '#fff'],
  ['section', 'cocktailsteps', 'ch cock', '3.4', '#C69856', '#000'],
  ['section', 'ten-thousand-suns', 'ch suns', '3.4', '#050407', '#F5C56A'],
  ['section', 'guide', 'ch guide', '3', '#2EC4B6', '#000'],
  ['section', 'outside', 'ch out', '2.6', '#2B59E0', '#fff'],
  ['footer', 'say-hello', 'off'],
];
const CH = TAGS.filter((t) => own(t.attrs, 'data-ch') && t.tag !== 'body');
const channelHtml = (n) => PAGE.slice(CH[n].at, n + 1 < CH.length ? CH[n + 1].at : PAGE.length);
const styleVar = (t, name) => {
  const m = (t.attrs.style || '').match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`));
  return m && m[1].trim();
};

test('the eight channels appear in order 0 to 7 with their ids, tags and classes', () => {
  assert.equal(CH.length, 8);
  CHANNELS.forEach(([tag, id, cls, len, c, ink], n) => {
    const t = CH[n];
    assert.equal(t.attrs['data-ch'], String(n));
    assert.equal(t.tag, tag, `channel ${n}`);
    assert.equal(t.attrs.id, id, `channel ${n}`);
    assert.equal(t.attrs.class, cls, `channel ${n}`);
    if (n === 5) assert.ok(Number(styleVar(t, '--len')) >= 3, 'the guide is at least 3 screens');
    else if (len) assert.equal(styleVar(t, '--len'), len, `channel ${n} --len`);
    if (c) assert.equal(styleVar(t, '--c'), c, `channel ${n} --c`);
    if (ink) assert.equal(styleVar(t, '--ink'), ink, `channel ${n} --ink`);
  });
});

test('every pinned channel holds a stage with an ident (number, name, status) and a world', () => {
  for (let n = 1; n <= 6; n++) {
    const tags = startTags(channelHtml(n));
    for (const cls of ['stage', 'ident', 'n', 'st', 'world']) {
      assert.ok(tags.some((t) => hasClass(t, cls)), `channel ${n} has no .${cls}`);
    }
    assert.ok(tags.some((t) => t.tag === 'h2'), `channel ${n} ident has no h2`);
  }
});

/** Every start tag in order, with the tags still open around it (void and self-closed tags open nothing). */
function withAncestors(src) {
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  const open = [], out = [];
  for (const m of src.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g)) {
    const name = m[2].toLowerCase();
    if (m[1]) {
      const i = open.map((o) => o.tag).lastIndexOf(name);
      if (i >= 0) open.length = i;
      continue;
    }
    const [tag] = startTags(m[0]);
    out.push({ ...tag, ancestors: open.slice() });
    if (!VOID.has(name) && !m[3].trimEnd().endsWith('/')) open.push(tag);
  }
  return out;
}

test('in every pinned channel the ident and the world sit inside that channel\'s stage', () => {
  for (let n = 0; n <= 6; n++) {
    const tags = withAncestors(channelHtml(n));
    const stages = tags.filter((t) => hasClass(t, 'stage'));
    assert.equal(stages.length, 1, `channel ${n} has ${stages.length} .stage`);
    assert.ok(hasClass(tags[0], 'ch'), `channel ${n} does not start with .ch`);
    // sticky pins only inside its parent: the stage must be a direct child of the tall .ch
    assert.equal(stages[0].ancestors.length, 1, `channel ${n}: .stage is not a direct child of .ch`);
    assert.ok(hasClass(stages[0].ancestors[0], 'ch'), `channel ${n}: .stage parent is not .ch`);
    for (const cls of ['ident', 'world']) {
      const found = tags.filter((t) => hasClass(t, cls));
      if (n > 0) assert.ok(found.length >= 1, `channel ${n} has no .${cls}`); // the test card has neither
      for (const t of found) assert.ok(t.ancestors.some((a) => hasClass(a, 'stage')), `channel ${n}: .${cls} is outside .stage`);
    }
  }
});

test('nav.rail has seven links, data-go 1 to 7, each naming its channel in .nm', () => {
  const rail = TAGS.find((t) => t.tag === 'nav' && hasClass(t, 'rail'));
  assert.ok(rail, 'no nav.rail');
  const inner = PAGE.slice(rail.end, PAGE.indexOf('</nav>', rail.end));
  const links = startTags(inner).filter((t) => t.tag === 'a');
  assert.deepEqual(links.map((a) => a.attrs['data-go']), ['1', '2', '3', '4', '5', '6', '7']);
  links.forEach((a, i) => assert.equal(a.attrs.href, '#' + CHANNELS[i + 1][1]));
  assert.equal(startTags(inner).filter((t) => hasClass(t, 'nm')).length, 7);
});

const STRING_KEYS = ['sub.1', 'sub.2', 'sub.3', 'sub.4', 'sub.5', 'sub.6', 'sub.7', 'next', 'next.cut',
  'od.quote', 'od.nomatch', 'od.still', 'od.sec', 'od.2min', 'tx.cut', 'tx.left', 'tx.pause', 'tx.resume',
  'tx.stop', 'tx.paused', 'tx.over', 'tx.again', 'tx.close', 'live.now', 'live.over', 'still.pause',
  'still.play', 'title.ch', 'movie.brief'];

test('#strings holds every script-written string, each marked for translation', () => {
  const box = TAGS.find((t) => t.attrs.id === 'strings');
  assert.ok(box && own(box.attrs, 'hidden'), '#strings is missing or not hidden');
  const inner = PAGE.slice(box.end, PAGE.indexOf('</div>', box.end));
  const found = new Map(startTags(inner).filter((t) => own(t.attrs, 'data-s')).map((t) => [t.attrs['data-s'], t.attrs['data-i18n']]));
  for (const k of STRING_KEYS) assert.equal(found.get(k), 's.' + k, `#strings has no data-s="${k}" data-i18n="s.${k}"`);
});

test('every #strings entry has the same {placeholders} in English and in Chinese', () => {
  const box = TAGS.find((t) => t.attrs.id === 'strings');
  const inner = PAGE.slice(box.end, PAGE.indexOf('</div>', box.end));
  const ctx = createContext({ window: {} });
  runInContext(readFileSync(ROOT + 'i18n-zh.js', 'utf8'), ctx);
  const zh = ctx.window.MQ_I18N_ZH;
  const names = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  const declared = (inner.match(/data-s=/g) || []).length;
  let entries = 0, withPlaceholders = 0;
  for (const m of inner.matchAll(/<span\b[^>]*\bdata-s="([^"]+)"[^>]*\bdata-i18n="([^"]+)"[^>]*>([^<]*)<\/span>/g)) {
    entries++;
    assert.ok(own(zh, m[2]), `${m[2]} has no Chinese value`);
    const en = names(m[3]);
    assert.equal(names(zh[m[2]]), en, `${m[1]}: placeholders differ between English and Chinese`);
    if (en) withPlaceholders++;
  }
  assert.equal(entries, declared, `read ${entries} of ${declared} data-s entries from #strings`);
  assert.ok(entries >= STRING_KEYS.length);
  assert.ok(withPlaceholders > 0, 'no placeholder found: the check reads nothing');
});

test('the guide has 15 blocks in three rows; every block but Cue opens an info card', () => {
  const g = channelHtml(5);
  const tags = startTags(g);
  const rows = tags.filter((t) => hasClass(t, 'g-row')).map((t) => t.at);
  assert.equal(rows.length, 3);
  const blocks = tags.filter((t) => t.tag === 'article' && hasClass(t, 'g-b'));
  const rowOf = (b) => rows.filter((at) => at < b.at).length - 1;
  assert.deepEqual([0, 1, 2].map((r) => blocks.filter((b) => rowOf(b) === r).length), [4, 8, 3]);
  assert.equal(tags.filter((t) => t.tag === 'details' && hasClass(t, 'info')).length, 14);
  for (const b of blocks) {
    const html = g.slice(b.at, g.indexOf('</article>', b.at));
    const cards = startTags(html).filter((t) => t.tag === 'details' && hasClass(t, 'info')).length;
    const isCue = /<h4[^>]*>Cue<\/h4>/.test(html);
    assert.equal(cards, isCue ? 0 : 1, html.slice(0, 120));
  }
});

test('channels 1 to 4 each carry one info card', () => {
  for (let n = 1; n <= 4; n++) {
    const cards = startTags(channelHtml(n)).filter((t) => t.tag === 'details' && hasClass(t, 'info'));
    assert.equal(cards.length, 1, `channel ${n}`);
  }
});

test('fixed chrome is present, and script-dependent controls start hidden', () => {
  const byId = new Map(TAGS.filter((t) => t.attrs.id).map((t) => [t.attrs.id, t]));
  for (const id of ['odb', 'chb', 'snd', 'still', 'sub', 'next', 'od', 'chd', 'tx', 'tx-bar', 'live', 'strings', 'ask0', 'q0']) {
    assert.ok(byId.has(id), `#${id} is missing`);
  }
  for (const id of ['ask0', 'odb', 'snd', 'chb', 'still']) assert.ok(own(byId.get(id).attrs, 'hidden'), `#${id} must start hidden`);
  assert.equal(byId.get('od').tag, 'dialog');
  assert.equal(byId.get('chd').tag, 'dialog');
  assert.equal(byId.get('live').attrs['aria-live'], 'polite');
  const ctl = TAGS.find((t) => hasClass(t, 'ctl'));
  const inCtl = startTags(PAGE.slice(ctl.end, PAGE.indexOf('</div>', ctl.end)));
  for (const id of ['odb', 'chb', 'snd', 'still']) assert.ok(inCtl.some((t) => t.attrs.id === id), `.ctl lacks #${id}`);
  const toggle = inCtl.find((t) => hasClass(t, 'lang-toggle'));
  // Its name holds what it shows (EN 中文, WCAG 2.5.3) and says what pressed means: Chinese is on.
  assert.equal(toggle && toggle.attrs['aria-label'], 'EN 中文 / Chinese');
  assert.deepEqual(inCtl.filter((t) => own(t.attrs, 'data-lang')).map((t) => t.attrs['data-lang']), ['en', 'zh']);
  assert.deepEqual(TAGS.filter((t) => own(t.attrs, 'data-cut')).map((t) => t.attrs['data-cut']), ['0', '1', '2', '3']);
});

// Step 1 snapshot: every key in today's i18n-zh.js under exp., luqlabs., edu., photos., contact. and footer.
const KEEP = ['luqlabs.tagline', 'luqlabs.products.label', 'luqlabs.suns.badge', 'luqlabs.suns.desc',
  'luqlabs.suns.tag.gallery', 'luqlabs.suns.tag.interactive', 'luqlabs.suns.link', 'luqlabs.luxun.badge',
  'luqlabs.luxun.desc', 'luqlabs.luxun.tag.bilingual', 'luqlabs.luxun.link', 'luqlabs.citizenready.badge',
  'luqlabs.citizenready.desc', 'luqlabs.citizenready.tag.languages', 'luqlabs.rental.badge', 'luqlabs.rental.desc',
  'luqlabs.rental.tag.mobile', 'luqlabs.rental.tag.finance', 'luqlabs.rental.tag.tracking', 'luqlabs.shunlu.badge',
  'luqlabs.shunlu.desc', 'exp.heading', 'exp.luqlabs.title', 'exp.luqlabs.meta', 'exp.luqlabs.b1', 'exp.luqlabs.b2',
  'exp.luqlabs.b3', 'exp.luqlabs.b4', 'exp.luqlabs.b5', 'exp.luqlabs.tag.mobile', 'exp.luqlabs.tag.agents',
  'exp.phoenix.title', 'exp.phoenix.meta', 'exp.phoenix.b1', 'exp.phoenix.b2', 'exp.phoenix.b3', 'exp.bilibili.title',
  'exp.bilibili.meta', 'exp.bilibili.b1', 'exp.bilibili.b2', 'exp.bilibili.b3', 'exp.bilibili.b4', 'exp.socccd.title',
  'exp.socccd.meta', 'exp.socccd.b1', 'exp.socccd.b2', 'exp.socccd.b3', 'exp.projects.heading', 'exp.makemeamovie.badge',
  'exp.makemeamovie.desc', 'exp.makemeamovie.link.live', 'exp.cocktailsteps.desc', 'exp.findajob.desc',
  'exp.findajob.link.live', 'exp.linecanary.desc', 'exp.linecanary.link.demo', 'exp.linecanary.link.registry',
  'exp.licenselink.desc', 'exp.licenselink.tag.copilot', 'exp.wfc.desc', 'exp.wfc.link.repo', 'edu.heading',
  'edu.uci.logoalt', 'edu.uci.name', 'edu.uci.degree', 'edu.uci.courses', 'edu.foundry.logoalt', 'edu.foundry.name',
  'edu.foundry.degree', 'edu.foundry.body', 'edu.wchs.logoalt', 'edu.wchs.name', 'edu.wchs.body', 'photos.heading',
  'photos.stat', 'photos.yosemite.alt', 'photos.yosemite.caption', 'photos.osaka.alt', 'photos.osaka.caption',
  'photos.dali.alt', 'photos.dali.caption', 'photos.cancun.alt', 'photos.cancun.caption', 'photos.lijiang.alt',
  'photos.lijiang.caption', 'photos.dunhuang.alt', 'photos.dunhuang.caption', 'photos.multnomah.alt',
  'photos.multnomah.caption', 'photos.joshua.alt', 'photos.joshua.caption', 'photos.cta', 'contact.heading',
  'contact.email', 'footer.copyright'];

// The only KEEP keys not carried over, each with its reason (the spec's "Dropped" list, plus
// headings and labels of sections that no longer exist).
const DROPPED = {
  'luqlabs.products.label': 'Label of the LUQ LABS products grid, which no longer exists.',
  'exp.heading': 'Heading of the Experience section; the guide row "Where I\'ve worked" replaces it.',
  'exp.projects.heading': 'Heading of the Notable Projects grid; channels 1 and 3 and the row "Also shipped" replace it.',
  'edu.heading': 'Heading of the Education section; the guide row "School" replaces it.',
  'edu.uci.courses': 'The UC Irvine coursework line, dropped by the spec; degree, year and GPA stay.',
  'photos.heading': 'Heading of the Photography section; channel 6 is named "Outside".',
  'contact.heading': 'Heading of the contact section; channel 7 is named "Say hello".',
};

test("every kept key from today's page has a home on the new page; dropped keys are gone", () => {
  const used = new Set(keysIn(PAGE));
  for (const k of Object.keys(DROPPED)) {
    assert.ok(KEEP.includes(k), `${k} is dropped but was never kept`);
    assert.ok(!used.has(k), `${k} is listed as dropped but the page still uses it`);
  }
  for (const k of KEEP) if (!own(DROPPED, k)) assert.ok(used.has(k), `${k} has no home on the new page`);
});

test('resolveHash maps old anchors and channel ids, and nothing else', () => {
  for (const h of ['#about', '#hero']) assert.equal(resolveHash(h), 'test-card', h);
  for (const h of ['#luqlabs', '#experience', '#education']) assert.equal(resolveHash(h), 'guide', h);
  assert.equal(resolveHash('#photos'), 'outside');
  assert.equal(resolveHash('#contact'), 'say-hello');
  for (const [, id] of CHANNELS) assert.equal(resolveHash('#' + id), id);
  for (const h of ['', '#', '#nope', '#__proto__', '#constructor', '#toString', '#hasOwnProperty']) {
    assert.equal(resolveHash(h), null, JSON.stringify(h));
  }
});

test('every LEGACY target is an id on the page', () => {
  const ids = new Set(TAGS.map((t) => t.attrs.id).filter(Boolean));
  for (const [name, id] of Object.entries(LEGACY)) assert.ok(ids.has(id), `#${name} maps to #${id}, which is not on the page`);
});

test('the globe prints are small local copies with their sizes, loaded lazily', () => {
  const prints = [];
  const tags = TAGS.filter((t) => hasClass(t, 'polaroid') || t.tag === 'img');
  tags.forEach((t, i) => { if (hasClass(t, 'polaroid')) prints.push(tags[i + 1]); });
  assert.equal(prints.length, 8);
  for (const img of prints) {
    assert.equal(img.tag, 'img');
    assert.match(img.attrs.src, /^station\/img\/prints\/[\w-]+\.webp$/);
    assert.ok(Number(img.attrs.width) > 0 && Number(img.attrs.height) > 0, `${img.attrs.src} has no size`);
    assert.equal(img.attrs.loading, 'lazy', img.attrs.src);
    assert.ok(statSync(ROOT + img.attrs.src).size <= 45 * 1024, `${img.attrs.src} is over 45 KB`);
  }
});

test("channel 1's stage pictures and clip wait for motion: no src or poster in the markup, small files with sizes", () => {
  const tags = startTags(channelHtml(1));
  const stages = tags.filter((t) => t.tag === 'img' && hasClass(t, 'm-stage'));
  assert.deepEqual(stages.map((t) => t.attrs['data-src']),
    ['station/img/movie-storyboard.webp', 'station/img/movie-cast.webp', 'station/img/movie-keyframes.webp']);
  for (const img of stages) {
    const file = img.attrs['data-src'];
    assert.ok(!own(img.attrs, 'src'), `${file} must not load with the page`);
    assert.equal(img.attrs.alt, '', `${file} is decorative`);
    assert.ok(Number(img.attrs.width) > 0 && Number(img.attrs.height) > 0, `${file} has no size`);
    assert.ok(statSync(ROOT + file).size <= 60 * 1024, `${file} is over 60 KB`);
  }
  const clips = tags.filter((t) => t.tag === 'video');
  assert.equal(clips.length, 1);
  const v = clips[0].attrs;
  assert.equal(v.src, 'station/media/wall.mp4', 'channel 1 plays the one clip');
  assert.equal(v.preload, 'none');
  for (const a of ['muted', 'playsinline']) assert.ok(own(v, a), `the clip lacks ${a}`);
  assert.ok(!own(v, 'poster') && existsSync(ROOT + v['data-poster']), 'the poster is set by script from data-poster');
});

test('every src and href on the page points to an existing file', () => {
  for (const t of TAGS) {
    for (const a of ['src', 'href']) {
      const v = t.attrs[a];
      if (!v || /^(#|https?:|mailto:)/.test(v)) continue;
      assert.ok(!/^(\.\/)?(benchmark|docs)\//.test(v), `${t.tag} ${a}="${v}" reaches into ${v.split('/')[0]}/`);
      const path = v.split(/[?#]/)[0].replace(/^\.\//, '');
      assert.ok(existsSync(ROOT + path), `${t.tag} ${a}="${v}" points to a missing file`);
    }
  }
});

test('the head carries the link-preview tags, once each, with the title and description the page already has', () => {
  const head = PAGE.slice(PAGE.indexOf('<head'), PAGE.indexOf('</head>'));
  const metas = startTags(head).filter((t) => t.tag === 'meta');
  const valueOf = (key, name) => {
    const found = metas.filter((m) => m.attrs[key] === name);
    assert.equal(found.length, 1, `${key}="${name}" should appear once, found ${found.length}`);
    assert.ok(!own(found[0].attrs, 'data-i18n-attr') && !own(found[0].attrs, 'data-i18n'), `${name} must not be translated by script`);
    return found[0].attrs.content;
  };
  const title = /<title[^>]*>([^<]*)<\/title>/.exec(head)[1];
  const description = metas.find((m) => m.attrs.name === 'description').attrs.content;
  assert.equal(valueOf('property', 'og:type'), 'website');
  assert.equal(valueOf('property', 'og:url'), 'https://markqiu.me/');
  assert.equal(valueOf('property', 'og:title'), title);
  assert.equal(valueOf('property', 'og:description'), description);
  assert.equal(valueOf('property', 'og:image'), 'https://markqiu.me/station/img/share.png');
  assert.equal(valueOf('property', 'og:image:width'), '1200');
  assert.equal(valueOf('property', 'og:image:height'), '630');
  assert.equal(valueOf('name', 'twitter:card'), 'summary_large_image');
});

test('the share image og:image names is a PNG of the stated size and weighs 250 000 bytes or less', () => {
  const head = PAGE.slice(PAGE.indexOf('<head'), PAGE.indexOf('</head>'));
  const prop = (name) => startTags(head).find((t) => t.tag === 'meta' && t.attrs.property === name)?.attrs.content;
  const url = prop('og:image');
  assert.ok(url && url.startsWith('https://markqiu.me/'), 'og:image is missing or is not on markqiu.me');
  const file = ROOT + url.slice('https://markqiu.me/'.length);
  assert.ok(existsSync(file), `${url} has no file in the repository`);
  const bytes = readFileSync(file);
  assert.equal(bytes.subarray(1, 4).toString('latin1'), 'PNG', 'the file is not a PNG');
  assert.equal(bytes.subarray(12, 16).toString('latin1'), 'IHDR');
  assert.equal(String(bytes.readUInt32BE(16)), prop('og:image:width'), 'the PNG width differs from og:image:width');
  assert.equal(String(bytes.readUInt32BE(20)), prop('og:image:height'), 'the PNG height differs from og:image:height');
  assert.ok(bytes.length <= 250000, `the share image weighs ${bytes.length} bytes`);
});

test('every url() in the two stylesheets points to a file in the repo', () => {
  let checked = 0;
  for (const sheet of ['station/station.css', 'station/channels.css']) {
    const css = readFileSync(ROOT + sheet, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]*)\1\s*\)/g)) {
      const ref = m[2].trim();
      if (ref.startsWith('data:')) continue;
      assert.ok(!/^([a-z][\w+.-]*:|\/\/)/i.test(ref), `${sheet}: url(${ref}) leaves the repo`);
      const file = fileURLToPath(new URL(ref.split(/[?#]/)[0], pathToFileURL(ROOT + sheet)));
      assert.ok(file.startsWith(ROOT) && existsSync(file), `${sheet}: url(${ref}) points to a missing file`);
      checked++;
    }
  }
  assert.ok(checked > 0, 'no url() found in the two stylesheets');
});

test('the three zones a phone scene keeps clear of are defined, in px, in a max-width: 1000px block of station.css', () => {
  // Every scene fits between --keep-top, --keep-note and --keep-low on a window 1000 px wide and under; a rename or
  // a move out of the phone block would leave its scenes reading an undefined property.
  const css = readFileSync(ROOT + 'station/station.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const bodies = [];
  for (const m of css.matchAll(/@media[^{]*\(max-width:\s*1000px\)[^{]*\{/g)) {
    const start = m.index + m[0].length;
    let depth = 1, i = start;
    for (; depth > 0 && i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
    }
    bodies.push(css.slice(start, i - 1));
  }
  assert.ok(bodies.length > 0, 'station.css has no max-width: 1000px block');
  for (const name of ['--keep-top', '--keep-note', '--keep-low']) {
    assert.ok(bodies.some((b) => new RegExp(`(^|[{;\\s])${name}\\s*:\\s*\\d+(\\.\\d+)?px\\s*[;}]`).test(b)),
      `${name} is not defined in px inside a max-width: 1000px block`);
  }
});

test('the phone station is bounded at 1000 px wherever the bound is written: both stylesheets and the scripts', () => {
  // A window is the phone station at 1000 px and under and the laptop station at 1001 px and over. The scripts
  // that lay a scene out (the wall, the guide's rows) must follow the same rule as the stylesheets, or a window
  // between the old bound and the new one gets one station's layout and the other's arithmetic.
  const strip = (f) => readFileSync(ROOT + f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  for (const sheet of ['station/station.css', 'station/channels.css']) {
    const bounds = [...strip(sheet).matchAll(/\((max|min)-width:\s*(\d+)px\)/g)].map((m) => `${m[1]}-width: ${m[2]}px`);
    assert.ok(bounds.includes('max-width: 1000px'), `${sheet} has no max-width: 1000px block`);
    assert.ok(!bounds.includes('max-width: 760px'), `${sheet} still bounds a block at 760px`);
  }
  for (const script of ['station/js/scene-card.js', 'station/js/guide.js', 'station/js/scene-movie.js']) {
    const rules = [...strip(script).matchAll(/matchMedia\('([^']*)'\)/g)].map((m) => m[1]).filter((r) => /width/.test(r));
    assert.deepEqual(rules, ['(max-width: 1000px)'], `${script} reads ${rules.join(', ')}`);
  }
});

test('the column of the wider phone station is set and used only in blocks no phone reaches (431 to 1000 px wide)', () => {
  // The phone station runs up to 1000 px wide, but a window wider than every phone (430 px is the widest of the
  // six phone sizes) sizes its scenes from a centred column, --col wide from --side. Every rule that sets or reads
  // either, and the subtitle's cap, lies inside a min-width: 431px and max-width: 1000px block, so the phones
  // paint exactly as before.
  const bounded = /@media[^{]*\(min-width:\s*431px\)[^{]*\(max-width:\s*1000px\)/;
  const seen = [];
  for (const sheet of ['station/station.css', 'station/channels.css']) {
    const css = readFileSync(ROOT + sheet, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const stack = [];
    let buf = '';
    for (const ch of css) {
      if (ch === '{') { stack.push(buf.trim()); buf = ''; continue; }
      if (ch !== '}' && ch !== ';') { buf += ch; continue; }
      if (/--(col|side)\b/.test(buf)) {
        seen.push(sheet);
        assert.ok(stack.some((h) => bounded.test(h)), `${sheet}: "${stack.at(-1)} { ${buf.trim()} }" is not inside a 431 to 1000 px block`);
      }
      if (/^\s*max-width:\s*min\(100vw - 20px, 560px\)/.test(buf)) {
        assert.ok(stack.some((h) => bounded.test(h)), `${sheet}: the subtitle's cap is not inside a 431 to 1000 px block`);
        seen.push('subtitle');
      }
      if (ch === '}') stack.pop();
      buf = '';
    }
  }
  assert.ok(seen.includes('station/channels.css'), 'channels.css sets no column');
  assert.ok(seen.includes('subtitle'), 'station.css caps no subtitle');
});

test("the laptop card's name is sized by the stage's height as well as its width, and never over its width's size", () => {
  // Sized by the window's width alone, the name lies on the bars' numbers and labels in a window that is wide for
  // its height. Its size is clamp(a px floor, the room between the numbers and the labels, its width's size): the
  // room follows the stage's height (svh, less the strip) and the numbers' size (--bf); the width's size is still
  // --fs-h1, 19.4vw (16vw in Chinese). Every custom property it reads is declared on :root or on the name itself,
  // so none is undefined where the name reads it (that would void the whole font).
  const css = readFileSync(ROOT + 'station/station.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = {};
  for (let i = 0, depth = 0, head = 0; i < css.length; i++) {
    if (css[i] === '{' && depth++ === 0) { rules[css.slice(head, i).trim()] = i + 1; }
    else if (css[i] === '}' && --depth === 0) head = i + 1;
  }
  const decls = (sel) => {
    assert.ok(sel in rules, `station.css has no top-level ${sel} rule`);
    const start = rules[sel];
    const body = css.slice(start, css.indexOf('}', start));
    return Object.fromEntries(body.split(';').filter((d) => d.includes(':'))
      .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]));
  };
  // The arguments of a function call, split at the commas that are not inside a nested call.
  const args = (s) => {
    const out = [];
    let depth = 0, from = s.indexOf('(') + 1;
    for (let i = from; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')' && depth-- === 0) { out.push(s.slice(from, i).trim()); break; }
      else if (s[i] === ',' && depth === 0) { out.push(s.slice(from, i).trim()); from = i + 1; }
    }
    return out;
  };
  const root = decls(':root'), name = decls('.name'), zh = decls('.name:lang(zh)');
  const local = (s) => s.replace(/var\((--[\w-]+)\)/g, (m, p) => (p in name ? `(${local(name[p])})` : m));
  // The size in the font shorthand is what comes after the weight, up to the "/" of the line height.
  const shorthand = name.font.replace(/^\d+\s+/, '');
  let depth = 0, cut = -1;
  for (let i = 0; i < shorthand.length && cut < 0; i++) {
    if (shorthand[i] === '(') depth++;
    else if (shorthand[i] === ')') depth--;
    else if (shorthand[i] === '/' && depth === 0) cut = i;
  }
  assert.equal(root['--fs-h1'], '19.4vw', "the name's width's size is no longer 19.4vw");
  for (const [lang, size, wide] of [['English', name['font-size'] ?? shorthand.slice(0, cut), 'var(--fs-h1)'], ['Chinese', zh['font-size'], '16vw']]) {
    const full = local(size);
    assert.match(full, /^clamp\(/, `the ${lang} name's size is not a clamp(): ${size}`);
    const [floor, room, top] = args(full);
    assert.ok(/^\d+px$/.test(floor) && parseFloat(floor) > 0, `the ${lang} name has no px floor: ${floor}`);
    assert.equal(top, wide, `the ${lang} name's upper bound is not ${wide}`);
    assert.match(room, /\dsvh\b/, `the ${lang} name's room does not follow the stage's height`);
    for (const p of ['--strip', '--bf']) assert.ok(room.includes(`var(${p})`), `the ${lang} name's room does not read ${p}`);
    for (const [, p] of full.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(p in root, `the ${lang} name reads ${p}, which :root does not declare`);
  }
});

test('the lifting ident is one shared motion rule in station.css, not a channel\'s own', () => {
  const sheet = (f) => readFileSync(ROOT + f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const station = sheet('station/station.css');
  assert.match(station, /html\.motion \.ch \{[^}]*--k:/, 'station.css lacks --k on every channel');
  assert.match(station, /html\.motion \.ch \.ident \{[^}]*position: absolute[^}]*transform: translateY\(calc\(var\(--k\)/,
    'station.css lacks the full-stage ident that lifts with --k');
  assert.match(station, /html\.motion \.ch:has\(\.world :focus-visible\) \.ident/, 'station.css lacks the focus rule');
  assert.match(station, /html\.motion \.ch \.world \{[^}]*isolation: isolate/,
    'the scene under the ident is not a stacking layer of its own, so its z-indexes can paint over the ident');
  assert.doesNotMatch(sheet('station/channels.css'), /\.ident \{[^}]*(transform|position)|--k:/,
    'channels.css moves an ident or sets --k itself');
});

test('only keyboard focus holds channel 1\'s card up, never a mouse click', () => {
  const css = readFileSync(ROOT + 'station/channels.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = css.split('}').map((r) => r.slice(0, r.lastIndexOf('{'))).filter((s) => /\.m-(out|talk)\b/.test(s));
  assert.ok(selectors.length > 0, 'no card or chat rules found');
  for (const s of selectors) assert.doesNotMatch(s, /:focus-within|:focus\b(?!-)/, `mouse focus can hold the card: ${s.trim()}`);
  assert.match(css, /html\.motion \.m-out:has\(:focus-visible\) \{[^}]*opacity: 1/, 'keyboard focus no longer shows the card');
  assert.match(css, /html\.motion \.m-chat:has\(\.m-out :focus-visible\) \.m-talk \{[^}]*opacity: 0/, 'keyboard focus no longer hides the chat');
});

test('channel 1\'s brief reaches the accessibility tree once and whole, never in pieces as it types', () => {
  // scene-movie.js splits the sentence between #typed and .m-rest while it types, so a screen reader could hear it in
  // two parts. Both are hidden from the tree; a visually hidden copy in the same bubble, under the same key, reads it.
  const bubble = channelHtml(1).match(/<p class="m-ask">([\s\S]*?)<\/p>/);
  assert.ok(bubble, 'channel 1 has no p.m-ask');
  const tags = startTags(bubble[1]);
  const typedSpan = tags.find((t) => t.attrs.id === 'typed'), rest = tags.find((t) => hasClass(t, 'm-rest'));
  assert.ok(typedSpan && rest, 'the bubble lacks #typed or .m-rest');
  for (const t of [typedSpan, rest]) assert.equal(t.attrs['aria-hidden'], 'true', `${t.attrs.id ? '#typed' : '.m-rest'} is in the accessibility tree`);
  const copies = tags.filter((t) => hasClass(t, 'vh'));
  assert.equal(copies.length, 1, 'the bubble needs one visually hidden copy of the brief');
  assert.equal(copies[0].attrs['data-i18n'], 's.movie.brief');
  const text = (src, t) => src.slice(t.end, src.indexOf('<', t.end));
  assert.equal(text(bubble[1], copies[0]), text(PAGE, TAGS.find((t) => t.attrs['data-s'] === 'movie.brief')));
});

test('the static and the guitar sound only while the Sound button is shown', () => {
  // station.css takes the button away at 1000 px and under. A visitor who switched the sound on in a wider window
  // and then narrowed it would hear static on every channel change with no button to stop it.
  const src = readFileSync(ROOT + 'station/js/furniture.js', 'utf8');
  const sound = src.slice(src.indexOf('function sound()'), src.indexOf('\n}\n', src.indexOf('function sound()')));
  assert.match(sound, /const allowed = \(\) => [^\n]*btn\.getClientRects\(\)\.length/, 'allowed() does not ask whether the button is shown');
  assert.match(sound, /if \(allowed\(\)\) strum\(\)/);
  assert.match(sound, /return \(\) => \{ if \(allowed\(\)\) hiss\(\); \};/);
});

test('a laptop guide row\'s travel is read from where its last block ends, not from the row\'s own box', () => {
  // A row in motion is a max-content flex strip of blocks capped by max-width. WebKit sizes that strip from its
  // blocks' widths before the cap, so its box is far wider than its blocks (3664 px for 1836 px of blocks at
  // 1440x900), and a travel read from the box slides two rows wholly off the page by the channel's end.
  const src = readFileSync(ROOT + 'station/js/guide.js', 'utf8');
  const width = src.match(/\n  const width = \(row\) => ([\s\S]*?);\n  const measure/);
  assert.ok(width, 'guide.js no longer has its row-width reader');
  assert.doesNotMatch(width[1], /row\.getBoundingClientRect\(\)\.width/, 'a laptop row\'s width is still its own box');
  assert.match(width[1], /lastElementChild/, 'a laptop row\'s width does not come from its last block');
});

test('an armed info card\'s body is never drawn until its panel is shown', () => {
  // .info-body { display: grid } beats the browser's own rule that hides a popover that is not shown, so without
  // this rule the body is drawn, in the browser's popover look, for the frame between the card opening and its
  // toggle event. The popover attribute is there only with motion on (info.js), so the plain page is untouched.
  const css = readFileSync(ROOT + 'station/channels.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /(^|\})\s*\.info-body\[popover\]:not\(:popover-open\) \{ display: none; \}/,
    'channels.css lacks the rule that hides an armed card\'s body until its panel is shown');
});

test('On demand builds no element from a string: the visitor\'s words and every name are written as text', () => {
  const src = readFileSync(ROOT + 'station/js/ondemand.js', 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  for (const sink of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'DOMParser', 'setHTML']) {
    assert.ok(!src.includes(sink), `ondemand.js uses ${sink}`);
  }
});

test('the globe turns by itself only while motion is on, and never for a visitor who asks for reduced motion', () => {
  // No station module tells globe.js anything, so its own turn reads the page's motion state, html.motion, on every
  // frame: after "Pause motion", and on the plain page of a window under 520 px tall, the globe stands still (a drag
  // still turns it), and "Play motion" starts it again. Its speed is 0 when the system asks for reduced motion, so
  // "Play motion" does not start it for that visitor.
  const src = readFileSync(ROOT + 'globe.js', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  assert.equal([...src.matchAll(/phi \+= speed/g)].length, 1, 'globe.js turns the globe in more than one place, or in none');
  const turn = src.match(/if \((.+)\) phi \+= speed;/);
  assert.ok(turn, 'the globe\'s own turn has no condition');
  assert.match(turn[1], /!paused/, 'the globe turns by itself during a drag');
  assert.match(turn[1], /document\.documentElement\.classList\.contains\('motion'\)/, 'the globe turns by itself with motion off');
  assert.match(src, /speed = prefersReduced \? 0 : /, 'the globe has a speed of its own for a visitor who asks for reduced motion');
});

test("the phone card's name gives way by the stage's height, and under 520 px tall the card grows but its stage does not", () => {
  // On the phone station the seven bands share what the stage leaves after the control row, the strip and the name's
  // row. So the name's row (--nh) and size are the smaller of the width's size and the room (--room) the stage's
  // height (svh) leaves for seven bands of at least 29 px: a status label is 28.1 px tall and a number's 30 px line may
  // run past its band by half a pixel each way. Under 520 px tall the page is plain and the card grows to 44 px bands,
  // but the stage keeps the window's height: the driver reads the stage's height as the screen's (driver.js), and a
  // taller stage would turn motion on in a short window.
  const css = readFileSync(ROOT + 'station/station.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // Each block's header and body, at one level of nesting.
  const blocks = (text) => {
    const out = [];
    for (let i = 0, depth = 0, head = 0, open = 0; i < text.length; i++) {
      if (text[i] === '{' && depth++ === 0) open = i + 1;
      else if (text[i] === '}' && --depth === 0) { out.push([text.slice(head, open - 1).trim(), text.slice(open, i)]); head = i + 1; }
    }
    return out;
  };
  const decls = (body) => Object.fromEntries(body.split(';').filter((d) => d.includes(':'))
    .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]));
  const media = (header) => {
    const found = blocks(css).filter(([h]) => h === header);
    assert.equal(found.length, 1, `station.css has ${found.length} "${header}" blocks`);
    return Object.fromEntries(blocks(found[0][1]).map(([sel, body]) => [sel, decls(body)]));
  };
  const phone = media('@media (max-width: 1000px)');
  const card = phone['.card'], name = phone['.name'], zh = phone['.name:lang(zh)'];
  assert.match(card['--room'], /^calc\(100svh - var\(--keep-top\) - var\(--strip\) - 7 \* ([\d.]+)px\)$/, "the room does not follow the stage's height less the control row, the strip and seven bands");
  const floor = parseFloat(card['--room'].match(/7 \* ([\d.]+)px/)[1]);
  assert.ok(floor >= 29, `a band at its floor, ${floor} px, does not hold its labels`);
  assert.equal(card['--nh'], 'min(17vw * .82 + 22px, var(--room))', "the name's row is not the smaller of its width's size and the room");
  assert.equal(name['font-size'], 'min(17vw, (var(--room) - 22px) / .82)', "the English name's size does not follow its row");
  assert.equal(zh['font-size'], 'min(13vw, var(--room) - 22px)', "the Chinese name's size does not follow its row");
  const short = media('@media (max-width: 1000px) and (max-height: 519.98px)');
  for (const [sel, d] of Object.entries(short)) {
    assert.ok(sel.startsWith('html:not(.motion) '), `${sel} holds while motion is on`);
    if (sel.includes('.stage')) for (const p of Object.keys(d)) assert.doesNotMatch(p, /height|inset|top|bottom/, `${sel} sets the stage's ${p}, which the driver reads`);
  }
  assert.match(short['html:not(.motion) .card'].height, /7 \* 44px/, 'under 520 px tall the bands are not 44 px tall');
});

test('one scroll moves a scene 15% less on the laptop station and 25% less on the phone station, in every channel', () => {
  // Each channel's length is what its scenes were composed for; --pull is how much further a visitor scrolls for the
  // same move: 1 / .85 on the laptop station, 1 / .75 on the phone station. It stretches the pinned distance, a
  // channel's height less its one screen, so no channel may set its height without it.
  const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const css = read('station/station.css'), all = css + read('station/channels.css');
  const pulls = [...css.matchAll(/--pull:\s*([^;]+);/g)].map((m) => Number(m[1]));
  assert.equal(pulls.length, 2, 'station.css does not set --pull once for each station');
  assert.ok(Math.abs(pulls[0] - 1 / 0.85) < 1e-3, `the laptop station's --pull is ${pulls[0]}`);
  assert.ok(Math.abs(pulls[1] - 1 / 0.75) < 1e-3, `the phone station's --pull is ${pulls[1]}`);
  assert.ok(css.indexOf('@media (max-width: 1000px)') < css.lastIndexOf('--pull:'), 'the second --pull is not the phone station\'s');
  const channels = [...all.matchAll(/html\.motion \.(ch|movie|shunlu|cock|suns|guide|out) \{([^}]*)\}/g)]
    .flatMap((m) => [...m[2].matchAll(/(?:^|[;\s])height:\s*([^;]+);/g)].map((h) => [m[1], h[1]]));
  assert.deepEqual([...new Set(channels.map(([c]) => c))].sort(), ['ch', 'cock', 'guide', 'out', 'shunlu']);
  for (const [c, h] of channels) {
    assert.match(h, /^calc\(100s?vh \+ .*var\(--pull\)/, `.${c}'s height, ${h}, is not one screen and a pinned distance times --pull`);
  }
  // The guide's row changes and its rest are measured in scroll as well, so guide.js stretches them by the same.
  assert.match(read('station/js/guide.js'), /getPropertyValue\('--pull'\)/, 'guide.js does not read --pull');
});
test('the home page takes its scripts from this site alone, the globe\'s library included', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const [, lib] = readFileSync(root + 'globe.js', 'utf8').match(/^import createGlobe from '\.\/([^']+)';/) || [];
  assert.ok(lib && existsSync(root + lib), 'globe.js does not import its library from a file of this site');
  assert.doesNotMatch(readFileSync(root + lib, 'utf8'), /\bfrom\s*["']|\bimport\s*["'(]/, 'the library asks for another file');
  assert.doesNotMatch(readFileSync(root + 'index.html', 'utf8'), /<script[^>]*\ssrc="(?:https?:)?\/\//);
});
test('every page names its icon, so no browser asks for a /favicon.ico that is not there', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  for (const page of ['index.html', 'zh/index.html', 'gallery.html']) {
    const [, icon] = readFileSync(root + page, 'utf8').match(/<link rel="icon" href="\/?([^"]+)"/) || [];
    assert.ok(icon && existsSync(root + icon), page);
  }
});
