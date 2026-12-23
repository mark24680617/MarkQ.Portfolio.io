// Channel 0: scrolling turns the seven bars of the test card into a monitor wall, then takes channel 1
// to air. CSS draws the scene from what this writes: --m (card to wall) and --t (the take) on the card,
// each bar's own --m and box (--x --y --w --h), the classes .moving, .seen and .walled, .pvw, the preview
// light, and .held and .still on a bar that was hovered or focused when the card left rest. At progress 0, or
// with motion off, it leaves nothing behind.
import { layWall, onStage } from './wall.js';
import { clamp, ease, mix, askShown } from './maths.js';
import { state, on } from './state.js';
import { progressOf } from './driver.js';
import { channelName } from './strings.js';
import { syncVideo } from './video.js';

const BOX = ['--x', '--y', '--w', '--h'];

// The 3D wall (gl.js), once it is ready: it draws the bars as seven TV sets and says where each one's face is, so the
// links, numbers and labels stand on them. null: the flat wall.
let wall3d = null;
export const useWall = (draw) => { wall3d = draw; };

export function initCard() {
  const card = document.getElementById('test-card');
  const stage = card.querySelector('.stage');
  const bars = [...card.querySelectorAll('.bar')];
  const name = card.querySelector('.name');
  const clock = card.querySelector('.wclock');
  const video = card.querySelector('video');
  const ask = document.getElementById('ask0');
  const pv = document.getElementById('pv');
  const pvn = document.getElementById('pvn');
  const narrow = matchMedia('(max-width: 1000px)'), hover = matchMedia('(hover: hover)'); // station.css's own rules
  // start: where the bars stood when this move left rest; held: the bar that was hovered or focused then.
  // resting: the card has been drawn at rest since the last measure, so start can be read from the page.
  // seen: the first screen has been on screen. A page that loads on a later channel leaves the card moving at
  // progress 1, off screen; the wall's pictures (the monitors', and the clip's poster) wait until it is seen.
  let lay, strip = 0, head = 0, lit = -1, start = null, held = null, resting = false, seen = false;

  const put = (el, r) => r.forEach((v, k) => el.style.setProperty(BOX[k], v.toFixed(1)));
  const drop = (el, props) => props.forEach((k) => el.style.removeProperty(k));

  // The preview light on bar i (1 to 6, channels 2 to 7), or off with -1. The strip names the channel.
  const light = (i) => {
    if (i === lit) return;
    lit = i;
    bars.forEach((b, k) => b.classList.toggle('pvw', k === i));
    pv.hidden = i < 0;
    if (i > 0) pvn.textContent = `${i + 1} ${channelName(i + 1)}`;
  };

  const forget = () => {
    held?.classList.remove('held', 'still');
    start = held = null;
  };

  // The plain test card: no class, no inline value, no light, the form usable, the clip paused.
  const rest = () => {
    forget();
    resting = true;
    card.classList.remove('moving', 'seen', 'walled');
    drop(card, ['--m', '--t']);
    bars.forEach((b) => drop(b, ['--m', '--solid', '--label', '--hit', ...BOX]));
    drop(clock, BOX);
    ask.inert = false;
    light(-1);
    syncVideo(video, false);
  };

  const render = (p) => {
    if (!state.motion || p <= 0.004) return rest();
    // Leaving rest: start from where the bars stand now (a hovered or focused bar is wider than the others),
    // read once, before .moving takes them out of the row. A page that loads part-way down starts from lay.from.
    if (resting) {
      resting = false;
      const s = stage.getBoundingClientRect();
      start = bars.map((b) => {
        const r = b.getBoundingClientRect();
        return [r.left - s.left, r.top - s.top, r.width, r.height];
      });
      held = bars.find((b) => b.matches(':focus-visible') || (hover.matches && b.matches(':hover'))) || null;
      held?.classList.add('held');
    }
    const m = ease((p - 0.02) / 0.3), t = ease((p - 0.7) / 0.27);
    card.classList.add('moving');
    card.classList.toggle('seen', seen); // station.css gives the monitors their pictures on a .seen card
    if (seen) video.poster ||= video.dataset.poster; // not in the markup, so the first screen requests no picture
    card.classList.toggle('walled', m > 0.5);
    ask.inert = !askShown(m); // while it shows at half or more it takes taps; then none, and it leaves the Tab order
    card.style.setProperty('--m', m.toFixed(4));
    card.style.setProperty('--t', t.toFixed(4));
    // While the wall holds, the preview light walks along channels 2 to 7.
    light(m >= 1 && t < 0.02 ? 1 + Math.min(5, Math.floor(clamp((p - 0.34) / 0.34) * 6)) : -1);
    syncVideo(video, state.channel === 0 && m > 0.5 && p < 0.96);
    if (wall3d) {
      wall3d({ p, t, from: start || lay.from, strip, head, seen, lit }).forEach((o, i) => {
        // In the take channel 1's link grows to the whole stage, in its yellow. The others keep to the part of their set
        // that is on the stage; a set that has left it leaves its link at its place on the flat wall, where a Tab finds it
        // and a click does not.
        const part = i ? onStage(o.r, lay.full) : o.r;
        const r = i ? part || lay.wall[i] : o.r.map((v, k) => mix(v, lay.full[k], clamp((t - 0.75) * 5)));
        bars[i].style.setProperty('--m', o.m.toFixed(4));
        bars[i].style.setProperty('--solid', o.solid.toFixed(3)); // how much of the flat bar still covers the set
        bars[i].style.setProperty('--label', o.label.toFixed(3));
        bars[i].style.setProperty('--hit', part ? 'auto' : 'none');
        if (bars[i] === held) held.classList.toggle('still', !o.m); // its number keeps the resting look until it moves
        put(bars[i], r);
      });
      return;
    }
    bars.forEach((b, i) => {
      const mi = ease((p - 0.02 - i * 0.012) / 0.26); // each bar leaves a beat after the one before it
      let r = (start || lay.from)[i].map((v, k) => mix(v, lay.wall[i][k], mi));
      if (!i) r = r.map((v, k) => mix(v, lay.full[k], t)); // the take: channel 1 grows to the full screen
      b.style.setProperty('--m', mi.toFixed(4));
      if (b === held) b.classList.toggle('still', !mi); // its number keeps the resting look until it moves
      put(b, r);
    });
    if (lay.clock) put(clock, lay.clock);
  };

  // Sizes changed, or motion turned on or off (measure fires for both): lay the wall out again and redraw.
  // Phone or desktop is the page's own media rule, not the stage width, which leaves out a scrollbar.
  // A phone's plain card starts its bands under the controls (--keep-top) and gives the name its own row between
  // bands 3 and 4; the bands start around it.
  const measure = () => {
    const phone = narrow.matches;
    const css = getComputedStyle(card);
    strip = parseFloat(css.getPropertyValue('--strip'));
    const nameRow = phone ? parseFloat(getComputedStyle(name).height) : 0;
    head = phone ? parseFloat(css.getPropertyValue('--keep-top')) : 0;
    lay = layWall(stage.clientWidth, stage.clientHeight, strip, { phone, nameRow, head });
    forget(); // rects read at an older size
    resting = false;
    render(progressOf(0));
  };

  on('progress', (n, p) => { if (n === 0) render(p); });
  on('measure', measure);
  on('lean', () => render(progressOf(0))); // the mouse leaned the 3D wall
  const look = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    look.disconnect();
    seen = true;
    render(progressOf(0));
  });
  look.observe(card);
  // The engine translates the rail's names for channels 5 to 7; name the previewed channel again.
  document.addEventListener('langchange', () => {
    const i = lit;
    lit = -1;
    light(i);
  });
  measure();
}
