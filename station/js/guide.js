// Channel 5, the guide: with motion on each row of programme blocks slides left as the visitor scrolls, by
// as much as it is wider than the page (its travel, written as --over on the row; CSS moves it by --g, see
// channels.css), so every block comes on screen and the last one stops clear of the rail. A block whose
// Details control a keyboard visitor reaches while it is off screen sideways is brought on screen by moving
// the scroll position within the channel. With motion off the rows are the plain page's wrapping grid and
// nothing written here is left behind.
// On a phone one row has the stage at a time: each row slides in its own window of the progress (rowWindows,
// written on the row as --a and --b, and the stretch it is shown at all as --in and --out), and a block reached
// by keyboard is brought on screen inside its own row's window.
// Imports nothing that touches the page on load, so node can test the arithmetic: driver.js does touch it,
// so it is imported inside initGuide.
import { clamp } from './maths.js';
import { state, on } from './state.js';

const CHANNEL = 5;
// A block brought on screen ends this far inside its room on either side: the scroll position is whole pixels
// and --p has four decimals, so the place the row is drawn at can differ from the one asked for by a pixel or so.
// The room is the row's own padding: on the left the page's margin; on the right 64px, clear of the rail, or on a
// phone, which shows no rail, the page's margin again.
const SLACK = 2;
// Where the rows slide from and to on a wide window: still until p 0.12 (the ident has lifted by then), done by 0.92.
const SLIDE = [0.12, 0.92];

// How far the rows have slid, 0 to 1.
export const slideAt = (p) => clamp((p - SLIDE[0]) / (SLIDE[1] - SLIDE[0]));

// A row's travel: how far it is wider than the page.
export const travel = (rowWidth, pageWidth) => Math.max(0, rowWidth - pageWidth);

// The progress nearest to p at which a block spanning left..right at the start of the slide lies inside
// from..to, once its row has moved left by its own travel times its slide. p itself when it already does, or
// when its row does not slide. A block wider than the room shows its start. `win` is the row's own window on a
// phone, [a, b]: there a row is on the stage only inside it, so the answer is too. Without it, the wide window's.
export function revealAt(p, left, right, over, from, to, win) {
  const [a, b] = win || SLIDE;
  if (win) p = clamp(p, a, b);
  const g = clamp((p - a) / (b - a));
  if (over <= 0 || (left - g * over >= from && right - g * over <= to)) return p;
  return a + (b - a) * clamp(clamp(g, (right - to) / over, (left - from) / over));
}

// The rows' windows on a phone, as progress, for rows that travel `travels` px over a pinned span of `span` px of
// scroll on a stage `stage` px tall (its height times --pull). The rows slide one after another, in order, from p 0.12
// (the title card is up) to 0.3 of a stage of scroll before the end, each by its own travel at one speed, so each row's share follows its
// travel. Between two rows the change takes 0.2 of a stage of scroll: the first half fades the row out, the second
// fades the next one in. For each row: its slide, a to b; the stretch it is on the stage at all, from to to (the
// first row from the start, the last to the end); and how long each fade takes.
export function rowWindows(travels, span, stage) {
  const change = (0.2 * stage) / span, rest = (0.3 * stage) / span, fade = change / 2;
  const room = 1 - SLIDE[0] - rest - change * (travels.length - 1);
  const total = travels.reduce((sum, t) => sum + t, 0);
  let at = SLIDE[0];
  return travels.map((t, i) => {
    const a = at, b = a + room * (total > 0 ? t / total : 1 / travels.length);
    at = b + change;
    return { a, b, from: i ? a - fade : 0, to: i < travels.length - 1 ? b + fade : 1, fade };
  });
}

