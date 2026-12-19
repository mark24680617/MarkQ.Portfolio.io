// The scroll driver: one scroll listener, each channel's progress, the current channel, and the
// switch that turns the pinned motion on and off. CSS pins the stages (html.motion); this only measures.
import { progress, activeChannel, motionAllowed } from './maths.js';
import { state, emit } from './state.js';

const root = document.documentElement;
const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');

let pinned = [];     // the .ch sections, in channel order
let all = [];        // every [data-ch] section, the footer included
let tops = [], heights = [], vh = 0;
let last = [];       // last published progress per channel
let paused = false, played = false, started = false, queued = false;

const channels = () => [...document.querySelectorAll('[data-ch]')].sort((a, b) => a.dataset.ch - b.dataset.ch);
const pageTop = (el) => el.getBoundingClientRect().top + scrollY;

// Where channel n starts, read live so it is right in either layout.
export const sectionTop = (n) => pageTop(all[n]);

// Pinned distance in pixels: the section's height minus one screen. 0 on the plain page.
export const scrollSpan = (n) => (state.motion ? Math.max(0, heights[n] - vh) : 0);

export const progressOf = (n) => last[n] || 0;

export function go(n) {
  scrollTo({ top: sectionTop(n), behavior: 'instant' });
}

function measure() {
  tops = all.map(pageTop);
  heights = all.map((el) => el.offsetHeight);
  vh = state.motion ? document.querySelector('.stage').offsetHeight : innerHeight;
}

// Reads first, then writes: nothing here forces layout after a write within one frame.
function frame() {
  queued = false;
  if (!state.motion) return;
  const y = scrollY;
  pinned.forEach((el, n) => {
    const p = Math.round(progress(y, tops[n], heights[n], vh) * 1e4) / 1e4;
    if (p === last[n]) return;
    last[n] = p;
    el.style.setProperty('--p', p.toFixed(4));
    emit('progress', n, p);
  });
  const now = activeChannel(y, vh, tops);
  if (now !== state.channel) {
    const prev = state.channel;
    state.channel = now;
    emit('channel', now, prev);
  }
}

function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(frame);
}

function evaluate() {
  const on = motionAllowed({ reduced: reduceQuery.matches && !played, vh: innerHeight, paused });
  const changed = on !== state.motion;
  if (changed) {
    state.motion = on;
    root.classList.toggle('motion', on);
    if (!on) {
      pinned.forEach((el) => el.style.removeProperty('--p'));
      last = [];
    }
  }
  measure();
  if (changed) emit('motion', on);
  emit('measure');
  schedule();
}

// Pause motion (true) or Play motion (false). Pressing Play also overrides a system reduced-motion request.
export function setPaused(value) {
  paused = value;
  if (!value) played = true;
  if (started) evaluate();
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
