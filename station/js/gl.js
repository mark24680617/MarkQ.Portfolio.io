// SPIKE (throwaway): real-time 3D for channel 0's wall and channel 2's road. One WebGL canvas, moved into the
// stage that is on screen, drawn only when something changed. Loaded after the page; without it the flat scenes stay.
import { state, on, emit } from './state.js';
import { mix, clamp } from './maths.js';
import { makeWall } from './gl-wall.js';
import { makeRoad } from './gl-road.js';

export const gl = { wall: null, road: null };
const rad = Math.PI / 180;
let T, renderer, canvas, host = null, W = 0, H = 0, again = null, busy = 0;
const look = { x: 0, y: 0, tx: 0, ty: 0, on: false };

// Put the camera so that `target` lands on the screen point (sx, sy) with `s` px to a unit there.
export function aim(cam, { target, yaw, pitch, s, sx, sy }) {
  const dist = H / (2 * Math.tan(cam.fov * rad / 2) * s);
  cam.position.set(target.x + dist * Math.sin(yaw) * Math.cos(pitch), target.y + dist * Math.sin(pitch), target.z + dist * Math.cos(yaw) * Math.cos(pitch));
  cam.lookAt(target.x, target.y, target.z);
  cam.aspect = W / H;
  cam.near = Math.max(.1, dist - 14); cam.far = dist + 40;
  cam.setViewOffset(W, H, W / 2 - sx, H / 2 - sy, W, H); // updates the projection
  cam.updateMatrixWorld();
}
export const project = (cam, v) => { v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };

// A room of soft boxes for the plastics to reflect: [x, y, z, w, h, d, light] each.
function room(wall, boxes) {
  const s = new T.Scene();
  const add = (g, c, k, side) => { const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) }); if (side) m.side = side; const o = new T.Mesh(g, m); s.add(o); return o; };
  add(new T.BoxGeometry(20, 14, 20), wall[0], wall[1], T.BackSide);
  boxes.forEach(([x, y, z, w, h, d, k, c = '#ffffff']) => add(new T.BoxGeometry(w, h, d), c, k).position.set(x, y, z));
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture;
  p.dispose();
  return t;
}

function paint(el, view, cam) {
  if (host !== el) { host = el; el.prepend(canvas); }
  const t = performance.now();
  renderer.render(view, cam);
  busy = performance.now() - t;
  meter?.drew(busy, renderer.info.render);
}

function size() {
  const s = document.querySelector('.stage');
  W = s.clientWidth; H = s.offsetHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W, H);
}

// The pointer leans the view a little (a mouse only), eased, and stops drawing when it has settled.
function lean() {
  if (!look.on) return;
  look.x = mix(look.x, look.tx, .12); look.y = mix(look.y, look.ty, .12);
  if (Math.abs(look.x - look.tx) + Math.abs(look.y - look.ty) < .002) look.on = false;
  again?.();
  if (look.on) requestAnimationFrame(lean);
}

// ?fps shows how smoothly the page moves while it is scrolled: for the phone check.
let meter = null;
function initMeter() {
  if (!new URLSearchParams(location.search).has('fps')) return;
  const el = document.createElement('p'); el.className = 'gl-fps'; document.body.append(el);
  let prev = 0, moved = 0, gaps = [], cost = 0, info = '';
  addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });
  const tick = (now) => { if (now - moved < 150 && prev) gaps.push(now - prev); prev = now; if (gaps.length > 240) gaps.shift(); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  setInterval(() => {
    const g = [...gaps].sort((a, b) => a - b); if (!g.length) return;
    el.textContent = `${Math.round(1000 / (g.reduce((a, b) => a + b, 0) / g.length))} fps · slow ${Math.round(g.filter((v) => v > 25).length / g.length * 100)}% · worst ${Math.round(g[g.length - 1])} ms · 3D ${cost.toFixed(1)} ms ${info}`;
  }, 500);
  meter = { drew: (ms, i) => { cost = Math.max(ms, cost * .97); info = `· ${i.calls} draws`; } };
}

export async function bootGl() {
  initMeter();
  if (!state.motion || navigator.connection?.saveData) return;
  const test = document.createElement('canvas').getContext('webgl2');
  if (!test) return;
  test.getExtension('WEBGL_lose_context')?.loseContext();
  T = await import('../vendor/three.js');
  const load = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const [wall, road] = await Promise.all(['wall', 'road'].map((n) => load.loadAsync(`station/models/${n}.glb`)));
  canvas = document.createElement('canvas');
  canvas.className = 'gl'; canvas.setAttribute('aria-hidden', 'true');
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const kit = { T, aim, project, paint, size: () => [W, H], look, narrow: matchMedia('(max-width: 1000px)'), keep: (fn) => { again = fn; }, rad, clamp, mix };
  size();
  gl.wall = makeWall(kit, wall.scene, room(['#0d0d12', 1], [[-6, 5, 6, 6, 3, .2, 13], [7, 2, 5, .3, 6, 3, 7, '#cfe0ff'], [0, 6.6, 0, 12, .2, 5, 9], [0, 0, 9.6, 5, .5, .2, 5]]));
  gl.road = makeRoad(kit, road.scene, room(['#ffffff', .62], [[0, 6.8, 0, 14, .2, 14, 1.8], [-9, 3, 5, .3, 5, 7, 5], [6, 3, 9, 6, 3, .3, 2.4]]));
  document.documentElement.classList.add('gl-on');
  on('measure', size);
  // `measure` listeners run in the order they were wired; the scenes were wired first, so draw them again.
  on('measure', () => again?.());
  on('motion', (v) => document.documentElement.classList.toggle('gl-on', v));
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', (e) => {
    look.tx = clamp(e.clientX / innerWidth * 2 - 1, -1, 1); look.ty = clamp(e.clientY / innerHeight * 2 - 1, -1, 1);
    if (!look.on && again) { look.on = true; requestAnimationFrame(lean); }
  }, { passive: true });
  emit('measure');
}
