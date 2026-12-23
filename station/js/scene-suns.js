// Channel 4: ten thousand points gather into a sun as the visitor scrolls, then the gallery photo opens from
// the sun's centre. CSS draws the copy and the photo from --p (see channels.css); this module draws the
// canvas. How far the sun has gathered is a pure function of progress (gatherAt). Time adds only the drift,
// turn and shimmer of the points, so the frame loop runs only while motion is on and channel 4 is the
// current channel. With motion off the full sun is drawn once. It writes one class on the section, .copy-in,
// while the copy is in (p 0.3 on, motion on), so the copy takes clicks only once it can be seen; motion off
// takes it away. It also reveals the note ("made of 10,000 points") after the first draw.
// Imports nothing that touches the page on load, so node can test the timeline.
import { clamp, ease } from './maths.js';
import { state, on } from './state.js';
import { SUN_POINTS, makePoints } from './sunpoints.js';

const CHANNEL = 4;
const TONES = ['#FFEDB8', '#F5C56A', '#D8923A'];
// The time value of the one still picture: the points' drift, turn and shimmer, frozen.
const REST = 0;

// 0 until p 0.1, 1 from p 0.6.
export const gatherAt = (p) => clamp((p - 0.1) / 0.5);
// The copy fades in from p 0.3 (channels.css); until then a stray click must not reach its link or Details.
export const copyInAt = (p) => p >= 0.3;

export function initSuns() {
  const sec = document.getElementById('ten-thousand-suns');
  const cv = document.getElementById('suns');
  const cx = cv.getContext('2d');
  const note = document.querySelector('[data-i18n="suns.note"]');
  const pts = makePoints(SUN_POINTS);
  // The driver's last progress for this channel. It resets to 0 when motion turns off, as the driver's does.
  let p = 0;
  let frame = 0;

  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(cv.clientWidth * d);
    cv.height = Math.round(cv.clientHeight * d);
  };

  const draw = (g, t) => {
    const W = cv.width, H = cv.height;
    const mx = W * 0.5, my = H * 0.44, R = Math.min(W, H) * 0.21, px = W > 1600 ? 2.4 : 1.6;
    cx.globalCompositeOperation = 'source-over';
    cx.clearRect(0, 0, W, H);
    if (g > 0) {
      const glow = cx.createRadialGradient(mx, my, 0, mx, my, R * 1.9);
      glow.addColorStop(0, `rgba(255,214,130,${0.5 * g})`);
      glow.addColorStop(1, 'rgba(255,214,130,0)');
      cx.fillStyle = glow;
      cx.fillRect(mx - R * 2, my - R * 2, R * 4, R * 4);
    }
    cx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      cx.fillStyle = TONES[b];
      for (let i = b; i < SUN_POINTS; i += 3) {
        const o = i * 5, tw = pts[o + 4];
        const e = ease((g - tw * 0.5) / 0.5);
        const a = pts[o + 2] + t * 0.00012 * (1.3 - pts[o + 3]);
        const rr = R * pts[o + 3] * (1 + 0.05 * Math.sin(t * 0.002 + tw * 40));
        const sx = pts[o] * W + Math.sin(t * 0.0004 + tw * 30) * 9;
        const sy = pts[o + 1] * H + Math.cos(t * 0.0005 + tw * 20) * 9;
        cx.fillRect(sx + (mx + Math.cos(a) * rr - sx) * e, sy + (my + Math.sin(a) * rr - sy) * e, px, px);
      }
    }
    // Without script there is no sun, so the note starts hidden; it shows once the sun has been drawn.
    if (note && note.hidden) note.hidden = false;
  };

  // One picture: gathered by progress with motion on, the whole sun without it.
  const paint = (t = performance.now()) => !covered() && (state.motion ? draw(gatherAt(p), t) : draw(1, REST));

  // With the 3D sun in its place (gl-suns.js) the flat one rests.
  const covered = () => state.motion && sec.classList.contains('three');
  const running = () => state.motion && state.channel === CHANNEL && !covered();
  const loop = (t) => {
    paint(t);
    frame = running() ? requestAnimationFrame(loop) : 0;
  };
  // Starts or stops the loop to match the state; asks for no frame at any other time.
  const sync = () => {
    if (running() && !frame) frame = requestAnimationFrame(loop);
    else if (!running() && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  on('progress', (n, v) => {
    if (n !== CHANNEL) return;
    p = v;
    sec.classList.toggle('copy-in', copyInAt(p));
    // The loop paints the next frame itself; any other moment (channel 5 sliding in over the last of
    // channel 4, say) is painted here, so the picture always matches the progress.
    if (!frame) paint();
    sync();
  });
  on('channel', sync);
  on('motion', (isOn) => {
    if (!isOn) {
      p = 0;
      sec.classList.remove('copy-in');
    }
    sync();
    paint();
  });
  // A resize clears a canvas, so it is drawn again.
  on('measure', () => {
    size();
    paint();
    sync(); // the 3D sun may have gone (gl.js: drop)
  });
  size();
  paint();
  sync();
}
