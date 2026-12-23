// The station's furniture: the parts that follow the current channel everywhere. The subtitle, the rail
// marker, the Next bumper, the tab's title and icon, the Pacific-time clock, the number keys, the optional
// static sound and burst, and the Channels list.
import { jump, progressOf } from './driver.js';
import { staticAllowed } from './maths.js';
import { state, on, emit } from './state.js';
import { s, channelName } from './strings.js';

// Degrees of the hour, minute and second hands for a clock showing h:m:sec.
export const handAngles = (h, m, sec) => [(h % 12) * 30 + m / 2, m * 6 + sec / 10, sec * 6];

// The furniture's own bumper rule: channel n at progress p is nearly over, so name channel n + 1. Else 0.
export const nextChannel = (n, p) => (n >= 1 && n <= 6 && p > 0.88 ? n + 1 : 0);

const $ = (id) => document.getElementById(id);
const railLink = (n) => document.querySelector(`nav.rail a[data-go="${n}"]`);
const isSeam = (n, prev) => (n === 0 && prev === 1) || (n === 1 && prev === 0);

// The Next bumper has two owners. By default the furniture's own rule decides: channels 1 to 6, progress
// over 0.88, label `next` (see `nextChannel`). An outside owner, Task 16's player, calls
// `showNext(n, labelKey)` to show channel n with the string `labelKey` (or hide the bumper with n = 0);
// that call TAKES the bumper, and the own rule stays off until `releaseNext()` gives it back and the own
// rule decides again at once. With motion off the bumper is hidden, whoever holds it. Both may be called on
// every frame: nothing touches the DOM while the number and the label key are unchanged.
let held = false, wantN = 0, wantKey = 'next', shown = { n: 0, key: '' };

export function showNext(n, labelKey = 'next') {
  held = true;
  wantN = n;
  wantKey = labelKey;
  paintNext(false);
}

export function releaseNext() {
  held = false;
  refreshNext();
}

function refreshNext() {
  if (held) return;
  wantN = nextChannel(state.channel, progressOf(state.channel));
  wantKey = 'next';
  paintNext(false);
}

// Writes the bumper. `force` repaints the texts even when nothing else changed (a language change).
function paintNext(force) {
  const n = state.motion ? wantN : 0;
  if (!force && n === shown.n && (!n || wantKey === shown.key)) return;
  shown = { n, key: wantKey };
  const el = $('next');
  el.hidden = !n;
  if (!n) return;
  const link = railLink(n);
  el.dataset.go = n;
  el.href = link.getAttribute('href');
  el.style.setProperty('--c', link.style.getPropertyValue('--c'));
  el.style.setProperty('--ink', link.style.getPropertyValue('--ink'));
  el.children[0].textContent = n;
  el.children[1].textContent = s(wantKey);
  el.children[2].textContent = channelName(n);
}

