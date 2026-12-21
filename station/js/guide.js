// Channel 5, the guide: with motion on each row of programme blocks slides left as the visitor scrolls, by
// as much as it is wider than the page (its travel, written as --over on the row; CSS moves it by --g, see
// channels.css), so every block comes on screen and the last one stops clear of the rail. A block whose
// Details control a keyboard visitor reaches while it is off screen sideways is brought on screen by moving
// the scroll position within the channel. With motion off the rows are the plain page's wrapping grid and
// nothing written here is left behind.
// Imports nothing that touches the page on load, so node can test the arithmetic: driver.js does touch it,
// so it is imported inside initGuide.
import { clamp } from './maths.js';
import { state, on } from './state.js';

const CHANNEL = 5;
// A block brought on screen ends this far from the right edge, clear of the rail, as the rows do at the end.
const RAIL = 64;
// And this much inside its room on either side: the scroll position is whole pixels and --p has four decimals,
// so the place the row is drawn at can differ from the one asked for by a pixel or so.
const SLACK = 2;

// How far the rows have slid, 0 to 1: still until p 0.12 (the ident has lifted by then), done by 0.92.
export const slideAt = (p) => clamp((p - 0.12) / 0.8);

// A row's travel: how far it is wider than the page.
export const travel = (rowWidth, pageWidth) => Math.max(0, rowWidth - pageWidth);

// The progress nearest to p at which a block spanning left..right at the start of the slide lies inside
// from..to, once its row has moved left by its own travel times slideAt. p itself when it already does, or
// when its row does not slide. A block wider than the room shows its start.
export function revealAt(p, left, right, over, from, to) {
  const g = slideAt(p);
  if (over <= 0 || (left - g * over >= from && right - g * over <= to)) return p;
  return 0.12 + 0.8 * clamp(clamp(g, (right - to) / over, (left - from) / over));
}

export function initGuide() {
  const sec = document.getElementById('guide');
  const rows = [...sec.querySelectorAll('.g-row')];
  const page = document.documentElement;

  // Each row's travel, against the page's visible width (a classic scrollbar is not part of it). The row's width
  // is rounded up, not to the nearest pixel as scrollWidth is, so its last block stops a full 64px from the edge.
  const measure = () => {
    for (const row of rows) {
      if (state.motion) row.style.setProperty('--over', travel(Math.ceil(row.getBoundingClientRect().width), page.clientWidth));
      else row.style.removeProperty('--over');
    }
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
      const row = el.closest('.g-row');
      const over = parseFloat(row.style.getPropertyValue('--over')) || 0;
      // Where the block sits at the start of the slide: the rendered place, plus what its row has slid.
      const shift = slideAt(progressOf(CHANNEL)) * over;
      const b = el.closest('.g-b').getBoundingClientRect();
      // Arriving from the channel before or after, the guide is taken up at the start or the end of the slide.
      const now = (scrollY - top) / span;
      const from = now < 0 ? 0.12 : Math.min(now, 1);
      const room = [parseFloat(getComputedStyle(row).paddingLeft) + SLACK, page.clientWidth - RAIL - SLACK];
      const p = revealAt(from, b.left + shift, b.right + shift, over, ...room);
      const y = top + p * span;
      if (Math.abs(y - scrollY) >= 1) scrollTo({ top: y, behavior: 'instant' });
    });
  });
}
