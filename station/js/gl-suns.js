// Channel 4 in 3D: 10,000 points stand as the card's 4; as the card lifts they come apart and gather into a round sun
// that turns (gatherAt, the flat sun's own timing), and the gallery opens from its centre. While the card is up the
// canvas stands over it, on the stage; then it goes under the copy, into the scene, in the same place.
import { clamp, ease, mix } from './maths.js';
import { state } from './state.js';
import { SUN_POINTS } from './sunpoints.js';
import { gatherAt } from './scene-suns.js';

const VERTEX = `
  attribute vec3 four; attribute vec4 seed; attribute vec4 far;
  uniform vec4 uFour, uSun; uniform vec2 uTurn; uniform float uIn, uGather, uTime, uDot;
  varying vec3 vColor; varying float vLight;
  vec3 turnY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
  vec3 turnX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
  float soft(float t) { t = clamp(t, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  void main() {
    // position: the point's direction from the sun's centre. far.w: its distance, 1 on the surface, more in the corona.
    float late = seed.x, e4 = soft((uIn - late * 0.45) / 0.55), e = soft((uGather - late * 0.5) / 0.5);
    vec3 four3 = uFour.xyz + turnX(turnY(four, uTurn.x), uTurn.y) * uFour.w;
    vec3 start = mix(vec3(far.xy, far.z), four3, e4);
    float spin = uTime * 0.12 * (1.15 - 0.4 * abs(position.y));
    vec3 n = turnX(turnY(position, spin), 0.35);
    float grain = sin(position.x * 9.0 + seed.y * 2.0) * sin(position.y * 11.0) * sin(position.z * 8.0 + 1.7);
    float swell = 1.0 + 0.03 * sin(uTime * 1.7 + seed.y * 40.0);
    vec3 sun3 = uSun.xyz + n * far.w * swell * uSun.w;
    // Out in a swirl, then in: a curve through a point thrown outwards from the 4.
    vec3 thrown = mix(start, sun3, 0.4) + turnY(vec3(position.xy * 1.6, position.z * 2.6), uGather * 3.0) * (1.4 + seed.z * 2.2);
    vec3 at = mix(mix(start, thrown, e), mix(thrown, sun3, e), e);
    vec4 view = viewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * view;
    float facing = smoothstep(-0.55, 0.75, n.z);
    float onSun = mix(0.12, 1.0, facing) * (0.85 + 0.5 * grain) * (far.w > 1.02 ? 0.55 : 1.0);
    vLight = mix(mix(0.4, 1.0, e4) * (0.75 + 0.25 * sin(uTime * 2.0 + seed.y * 50.0)), onSun, e);
    vColor = mix(mix(vec3(0.85, 0.5, 0.17), vec3(0.96, 0.75, 0.38), seed.w), vec3(1.0, 0.93, 0.74), smoothstep(0.55, 1.0, seed.w + 0.35 * grain * e));
    gl_PointSize = uDot * (0.7 + seed.z * 0.7) * mix(1.0, 1.25, e) * cameraPosition.z / -view.z;
  }`;
const FRAGMENT = `
  varying vec3 vColor; varying float vLight;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.3, d) * vLight;
    gl_FragColor = vec4(vColor * a, a);
  }`;

