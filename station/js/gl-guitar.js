// Channel 7 in 3D: an acoustic guitar leaning on a 7 in the test card's stripes. Both turn in as the sign-off comes up
// the screen. The guitar is a button: strummed, its strings swing for a moment, and with Sound on it plays a chord
// (furniture.js has the sound).
import { clamp, ease, mix } from './maths.js';
import { emit } from './state.js';
import { s as text } from './strings.js';

const RAD = Math.PI / 180;
const RING = 1500; // how long the strings swing, in ms

export function makeGuitar({ T, aim, project, size, look, narrow, again }, src, env) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(26, 1, 0.1, 100),
    pair = new T.Group();
  const guitar = src.getObjectByName('guitar'),
    seven = src.getObjectByName('n7'),
    off = document.getElementById('say-hello');
  const lean = new T.Group();
  scene.environment = env;
  lean.add(guitar);
  pair.add(lean, seven);
  // The floor both stand on is y 0. The guitar's foot is 1.62 under its middle.
  seven.scale.setScalar(1.5);
  seven.position.set(1.3, seven.userData.h * 0.75, -0.75);
  guitar.position.y = 1.66;
  lean.position.set(-1.15, 0, 0.35);
  lean.rotation.set(-0.16, 0, -0.3);
  const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: 0.24 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const sun = new T.DirectionalLight('#fff3e0', 2.5);
  sun.position.set(-5, 9, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  src.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  scene.add(pair, floor, sun);

  // Six strings, each a thin strip in 14 parts, so it can swing.
  const ends = guitar.userData.strings,
    PARTS = 14;
  const strings = [0, 1, 2, 3, 4, 5].map((i) => {
    const g = new T.BufferGeometry(),
      index = [];
    g.setAttribute('position', new T.BufferAttribute(new Float32Array((PARTS + 1) * 6), 3));
    for (let k = 0; k < PARTS; k++) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    g.setIndex(index);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#f3ead6' }));
    m.frustumCulled = false;
    guitar.add(m);
    return { g, e: ends.slice(i * 6, i * 6 + 6), thick: 0.013 - i * 0.0012 };
  });
  let struck = -Infinity;
  const ringing = () => performance.now() - struck < RING;
  // Swings settle in RING ms; each string starts a little after the one before it.
  const setStrings = () =>
    strings.forEach(({ g, e, thick }, i) => {
      const t = (performance.now() - struck - i * 34) / 1000,
        live = ringing() && t > 0;
      const swing = live ? 0.045 * Math.exp(-3.2 * t) * Math.sin(t * (70 + i * 9)) : 0,
        v = g.attributes.position;
      for (let k = 0; k <= PARTS; k++) {
        const f = k / PARTS,
          x = mix(e[0], e[3], f) + swing * Math.sin(f * Math.PI),
          y = mix(e[1], e[4], f),
          z = mix(e[2], e[5], f);
        v.setXYZ(k * 2, x - thick, y, z);
        v.setXYZ(k * 2 + 1, x + thick, y, z);
      }
      v.needsUpdate = true;
    });

  // The room the pair stands in, laid out by gl.css, and the button over the guitar.
  const box = document.createElement('div'),
    button = document.createElement('button');
  box.className = 'g-room';
  button.type = 'button';
  const name = () => button.setAttribute('aria-label', text('off.strum'));
  name();
  document.addEventListener('langchange', name);
  button.addEventListener('click', () => {
    struck = performance.now();
    emit('strum');
    again();
  });
  box.append(button);

  const v = new T.Vector3(),
    target = new T.Vector3(0, 3, 0);
  function draw({ a }) {
    const [W, H] = size(),
      phone = narrow.matches,
      o = off.getBoundingClientRect(),
      r = box.getBoundingClientRect();
    const turn = ease(clamp((a - 0.2) / 0.8)),
      s = Math.min(r.height / 6.7, r.width / 5.4);
    pair.rotation.y = (mix(-74, phone ? -8 : -16, turn) + look.x * 7) * RAD;
    setStrings();
    // The canvas stands at the foot of the sign-off, one stage high.
    aim(cam, {
      target,
      pitch: (mix(16, 7, turn) - look.y * 3) * RAD,
      s,
      sx: r.left - o.left + r.width / 2,
      sy: r.top - (o.bottom - H) + r.height / 2,
    });
    pair.updateMatrixWorld(true);
    // The button lies over the guitar's body, whichever way that leans.
    const at = [-1.2, 1.2].flatMap((x) =>
      [-1.62, 1.36].map((y) => project(cam, v.set(x, y, 0.4).applyMatrix4(guitar.matrixWorld))),
    );
    const xs = at.map((q) => q[0]),
      ys = at.map((q) => q[1]),
      left = Math.min(...xs),
      top = Math.min(...ys);
    Object.assign(button.style, {
      left: `${left + o.left - r.left}px`,
      top: `${top + o.bottom - H - r.top}px`,
      width: `${Math.max(...xs) - left}px`,
      height: `${Math.max(...ys) - top}px`,
    });
  }
  return {
    scene,
    cam,
    draw,
    host: () => off,
    moving: ringing,
    ready: () => off.querySelector('.mid').append(box),
    // On the laptop station the room lies beside the words, so it can come in at any time; on the phone it moves them.
    get anytime() {
      return !narrow.matches;
    },
  };
}