// The subtitle track and the rail's marker.
function paintChannel(n) {
  const sub = $('sub');
  sub.textContent = n ? s(`sub.${n}`) : '';
  sub.hidden = !n;
  document.querySelectorAll('nav.rail a').forEach((a) => {
    if (Number(a.dataset.go) === n) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}

// The tab: "3 CocktailSteps, Mark Qiu" and the channel's number on its colour, or the page's own title
// and the static test card. The engine rewrites the title on each language change, so on channel 0 the
// title is already the right one; `home` keeps it for when the visitor comes back to channel 0.
function tab() {
  let home = document.title;
  const icon = document.querySelector('link[rel="icon"]');
  const still = icon.getAttribute('href');
  const stillType = icon.type;
  return (n, reread) => {
    if (reread) home = document.title;
    document.title = n ? s('title.ch', { n, name: channelName(n) }) : home;
    if (!n) {
      icon.type = stillType;
      icon.href = still;
      return;
    }
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    // Kept in memory, not on the GPU: toDataURL then reads no pixels back from the GPU, which made the change of
    // channel wait for it (up to 280 ms while the GPU was busy).
    const x = c.getContext('2d', { willReadFrequently: true });
    const link = railLink(n);
    x.fillStyle = link.style.getPropertyValue('--c');
    x.fillRect(0, 0, 32, 32);
    x.fillStyle = link.style.getPropertyValue('--ink');
    x.font = '900 25px "Arial Black", sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(n, 16, 18);
    icon.type = 'image/png';
    icon.href = c.toDataURL();
  };
}

// Pacific time, as text and as the three hands of the wall clock. Runs only while motion is on.
function clock() {
  const text = $('clock');
  const hands = ['hh', 'hm', 'hs'].map($);
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  let timer = 0;
  // Each tick schedules the next one for the start of the next second, so the text never lags the clock.
  const tick = () => {
    const now = fmt.format(new Date());
    const [h, m, sec] = now.split(':').map(Number);
    text.textContent = now;
    handAngles(h, m, sec).forEach((deg, k) => hands[k].setAttribute('transform', `rotate(${deg} 50 50)`));
    timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  };
  return (running) => {
    const el = document.querySelector('p.clock');
    el.hidden = !running;
    el.classList.add('switched'); // station.css keeps the place of a clock not yet switched
    clearTimeout(timer);
    if (running) tick();
  };
}

// Short static for a channel change. The AudioContext is made on the button's click, never before.
function sound() {
  const btn = $('snd');
  let ac = null;
  const hiss = () => {
    const len = Math.floor(ac.sampleRate * 0.2);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(), band = ac.createBiquadFilter(), gain = ac.createGain();
    src.buffer = buf;
    band.type = 'bandpass';
    band.frequency.value = 2600;
    band.Q.value = 0.6;
    gain.gain.value = 0.06;
    src.connect(band).connect(gain).connect(ac.destination);
    src.start();
  };
  // The guitar's chord, G major from the sixth string up: each string a burst of noise that a short echo of itself
  // smooths into a note (Karplus and Strong), one after another as a thumb runs over them.
  const strum = () => [98, 123.47, 146.83, 196, 246.94, 392].forEach((hz, i) => {
    const rate = ac.sampleRate, len = Math.floor(rate * 1.8), lag = Math.round(rate / hz);
    const buf = ac.createBuffer(1, len, rate), d = buf.getChannelData(0);
    for (let k = 0; k < len; k++) d[k] = k < lag ? Math.random() * 2 - 1 : (d[k - lag] + d[k - lag + 1]) * 0.4985;
    const src = ac.createBufferSource(), gain = ac.createGain();
    src.buffer = buf;
    gain.gain.setValueAtTime(0.09, ac.currentTime);
    gain.gain.linearRampToValueAtTime(0, ac.currentTime + 1.8 + i * 0.034);
    src.connect(gain).connect(ac.destination);
    src.start(ac.currentTime + i * 0.034);
  });
  btn.addEventListener('click', () => {
    const next = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(next));
    if (!next) return;
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
  });
  // Only while the button is shown (station.css takes it away at 1000 px and under), so the sound never plays
  // where the visitor has no button to stop it; the button keeps its state for when it comes back.
  const allowed = () => ac && btn.getAttribute('aria-pressed') === 'true' && btn.getClientRects().length;
  on('strum', () => { if (allowed()) strum(); });
  return () => { if (allowed()) hiss(); };
}

// A third of a second of visual static over the page. Made the first time it is needed.
function burst() {
  let box = null, ctx = null, img = null;
  return () => {
    if (!box) {
      box = document.createElement('div');
      box.className = 'burst';
      box.setAttribute('aria-hidden', 'true');
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 90;
      box.append(c);
      box.addEventListener('animationend', () => box.classList.remove('on'));
      document.body.append(box);
      ctx = c.getContext('2d');
      img = ctx.createImageData(c.width, c.height);
    }
    const t0 = performance.now();
    const noise = () => {
      for (let i = 0; i < img.data.length; i += 4) {
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.random() * 255;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      if (performance.now() - t0 < 300) requestAnimationFrame(noise);
    };
    noise();
    box.classList.remove('on');
    void box.offsetWidth;
    box.classList.add('on');
  };
}

function keys() {
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,dialog')) return;
    if (/^[0-7]$/.test(e.key)) {
      const n = Number(e.key);
      jump(n);
      history.replaceState(null, '', '#' + document.querySelector(`[data-ch="${n}"]`).id);
    } else if (/^(Arrow|Page|Home|End)/.test(e.key) || (e.key === ' ' && !e.target.closest('button,a'))) {
      emit('remote');
    }
  });
}

// #chb opens the list. A choice only has to close the dialog: the link's own click is routed to jump by
// main.js, and closing first lets the dialog hand focus back before jump moves it to the heading.
function channelsList() {
  const dlg = $('chd');
  $('chb').addEventListener('click', () => dlg.showModal());
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('a[data-go]') && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) dlg.close();
  });
}

// Wire in main.js before start(). Reads state.channel and state.motion now: a visitor who starts on
// channel 0, or with motion off, gets no first `channel` or `motion` event.
export function initFurniture() {
  const setTab = tab();
  const setClock = clock();
  const hiss = sound();
  const flash = burst();

  $('snd').hidden = false;
  $('chb').hidden = false;
  keys();
  channelsList();

  const channelNow = () => { paintChannel(state.channel); setTab(state.channel, false); refreshNext(); };
  channelNow();
  setClock(state.motion);

  // A change inside 400 ms of the last static changes the channel as before and shows no static.
  let lastStatic = -Infinity;
  on('channel', (n, prev) => {
    channelNow();
    if (isSeam(n, prev)) return;
    const now = performance.now();
    if (!staticAllowed(now, lastStatic)) return;
    lastStatic = now;
    hiss();
    if (state.motion) flash();
  });
  on('progress', (n) => { if (n === state.channel) refreshNext(); });
  on('motion', (isOn) => { setClock(isOn); refreshNext(); paintNext(false); });
  document.addEventListener('langchange', () => {
    paintChannel(state.channel);
    setTab(state.channel, true);
    paintNext(true);
  });
}
