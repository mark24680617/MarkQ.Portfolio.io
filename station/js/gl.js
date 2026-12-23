// The page's real-time 3D: the TV wall (channel 0), the numbers on the title cards, the road (2), the sun (4)
// and the guitar (7). One WebGL renderer and one canvas serve them all, because phones limit how many a page may
// hold: the canvas moves to the picture that is moving, and a picture it leaves on the screen stays as a still.
// Nothing here is needed to read the page. It loads after the page has (the library and the wall; the rest at the
// first scroll), a section changes from its flat picture to its 3D one while it is out of sight (.three on the
// section, .numbered for its title card), and without WebGL, with Save-Data, or when a part fails to load, the
// flat picture stays. It draws only when the scroll, the pointer or a clip changed something; only the sun turns
// by itself, while its channel is current.
import { state, on, emit } from './state.js';
import { clamp, mix } from './maths.js';
import { sight } from './driver.js';
import { liveAt, canSwap, LIFTED } from './gl-live.js';
import { useWall } from './scene-card.js';

const RAD = Math.PI / 180;
const narrow = matchMedia('(max-width: 1000px)'); // channels.css's own rule
const views = { number: [], scene: [] }; // the pictures in use, by channel
const waiting = []; // built, and waiting until their section is out of sight
const look = { x: 0, y: 0, tx: 0, ty: 0, on: false }; // where the mouse leans the view, -1 to 1
let T,
  renderer,
  canvas,
  live = null,
  W = 0,
  H = 0,
  spinning = 0,
  asked = false,
  more = null; // loads the rest of the pictures, at the first scroll with motion on

// Points the camera so that `target` lands on the screen point (sx, sy) with `s` px to a unit there.
function aim(cam, { target, yaw = 0, pitch = 0, s, sx, sy }) {
  const dist = H / (2 * Math.tan((cam.fov * RAD) / 2) * s);
  cam.position.set(
    target.x + dist * Math.sin(yaw) * Math.cos(pitch),
    target.y + dist * Math.sin(pitch),
    target.z + dist * Math.cos(yaw) * Math.cos(pitch),
  );
  cam.lookAt(target.x, target.y, target.z);
  cam.aspect = W / H;
  cam.near = Math.max(0.1, dist - 14);
  cam.far = dist + 40;
  cam.setViewOffset(W, H, W / 2 - sx, H / 2 - sy, W, H); // updates the projection too
  cam.updateMatrixWorld();
}

const project = (cam, v) => {
  v.project(cam);
  return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
};

// A room of soft boxes for the plastics to reflect: its walls, then [x, y, z, w, h, d, light, colour] each.
function room([color, light], boxes) {
  const scene = new T.Scene();
  const add = (w, h, d, c, k, side = 0) => {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side }),
    );
    scene.add(m);
    return m;
  };
  add(20, 14, 20, color, light, T.BackSide);
  boxes.forEach(([x, y, z, w, h, d, k, c = '#fff']) => add(w, h, d, c, k).position.set(x, y, z));
  const maker = new T.PMREMGenerator(renderer),
    { texture } = maker.fromScene(scene, 0.03);
  maker.dispose();
  return texture;
}

const paint = (v) => renderer.render(v.scene, v.cam);

function onScreen(el) {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight;
}

// The canvas is about to leave view v: what it shows stays behind as a still. Drawn again first, because a WebGL
// canvas may be read only in the task that drew it.
function freeze(v) {
  const host = canvas.parentNode;
  if (!v.keep || !host || !onScreen(host)) return;
  v.still ||= Object.assign(document.createElement('canvas'), { className: 'gl' });
  v.still.setAttribute('aria-hidden', 'true');
  v.still.width = canvas.width;
  v.still.height = canvas.height;
  v.still.style.cssText = canvas.style.cssText; // the live canvas's size on the page, which is the stage's and not its host's
  paint(v);
  v.still.getContext('2d').drawImage(canvas, 0, 0);
  host.prepend(v.still);
}

// Draws view v as `arg` has it, in the live canvas.
function show(v, arg) {
  if (live && live !== v) freeze(live);
  live = v;
  v.arg = arg;
  const host = v.host(arg);
  if (canvas.parentNode !== host) host.prepend(canvas);
  if (v.still) v.still.width = 0; // gives its memory back as well
  v.draw(arg);
  paint(v);
  if (!spinning && v.moving?.()) spinning = requestAnimationFrame(spin);
}

function spin() {
  spinning = 0;
  if (state.motion && live?.moving?.()) show(live, live.arg);
}

// Leaves view v on the screen as a still at progress p, unless it is there already or it is the live one's own.
function still(v, p, next) {
  if (v?.keep && v !== next && !(v.still?.width && v.arg.p === p)) show(v, { kind: 'scene', a: 1, k: 1, p });
}

// Something other than the scroll changed the picture. The card places its links on the sets, so it draws its own.
const again = () => {
  if (!state.motion || !live || !onScreen(canvas.parentNode)) return;
  if (live === views.scene[0]) emit('lean');
  else show(live, live.arg);
};

// After every frame of scroll: swap in what is ready and out of sight, then draw what is on.
function direct() {
  if (!state.motion || !renderer) return;
  const now = sight();
  if (more && now.y > 0) {
    more().catch(console.error);
    more = null;
  }
  for (const w of waiting.filter((v) => v.anytime || canSwap(now, v.n))) {
    waiting.splice(waiting.indexOf(w), 1);
    w.kinds.forEach((kind) => {
      views[kind][w.n] = w;
    });
    w.sec.classList.add(...w.kinds.map((kind) => (kind === 'scene' ? 'three' : 'numbered')));
    w.ready?.();
  }
  const at = liveAt(now, narrow.matches),
    v = views[at.kind][at.n];
  if (!v || !at.n) return; // the card draws the wall itself
  if (at.kind === 'number') {
    still(views.scene[at.n], LIFTED, v); // the scene this card lifts off
    if (at.a < 1) still(views.scene[at.n - 1], now.ps[at.n - 1], v); // the scene it comes in under
  }
  show(v, at);
}