export function initGuide() {
  const sec = document.getElementById('guide');
  const world = sec.querySelector('.world');
  const rows = [...sec.querySelectorAll('.g-row')];
  const page = document.documentElement;
  const phone = matchMedia('(max-width: 1000px)'); // channels.css's own rule
  const WIN = ['--a', '--b', '--in', '--out', '--fade'];
  let wins = null; // the rows' windows while a phone shows one row at a time

  // Each row's travel, against the page's visible width (a classic scrollbar is not part of it). The row's width
  // is rounded up, not to the nearest pixel as scrollWidth is, so its last block stops a full padding from the edge.
  // On a phone a row off the stage is shrunk to nothing, so its width is read from the layout, not from its box.
  // There, the rows' windows from their travels and the channel's pinned span. On a laptop the row's own box is not
  // trusted either: WebKit sizes the max-content strip from its blocks' widths before their max-width, so the box is
  // far wider than the blocks; the width is where its last block ends, plus the row's right padding.
  const width = (row) => {
    if (phone.matches) return parseFloat(getComputedStyle(row).width);
    const left = row.getBoundingClientRect().left, end = row.lastElementChild.getBoundingClientRect().right;
    return end - left + parseFloat(getComputedStyle(row).paddingRight);
  };
  const measure = () => {
    const travels = rows.map((row) => travel(Math.ceil(width(row)), page.clientWidth));
    rows.forEach((row, i) => {
      if (state.motion) row.style.setProperty('--over', travels[i]);
      else row.style.removeProperty('--over');
    });
    const stage = sec.querySelector('.stage').offsetHeight, span = sec.offsetHeight - stage;
    // The changes and the rest are scroll, which the page stretches by --pull (station.css), so they are too.
    const pull = parseFloat(getComputedStyle(page).getPropertyValue('--pull'));
    wins = state.motion && phone.matches && span > 0 ? rowWindows(travels, span, stage * pull) : null;
    rows.forEach((row, i) => {
      if (!wins) return WIN.forEach((k) => row.style.removeProperty(k));
      // The first row is in from before the start and the last stays in past the end: neither fades there.
      const w = wins[i], fadeIn = i ? w.from : -1, fadeOut = i < rows.length - 1 ? w.to : 2;
      [w.a, w.b, fadeIn, fadeOut, w.fade].forEach((v, k) => row.style.setProperty(WIN[k], v.toFixed(5)));
    });
  };
  on('measure', measure);
  // A row's width also changes when the fonts arrive and with the language, which emit no `measure`.
  const watch = new ResizeObserver(measure);
  rows.forEach((row) => watch.observe(row));
  measure();

  import('./driver.js').then(({ sectionTop, scrollSpan, progressOf }) => {
    sec.addEventListener('focusin', (e) => {
      const el = e.target;
      // Only keyboard focus moves the page: a click on a block the visitor can see moves nothing.
      if (!state.motion || !el.matches('.g-b summary') || !el.matches(':focus-visible')) return;
      const span = scrollSpan(CHANNEL);
      if (!span) return;
      const top = sectionTop(CHANNEL);
      const row = el.closest('.g-row'), block = el.closest('.g-b');
      const over = parseFloat(row.style.getPropertyValue('--over')) || 0;
      const win = wins && wins[rows.indexOf(row)];
      // Where the block sits at the start of the slide. On a wide window: the rendered place, plus what its row has
      // slid. On a phone the row may be off the stage (faded and shrunk to nothing), so from the layout instead.
      let left, right;
      if (win) {
        left = world.getBoundingClientRect().left + row.offsetLeft + block.offsetLeft;
        right = left + block.offsetWidth;
      } else {
        const shift = slideAt(progressOf(CHANNEL)) * over;
        const b = block.getBoundingClientRect();
        left = b.left + shift;
        right = b.right + shift;
      }
      // Arriving from the channel before or after, the guide is taken up at the start or the end of the slide.
      const now = (scrollY - top) / span;
      const from = now < 0 ? SLIDE[0] : Math.min(now, 1);
      const pad = getComputedStyle(row);
      const room = [parseFloat(pad.paddingLeft) + SLACK, page.clientWidth - parseFloat(pad.paddingRight) - SLACK];
      const p = revealAt(from, left, right, over, ...room, win && [win.a, win.b]);
      const y = top + p * span;
      if (Math.abs(y - scrollY) >= 1) scrollTo({ top: y, behavior: 'instant' });
    });
  });
}
