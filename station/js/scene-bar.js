// Channel 3: the bar in glass. The shelf, the two pours and the drink are a film rendered ahead in Blender, one file a
// frame in station/bar/. This module draws the frame for the scroll position on a canvas in the drawing's place, so
// nothing moves by itself. While the film is on, the section has the class .film: bar.css then hides the drawing's
// shapes and keeps its words and its scan line. Without it (motion off, Save-Data, a failed or
// unfinished load) the flat drawing stays as it is.
// Imports nothing that touches the page on load, so node can test the timeline.
import { clamp, mix } from './maths.js';
import { state, on } from './state.js';

const CHANNEL = 3;
const WIDTH = 1360, HEIGHT = 745;
const AT_ONCE = 6;
const AROUND = 4;
const PENDING = 4;

// The film's timeline as [progress, frame]: the light sweeps the shelf (.14 to .40), the rye crosses (.43 to .52) and
// pours (to .66), the bottles change places (to .74), the vermouth pours (to .82) and goes back (to .862), the cherry
// drops and settles (to .92). Frames are spent where things move, so the steps between them are uneven.
export const STOPS = [[0, 0], [0.14, 2], [0.40, 14], [0.43, 15], [0.52, 34], [0.66, 43], [0.74, 66], [0.82, 73], [0.862, 86], [0.92, 94], [1, 96]];
export const FRAMES = STOPS.at(-1)[1] + 1;
// The frames in which something is in the air: the rye over, the change of bottles, the vermouth back and the cherry.
export const FLIGHTS = [[15, 34], [43, 66], [73, 94]];
export const COARSE = 8;
export const frameFile = (f) => `station/bar/${String(f).padStart(3, '0')}.webp`;

// Where in the film progress p is, in frames: 25.4 is four tenths of the way from frame 25 to 26.
export const frameAt = (p) => {
  const q = clamp(p);
  const i = Math.max(1, STOPS.findIndex(([at]) => q <= at));
  const [p0, f0] = STOPS[i - 1], [p1, f1] = STOPS[i];
  return mix(f0, f1, (q - p0) / (p1 - p0));
};

// The loaded frame nearest to a position, or -1. `has` tells whether a frame is loaded.
export const nearest = (at, has) => {
  let best = -1;
  for (let f = 0; f < FRAMES; f++) if (has(f) && (best < 0 || Math.abs(f - at) < Math.abs(best - at))) best = f;
  return best;
};

// What to draw at a position, as [frame, share] pairs that add up to 1. While the light and the levels change it is a mix
// of the two neighbours. While a bottle or the cherry is in the air it is the nearer one alone: a mix would show
// it twice. While a neighbour is missing it is the nearest frame there is.
export const blend = (at, has) => {
  const a = Math.floor(at), b = Math.ceil(at);
  const flying = FLIGHTS.some(([from, to]) => at > from && at < to);
  if (a !== b && !flying && has(a) && has(b)) return [[a, b - at], [b, at - a]];
  const f = nearest(at, has);
  return f < 0 ? [] : [[f, 1]];
};

// The next frame to load, or -1: first every eighth, so the whole film is there roughly, then the one nearest to the
// visitor. `left` tells whether a frame has still to be asked for.
export const nextFrame = (at, left) => {
  for (let f = 0; f < FRAMES; f += COARSE) if (left(f)) return f;
  return nearest(at, left);
};

// The frames held decoded at a position: the rough film, and those around the visitor. A decoded frame takes 4 MB, all
// of them nearly 400, which a phone may answer by closing the page. The nearest comes first, so it is decoded first.
export const held = (at) => Array.from({ length: FRAMES }, (_, f) => f).filter((f) => f % COARSE === 0 || Math.abs(f - at) <= AROUND)
  .sort((a, b) => Math.abs(a - at) - Math.abs(b - at));

export function initBar() {
  const sec = document.getElementById('cocktailsteps');
  const cv = sec.querySelector('.c-film');
  const cx = cv.getContext('2d');
  const files = []; // the loaded frames, as they came
  const pics = new Map(); // the decoded ones; null while the browser decodes it, which it does off the main thread
  const asked = new Set();
  let loading = 0, decoding = 0, failed = false;
  // The driver's last progress for this channel. It resets to 0 when motion turns off, as the driver's does.
  let p = 0;

  const has = (f) => Boolean(pics.get(f));
  const near = () => allowed() && Math.abs(state.channel - CHANNEL) <= 1;
  const allowed = () => state.motion && !failed && !navigator.connection?.saveData;

  const load = () => {
    while (loading < AT_ONCE && !failed) {
      const f = nextFrame(frameAt(p), (n) => !asked.has(n));
      if (f < 0) return;
      asked.add(f);
      loading++;
      fetch(frameFile(f)).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((file) => { files[f] = file; }).catch(() => lost(f)).then(() => {
        loading--;
        sync();
      });
    }
  };

  // Without the rough film there is none; a later frame that fails is only a coarser step.
  const lost = (f) => { if (f % COARSE === 0) failed = true; };

  // Holds the frames for where the visitor is, and gives the others back.
  const hold = () => {
    const wanted = new Set(near() ? held(frameAt(p)) : []);
    for (const [f, pic] of pics) {
      if (!pic || wanted.has(f)) continue;
      pic.close();
      pics.delete(f);
    }
    // A few at a time: a fast scroll would queue frames it has already passed. Each one done asks again for what is wanted.
    for (const f of wanted) {
      if (decoding === PENDING) return;
      if (!files[f] || pics.has(f)) continue;
      pics.set(f, null);
      decoding++;
      createImageBitmap(files[f]).then((pic) => pics.set(f, pic), () => {
        delete files[f];
        pics.delete(f);
        lost(f);
      }).then(() => {
        decoding--;
        sync();
      });
    }
  };

  const draw = () => {
    if (!cv.width) return;
    cx.clearRect(0, 0, cv.width, cv.height);
    // The frames are see-through, so their shares are added up: the usual way would leave the first one showing.
    cx.globalCompositeOperation = 'lighter';
    for (const [f, share] of blend(frameAt(p), has)) {
      cx.globalAlpha = share;
      cx.drawImage(pics.get(f), 0, 0, cv.width, cv.height);
    }
  };

  // The canvas holds pixels only while the channel is current or next to it, and never more than a frame has.
  const size = () => {
    const w = sec.classList.contains('film') ? Math.min(WIDTH, Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1))) : 0;
    if (w !== cv.width) {
      cv.width = w;
      cv.height = Math.round(w * HEIGHT / WIDTH);
    }
  };

  const sync = () => {
    // Not before the page itself is loaded: the film would hold up its load event, and what waits for that.
    if (document.readyState === 'complete' && near()) load();
    hold();
    let rough = true;
    for (let f = 0; f < FRAMES; f += COARSE) rough &&= has(f);
    // The film never starts under a visitor's eyes on a frame that is not the one for where they are. Far away its frames
    // are given back, so there the drawing stands until they are decoded again.
    const film = sec.classList.contains('film');
    sec.classList.toggle('film', near() && (film || (rough && has(Math.round(frameAt(p))))));
    size();
    draw();
  };

  on('progress', (n, v) => {
    if (n !== CHANNEL) return;
    p = v;
    hold();
    draw();
  });
  on('channel', sync);
  on('measure', sync);
  on('motion', (isOn) => {
    if (!isOn) p = 0;
    sync();
  });
  addEventListener('load', sync);
}