function size() {
  const stage = document.querySelector('.stage');
  W = stage.clientWidth;
  H = stage.offsetHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W, H);
  Object.values(views)
    .flat()
    .forEach((v) => {
      if (v?.still) v.still.width = 0;
    });
}

// The mouse leans the view a little, eased; it stops drawing once it has settled.
function lean() {
  look.x = mix(look.x, look.tx, 0.12);
  look.y = mix(look.y, look.ty, 0.12);
  look.on = Math.abs(look.x - look.tx) + Math.abs(look.y - look.ty) > 0.002;
  again();
  if (look.on) requestAnimationFrame(lean);
}

// Back to the flat page, for good: the browser has taken the canvas away.
function drop() {
  renderer = live = more = null;
  waiting.length = 0;
  useWall(null);
  document.querySelectorAll('.three, .numbered').forEach((el) => el.classList.remove('three', 'numbered'));
  document.querySelectorAll('canvas.gl, .gl-tag, .gl-a, .gl-b, .g-room').forEach((el) => el.remove());
  emit('measure');
}

const model = async (loader, name) => (await loader.loadAsync(`station/models/${name}.glb`)).scene;

async function boot() {
  if (asked || !state.motion || navigator.connection?.saveData) return;
  asked = true;
  const test = document.createElement('canvas').getContext('webgl2');
  if (!test) return;
  test.getExtension('WEBGL_lose_context')?.loseContext();
  const [lib, { makeWall }] = await Promise.all([import('../vendor/three.js'), import('./gl-wall.js')]);
  T = lib;
  const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder),
    wall = await model(loader, 'wall');
  canvas = Object.assign(document.createElement('canvas'), { className: 'gl' });
  canvas.setAttribute('aria-hidden', 'true');
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NoToneMapping; // the station's own colours, as CSS has them
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.localClippingEnabled = true; // the drink in the 3
  canvas.addEventListener('webglcontextlost', drop);
  size();
  const kit = {
    T,
    aim,
    project,
    look,
    narrow,
    again,
    size: () => [W, H],
    repaint: (v) => {
      if (live === v) paint(v);
    },
  };
  // Compiled before it is first shown, so no frame of the scroll waits for it.
  const add = async (n, kinds, view) => {
    await renderer?.compileAsync(view.scene, view.cam);
    if (!renderer) return;
    waiting.push(Object.assign(view, { n, kinds, sec: document.querySelector(`[data-ch="${n}"]`) }));
    direct();
  };

  const night = room(
    ['#0d0d12', 1],
    [
      [-6, 5, 6, 6, 3, 0.2, 13],
      [7, 2, 5, 0.3, 6, 3, 7, '#cfe0ff'],
      [0, 6.6, 0, 12, 0.2, 5, 9],
      [0, 0, 9.6, 5, 0.5, 0.2, 5],
    ],
  );
  const view = makeWall(kit, wall, night);
  view.ready = () =>
    useWall((f) => {
      show(view, f);
      return view.places;
    });
  on('measure', () => {
    if (!renderer) return;
    size();
    direct();
    if (live === views.scene[0]) emit('lean'); // the card drew before the canvas had its new size
  });
  on('frame', direct);
  // While motion is off the canvases are hidden (gl.css); when it comes back the picture is drawn again.
  on('motion', (isOn) => {
    if (isOn) direct();
  });
  // The words beside a picture, and the tags on the road, take another room in the other language.
  document.addEventListener('langchange', again);
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener(
      'pointermove',
      (e) => {
        look.tx = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1);
        look.ty = clamp((e.clientY / innerHeight) * 2 - 1, -1, 1);
        if (!look.on && live && state.motion) {
          look.on = true;
          requestAnimationFrame(lean);
        }
      },
      { passive: true },
    );
  }
  await add(0, ['scene'], view);

  // The rest. Each part stands alone: one that fails leaves its section flat.
  more = async () => {
    const day = room(
      ['#ffffff', 0.62],
      [
        [0, 6.8, 0, 14, 0.2, 14, 1.8],
        [-9, 3, 5, 0.3, 5, 7, 5],
        [6, 3, 9, 6, 3, 0.3, 2.4],
      ],
    );
    const part = (file, name, build) =>
      Promise.all([import(file), name && model(loader, name)])
        .then(([m, src]) => renderer && build(m, src))
        .catch(console.error);
    await part('./gl-numbers.js', 'numerals', (m, src) =>
      Promise.all(m.makeNumbers(kit, src, day).map((v, i) => add([1, 2, 3, 5, 6][i], ['number'], v))),
    );
    await part('./gl-road.js', 'road', (m, src) => add(2, ['scene'], m.makeRoad(kit, src, day)));
    await part('./gl-suns.js', null, (m) => add(4, ['number', 'scene'], m.makeSuns(kit)));
    await part('./gl-guitar.js', 'guitar', (m, src) => add(7, ['scene'], m.makeGuitar(kit, src, day)));
  };
  direct();
}

export function initGl() {
  const later = () => (window.requestIdleCallback || setTimeout)(() => boot().catch(console.error));
  if (document.readyState === 'complete') later();
  else addEventListener('load', later);
  on('motion', (isOn) => {
    if (isOn && document.readyState === 'complete') later();
  });
}
