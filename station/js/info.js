// The info cards of channels 1 to 5. On the plain page each is an ordinary expandable section. With motion on
// every stage pins and clips and the cards' ancestors move (the guide's rows slide, channel 4's copy rises),
// so an open card's body is shown in the top layer instead: a manual popover laid over the stage, on the side
// of the screen away from its Details control, with the item's name and a Close button on top. The details
// element stays the disclosure, and name="info" lets the browser keep one card open at a time. Escape, Close,
// a click outside, keyboard focus moving out, a change of channel and motion turning off each close it.
// With motion off everything written here is taken away. Without the Popover API the cards open in place.
// Imports nothing that touches the page on load, so node can test the arithmetic.
import { state, on } from './state.js';
import { s } from './strings.js';

// The panel takes the side of the screen away from the card's Details control, so the control stays in sight.
export const dockSide = (left, right, width) => ((left + right) / 2 <= width / 2 ? 'end' : 'start');

export function initInfo() {
  if (typeof HTMLElement.prototype.showPopover !== 'function') return;
  const cards = [...document.querySelectorAll('details.info')];
  const body = (card) => card.querySelector('.info-body');
  const control = (card) => card.querySelector('summary');
  let armed = false, open = null;

  const overlap = (a, b) => {
    const r = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    return Math.min(r.right, q.right) > Math.max(r.left, q.left) && Math.min(r.bottom, q.bottom) > Math.max(r.top, q.top);
  };

  // The name, copied from the summary (the engine translates that one), and the button's label.
  const paint = () => {
    if (!armed) return;
    for (const card of cards) {
      body(card).querySelector('.info-name').textContent = control(card).querySelector('.vh').textContent;
      body(card).querySelector('.info-x').textContent = s('tx.close');
    }
  };

  const show = (card) => {
    if (open && open !== card) close(open, false); // the browser does it too, where it knows details[name]
    open = card;
    const panel = body(card), r = control(card).getBoundingClientRect();
    panel.dataset.side = dockSide(r.left, r.right, document.documentElement.clientWidth);
    if (!panel.matches(':popover-open')) panel.showPopover();
    // Where the panel has to cover its own control (a narrow window), focus goes into it instead of behind it.
    if (document.activeElement === control(card) && overlap(panel, control(card))) panel.querySelector('.info-x').focus();
  };

  const hide = (card) => {
    const panel = body(card);
    if (panel.matches(':popover-open')) panel.hidePopover();
    if (open === card) open = null;
  };

  const close = (card, refocus) => {
    hide(card);
    card.open = false;
    if (refocus) control(card).focus({ preventScroll: true });
  };

  const arm = () => {
    armed = true;
    for (const card of cards) {
      card.open = false;
      card.setAttribute('name', 'info');
      const panel = body(card), top = document.createElement('div'), name = document.createElement('p'), x = document.createElement('button');
      panel.setAttribute('popover', 'manual');
      top.className = 'info-top';
      name.className = 'info-name';
      x.className = 'info-x';
      x.type = 'button';
      top.append(name, x);
      panel.prepend(top);
    }
    paint();
  };

  // Motion off: focus inside the panel goes back to the card's summary, now in the plain page's flow.
  const disarm = () => {
    if (open) close(open, body(open).contains(document.activeElement));
    armed = false;
    for (const card of cards) {
      const panel = body(card);
      card.removeAttribute('name');
      panel.removeAttribute('popover');
      panel.removeAttribute('data-side');
      panel.querySelector('.info-top')?.remove();
    }
  };

  // The details' own toggle, after the browser has opened or closed it (including the one name="info" closed).
  document.addEventListener('toggle', (e) => {
    const card = e.target;
    if (!armed || !cards.includes(card)) return;
    if (card.open) show(card);
    else hide(card);
  }, true);

  document.addEventListener('keydown', (e) => {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      close(open, true);
    }
  });

  document.addEventListener('click', (e) => {
    if (open && e.target.closest('.info-x') && body(open).contains(e.target)) close(open, true);
  });

  // A press outside the panel closes it, except on the language switch, which translates the panel in place.
  // A press on the card's own summary is left to the summary, which closes it once.
  document.addEventListener('pointerdown', (e) => {
    if (!open) return;
    const t = e.target;
    if (body(open).contains(t) || control(open).contains(t) || t.closest('.lang-toggle')) return;
    close(open, false);
  }, true);

  // Keyboard focus leaving the card closes it, and so does focus on its own summary where the panel covers it:
  // a focused element never sits hidden behind the panel.
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (!open || body(open).contains(t) || !t.matches(':focus-visible')) return;
    if (t === control(open) && !overlap(body(open), t)) return;
    close(open, false);
  });

  // A change of channel closes it without moving focus to its summary: the summary is in a channel the visitor
  // has left, and focusing it would bring the guide back (guide.js).
  on('channel', () => { if (open) close(open, false); });
  on('motion', (isOn) => { if (isOn && !armed) arm(); else if (!isOn && armed) disarm(); });
  document.addEventListener('langchange', paint);
  if (state.motion) arm();
}