export function makeSuns({ T, aim, size, look, narrow }) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(30, 1, 0.1, 200),
    N = SUN_POINTS;
  const sec = document.getElementById('ten-thousand-suns'),
    stage = sec.querySelector('.stage'),
    world = sec.querySelector('.world');
  const shot = sec.querySelector('.u-shot'),
    row = sec.querySelector('.ident .row'),
    ident = sec.querySelector('.ident');

  // The 4: points inside the letter as the station's own font draws it, 2.15 high as the other numbers are.
  const c = Object.assign(document.createElement('canvas'), { width: 260, height: 260 }),
    x = c.getContext('2d', { willReadFrequently: true });
  x.font = `900 220px ${getComputedStyle(ident.querySelector('.n')).fontFamily}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('4', 130, 130);
  const ink = [],
    { data } = x.getImageData(0, 0, 260, 260);
  for (let i = 0; i < 260 * 260; i++) if (data[i * 4 + 3] > 128) ink.push([i % 260, Math.floor(i / 260)]);
  const ys = ink.map((q) => q[1]),
    xs = ink.map((q) => q[0]),
    hi = Math.max(...ys),
    lo = Math.min(...ys),
    mid = (Math.max(...xs) + Math.min(...xs)) / 2,
    unit = 2.15 / (hi - lo);

  const dir = new Float32Array(N * 3),
    four = new Float32Array(N * 3),
    seed = new Float32Array(N * 4),
    far = new Float32Array(N * 4),
    rand = Math.random;
  for (let i = 0; i < N; i++) {
    const z = rand() * 2 - 1,
      a = rand() * Math.PI * 2,
      r = Math.sqrt(1 - z * z),
      [px, py] = ink[Math.floor(rand() * ink.length)];
    dir.set([r * Math.cos(a), z, r * Math.sin(a)], i * 3);
    four.set([(px + rand() - mid) * unit, ((hi + lo) / 2 - py - rand()) * unit, (rand() - 0.5) * 0.72], i * 3);
    seed.set([rand(), rand(), rand(), rand()], i * 4);
    far.set(
      [
        (rand() - 0.5) * 26,
        (rand() - 0.5) * 16,
        (rand() - 0.5) * 8,
        rand() < 0.35 ? rand() ** 0.5 * 0.9 : rand() < 0.88 ? 0.97 + rand() * 0.04 : 1 + rand() ** 2.5 * 0.5,
      ],
      i * 4,
    );
  }
  const g = new T.BufferGeometry();
  Object.entries({ position: [dir, 3], four: [four, 3], seed: [seed, 4], far: [far, 4] }).forEach(([k, [v, n]]) =>
    g.setAttribute(k, new T.BufferAttribute(v, n)),
  );
  const u = {
    uFour: { value: new T.Vector4() },
    uSun: { value: new T.Vector4() },
    uTurn: { value: { x: 0, y: 0 } },
    uIn: { value: 0 },
    uGather: { value: 0 },
    uTime: { value: 0 },
    uDot: { value: 1 },
  };
  const add = {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    premultipliedAlpha: true,
  };
  const points = new T.Points(
    g,
    new T.ShaderMaterial({ ...add, uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT }),
  );
  points.frustumCulled = false;
  // The light around it, and the solid heart that hides nothing but reads as a ball.
  const glow = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      ...add,
      uniforms: { uOn: { value: 0 } },
      vertexShader:
        'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vAt; uniform float uOn;
      void main() {
        float d = length(vAt) * 2.4, ball = smoothstep(1.0, 0.96, d) * (0.62 - 0.3 * d * d), halo = 0.42 * pow(clamp(1.0 - (d - 0.9) / 1.5, 0.0, 1.0), 2.6) * smoothstep(0.9, 1.05, d);
        float a = (ball + halo) * uOn; gl_FragColor = vec4(vec3(1.0, 0.66, 0.24) * a, a);
      }`,
    }),
  );
  scene.add(glow, points);
  const target = new T.Vector3();

  function draw({ a, k, p }) {
    const [W, H] = size(),
      phone = narrow.matches,
      s = H / 10,
      pad = parseFloat(getComputedStyle(ident).paddingLeft);
    // The 4 stands where the other numbers do; the sun where the flat one is: over the photo's middle, a little high.
    const top = phone ? 64 : 58,
      bottom = row.offsetTop - (phone ? 14 : 20),
      right = phone ? W - pad : W - 90;
    const f = Math.min((bottom - top) / 2.15, ((right - pad) * (phone ? 0.78 : 0.6)) / 2.6) * 0.94,
      wide = shot.offsetWidth,
      high = shot.offsetHeight;
    const at = (sx, sy, r, v) => v.set((sx - W / 2) / s, (H / 2 - sy) / s, 0, r / s);
    at(phone ? W / 2 : mix(pad, right, 0.6), (top + bottom) / 2, f, u.uFour.value);
    const R = Math.min(wide, high) * (phone ? 0.24 : 0.25);
    at(wide / 2, high * 0.44, R, u.uSun.value);
    const gather = gatherAt(p);
    u.uTurn.value.x = ((mix(-70, -18, ease(a)) + k * 40 + look.x * 9) * Math.PI) / 180;
    u.uTurn.value.y = ((mix(14, -8, ease(a)) - look.y * 5) * Math.PI) / 180;
    u.uIn.value = clamp((a - 0.15) / 0.75);
    u.uGather.value = gather;
    u.uTime.value = performance.now() / 1000;
    u.uDot.value = (Math.min(devicePixelRatio, 2) * f) / (phone ? 62 : 58); // the 4 is as dense at any size
    glow.position.set(u.uSun.value.x, u.uSun.value.y, 0);
    glow.scale.setScalar(u.uSun.value.w * 2.4);
    glow.material.uniforms.uOn.value = ease((gather - 0.35) / 0.65);
    aim(cam, { target, s, sx: W / 2, sy: H / 2 });
  }
  // It turns by itself while channel 4 is the current one.
  return {
    scene,
    cam,
    draw,
    host: ({ kind }) => (kind === 'number' ? stage : world),
    moving: () => state.channel === 4,
    keep: true,
  };
}
