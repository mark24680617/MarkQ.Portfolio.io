// Channel 0: scrolling turns the seven bars of the test card into a monitor wall, then takes channel 1
// to air. CSS draws the scene from what this writes: --m (card to wall) and --t (the take) on the card,
// each bar's own --m and box (--x --y --w --h), the classes .moving and .walled, and .pvw, the
// preview light. A pure function of progress: at progress 0, or with motion off, it leaves nothing behind.
import { layWall } from './wall.js';
import { clamp, ease, mix } from './maths.js';
import { state, on } from './state.js';
import { progressOf } from './driver.js';
import { channelName } from './strings.js';
import { syncVideo } from './video.js';

const BOX = ['--x', '--y', '--w', '--h'];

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
  let lay, lit = -1;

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

  // The plain test card: no class, no inline value, no light, the form usable, the clip paused.
  const rest = () => {
    card.classList.remove('moving', 'walled');
    drop(card, ['--m', '--t']);
    bars.forEach((b) => drop(b, ['--m', ...BOX]));
    drop(clock, BOX);
    ask.inert = false;
    light(-1);
    syncVideo(video, false);
  };

  const render = (p) => {
    if (!state.motion || p <= 0.004) return rest();
    const m = ease((p - 0.02) / 0.3), t = ease((p - 0.7) / 0.27);
    card.classList.add('moving');
    video.poster ||= video.dataset.poster; // not in the markup, so the first screen requests no picture
    card.classList.toggle('walled', m > 0.5);
    ask.inert = true;
    card.style.setProperty('--m', m.toFixed(4));
    card.style.setProperty('--t', t.toFixed(4));
    bars.forEach((b, i) => {
      const mi = ease((p - 0.02 - i * 0.012) / 0.26); // each bar leaves a beat after the one before it
      let r = lay.from[i].map((v, k) => mix(v, lay.wall[i][k], mi));
      if (!i) r = r.map((v, k) => mix(v, lay.full[k], t)); // the take: channel 1 grows to the full screen
      b.style.setProperty('--m', mi.toFixed(4));
      put(b, r);
    });
    if (lay.clock) put(clock, lay.clock);
    // While the wall holds, the preview light walks along channels 2 to 7.
    light(m >= 1 && t < 0.02 ? 1 + Math.min(5, Math.floor(clamp((p - 0.34) / 0.34) * 6)) : -1);
    syncVideo(video, state.channel === 0 && m > 0.5 && p < 0.96);
  };

  // Sizes changed, or motion turned on or off (measure fires for both): lay the wall out again and redraw.
  const measure = () => {
    const W = stage.clientWidth, H = stage.clientHeight;
    const strip = parseFloat(getComputedStyle(card).getPropertyValue('--strip'));
    lay = layWall(W, H, strip);
    // A phone's plain card gives the name its own row between bands 3 and 4. Start the bands where
    // that row leaves them, so nothing jumps when the card starts to move.
    if (lay.phone) {
      const nh = parseFloat(getComputedStyle(name).height), bh = (H - strip - nh) / 7;
      lay.from = lay.from.map((_, i) => [0, i * bh + (i > 2 ? nh : 0), W, bh]);
    }
    render(progressOf(0));
  };

  on('progress', (n, p) => { if (n === 0) render(p); });
  on('measure', measure);
  // The engine translates the rail's names for channels 5 to 7; name the previewed channel again.
  document.addEventListener('langchange', () => {
    const i = lit;
    lit = -1;
    light(i);
  });
  measure();
}
