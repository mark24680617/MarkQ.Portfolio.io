// The scroll driver: one scroll listener, each channel's progress, the current channel, and the
// switch that turns the pinned motion on and off. CSS pins the stages (html.motion); this only measures.
import { progress, activeChannel, motionAllowed, placeOf, placeTop, relaidOut } from './maths.js';
import { state, emit } from './state.js';

const root = document.documentElement;
const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');

let pinned = [];     // the .ch sections, in channel order
let all = [];        // every [data-ch] section, the footer included
let tops = [], heights = [], vh = 0, width = 0;
let last = [];       // last published progress per channel
let place = { n: 0, f: 0 }; // where the top edge of the screen is, kept across layout changes
let paused = false, played = false, started = false, ready = false, queued = false;

const channels = () => [...document.querySelectorAll('[data-ch]')].sort((a, b) => a.dataset.ch - b.dataset.ch);
const pageTop = (el) => el.getBoundingClientRect().top + scrollY;

// The screen height as the scenes see it: the test card's stage is 100svh with or without motion,
// so the phone's toolbar never moves it.
export const screenHeight = () => document.querySelector('.stage').offsetHeight;

// Where channel n starts, read live so it is right in either layout.
export const sectionTop = (n) => pageTop(all[n]);

// Pinned distance in pixels: the section's height minus one screen. 0 on the plain page.
export const scrollSpan = (n) => (state.motion ? Math.max(0, heights[n] - vh) : 0);

export const progressOf = (n) => last[n] || 0;

// Where the page stands, for the 3D canvas: the scroll, the stage's height, and each section's top, height and progress.
export const sight = () => ({ y: scrollY, vh, tops, heights, ps: last });

// Scroll to the start of channel n.
export function go(n) {
  scrollTo({ top: sectionTop(n), behavior: 'instant' });
  place = { n, f: 0 };
}

// A visitor's jump: scroll there and move focus into the channel, so the next Tab and a screen
// reader continue from the target, as they do after a native link to an anchor.
export function jump(n) {
  go(n);
  const heading = all[n].querySelector('h1, h2');
  if (!heading) return;
  heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}

function measureBoxes() {
  tops = all.map(pageTop);
  heights = all.map((el) => el.offsetHeight);
}

// The sizes evaluate() compares against on the next resize.
function measure() {
  measureBoxes();
  vh = screenHeight();
  width = innerWidth;
}

// One frame: read everything, then write every changed --p, then tell the listeners.
function frame() {
  queued = false;
  if (!state.motion) measureBoxes(); // the plain page moves with fonts, language and open details
  const y = scrollY;
  place = placeOf(y, tops, heights);
  const changed = [];
  if (state.motion) {
    pinned.forEach((el, n) => {
      const p = Math.round(progress(y, tops[n], heights[n], vh) * 1e4) / 1e4;
      if (p !== last[n]) changed.push([n, el, p]);
    });
    for (const [n, el, p] of changed) {
      last[n] = p;
      el.style.setProperty('--p', p.toFixed(4));
    }
  }
  const now = activeChannel(y, vh, tops);
  const prev = state.channel;
  if (now !== prev) state.channel = now;
  for (const [n, , p] of changed) emit('progress', n, p);
  if (now !== prev) emit('channel', now, prev);
  emit('frame');
}

function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(frame);
}

function evaluate() {
  const h = screenHeight();
  const on = motionAllowed({ reduced: reduceQuery.matches && !played, vh: h, paused });
  const flipped = on !== state.motion;
  const relayout = ready && relaidOut({ motion: state.motion, vh, width }, { motion: on, vh: h, width: innerWidth });
  if (ready && !relayout) return; // a toolbar, not a new layout
  if (flipped) {
    state.motion = on;
    root.classList.toggle('motion', on);
    if (!on) {
      pinned.forEach((el) => el.style.removeProperty('--p'));
      last = [];
    }
  }
  measure();
  if (relayout) scrollTo({ top: placeTop(place, tops, heights), behavior: 'instant' });
  ready = true;
  if (flipped) emit('motion', on);
  emit('measure');
  schedule();
}

// Pause motion (true) or Play motion (false). Pressing Play also overrides a system reduced-motion request.
export function setPaused(value) {
  paused = value;
  if (!value) played = true;
  if (!started) return;
  measure(); // the layout has not changed yet, so this is the place the visitor leaves
  place = placeOf(scrollY, tops, heights);
  evaluate();
}

export function start() {
  if (started) return;
  started = true;
  all = channels();
  pinned = all.filter((el) => el.classList.contains('ch'));
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', evaluate);
  evaluate();
}
