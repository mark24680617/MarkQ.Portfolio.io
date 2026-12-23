// Channel 0 in 3D: the seven bars turn over, one after another, and land as seven TV sets; the camera walks past them
// and goes into channel 1's screen. scene-card.js owns the timeline and the links; this draws the sets and, in
// `places`, says for each bar: r, where its set's face is on the screen; m, how far it has turned; solid, how much of
// the flat bar still covers it; label, how far its number and names show.
import { clamp, ease, mix } from './maths.js';

// Where each set stands on the laptop station: [x, y, z, yaw].
const LAPTOP = [
  [0, 1.65, 0, 0.03],
  [3.88, 0.68, 0.25, -0.1],
  [3.74, 2.01, 0.1, 0.05],
  [3.86, 3.25, 0, -0.07],
  [-3.92, 0.7, 0.35, 0.14],
  [-3.77, 2.04, 0.05, -0.05],
  [-3.87, 3.27, 0, 0.1],
];

export function makeWall({ T, aim, project, size, look, narrow, repaint }, src, env) {
  const RAD = Math.PI / 180;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(26, 1, 0.1, 100),
    front = new T.Group(),
    under = new T.Group();
  scene.environment = env;
  const sun = new T.DirectionalLight('#fff4e6', 1.5);
  sun.position.set(-5, 7, 9);
  scene.add(sun, front, under);
  under.scale.y = -1; // the shine on the studio floor
  const load = new T.TextureLoader();
  const dim = new Map(); // each material's twin for the shine, seen through
  const dimmed = (m) => {
    if (!dim.has(m)) {
      const c = m.clone();
      c.transparent = true;
      c.opacity = 0;
      dim.set(m, c);
    }
    return dim.get(m);
  };

  // The picture on a screen, cropped to fill it like object-fit: cover, `zoom` closer than that.
  const fit = (t, ratio, sw, sh, zoom = 1) => {
    const r = sw / sh,
      x = Math.min(1, r / ratio) / zoom,
      y = Math.min(1, ratio / r) / zoom;
    t.flipY = false;
    t.colorSpace = T.SRGBColorSpace;
    t.repeat.set(x, y);
    t.offset.set((1 - x) / 2, (1 - y) / 2);
    return t;
  };
  const drawn = (fn) => {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 272;
    fn(c.getContext('2d'));
    return new T.CanvasTexture(c);
  };
  const guide = (x) => {
    x.fillStyle = '#2EC4B6';
    x.fillRect(0, 0, 384, 272);
    [26, 104, 182].forEach((y, r) => {
      let a = -46 + r * 26;
      [104, 136, 112, 140].forEach((w) => {
        x.fillStyle = '#000';
        x.fillRect(a + 6, y + 6, w, 58);
        x.fillStyle = '#fff';
        x.fillRect(a, y, w, 58);
        x.strokeStyle = '#000';
        x.lineWidth = 4;
        x.strokeRect(a, y, w, 58);
        x.fillStyle = '#000';
        x.fillRect(a + 12, y + 15, w * 0.55, 9);
        x.fillStyle = '#999';
        x.fillRect(a + 12, y + 34, w * 0.7, 6);
        a += w + 18;
      });
    });
  };
  const bars = (x) =>
    ['#ECE658', '#C4321C', '#C69856', '#050407', '#2EC4B6', '#2B59E0', '#D9D7CF'].forEach((c, i) => {
      x.fillStyle = c;
      x.fillRect((i * 384) / 7, 0, 56, 272);
    });

  const video = document.querySelector('.b1 .feed');
  let clip = null; // the clip as a picture, from its first frame on; until then its poster
  const sets = [1, 2, 3, 4, 5, 6, 7].map((n) => {
    const o = src.getObjectByName('tv' + n),
      u = o.userData,
      scr = o.getObjectByName('scr' + n);
    const m = new T.MeshStandardMaterial({
      color: '#000',
      roughness: 0.12,
      emissive: '#fff',
      emissiveIntensity: 0,
      envMapIntensity: 0.55,
    });
    scr.material = m;
    const show = (t, ratio, zoom) => {
      m.emissiveMap = fit(t, ratio, u.sw, u.sh, zoom);
      m.needsUpdate = true;
      const d = dim.get(m);
      if (d) {
        d.emissiveMap = m.emissiveMap;
        d.needsUpdate = true;
      }
      repaint(view);
    };
    const lamp = new T.Mesh(
      new T.SphereGeometry(n === 1 ? 0.15 : 0.085, 20, 10),
      new T.MeshBasicMaterial({ color: '#2a2a2e' }),
    );
    lamp.position.set(u.w / 2 - (n === 1 ? 0.44 : 0.2), u.h / 2 + 0.01, -0.2);
    lamp.scale.y = 0.7;
    o.add(lamp);
    front.add(o);
    return { n, o, u, m, lamp, show, half: [u.w / 2, u.h / 2] };
  });
  const ant = src.getObjectByName('ant');
  const aerial = (i, k) => {
    const a = ant.clone();
    a.position.set(0, sets[i].half[1], -sets[i].u.d * 0.45);
    a.scale.setScalar(k);
    sets[i].o.add(a);
    return a;
  };
  const aerials = { phone: [aerial(0, 1.25)], laptop: [aerial(3, 1), aerial(6, 1)] };
  const twins = sets.map((s) => {
    const c = s.o.clone(true);
    c.traverse((k) => {
      if (k.isMesh) k.material = dimmed(k.material);
    });
    under.add(c);
    return c;
  });
  const pics = () => {
    const get = (f, i, ratio, zoom) => load.load(f, (t) => sets[i].show(t, ratio, zoom));
    load.load('station/img/wall-poster.webp', (t) => {
      if (!clip) sets[0].show(t, 16 / 9, 1.14);
    });
    get('station/img/shunlu.webp', 1, 4 / 3);
    get('station/img/cocktail.webp', 2, 4 / 3);
    get('station/img/suns.webp', 3, 4 / 3);
    get('station/img/prints/multnomah.webp', 5, 1);
    sets[4].show(drawn(guide), 384 / 272);
    sets[6].show(drawn(bars), 384 / 272);
  };
  // The clip on the big screen: each new frame of it asks for one drawing.
  // One request at a time: one left over when the clip paused answers when it plays again.
  let waiting = false;
  const follow = () => {
    if (waiting || video.paused) return;
    waiting = true;
    const next = () => {
      waiting = false;
      repaint(view);
      follow();
    };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(next);
    else requestAnimationFrame(next);
  };
  video.addEventListener('playing', () => {
    if (!clip) {
      clip = new T.VideoTexture(video);
      sets[0].show(clip, 16 / 9, 1.14);
    }
    repaint(view);
    follow();
  });

  // Where each set stands: [x, y, z, yaw, scale], and the room they take.
  const row = (ids, h, y) => {
    const w = ids.map((i) => (sets[i].u.w * h) / sets[i].u.h),
      all = w.reduce((a, b) => a + b + 0.05, -0.05);
    let x = -all / 2;
    return ids.map((i, k) => {
      const c = x + w[k] / 2;
      x += w[k] + 0.05;
      return [i, [c, y + h / 2, 0, (k - 1) * -0.05, h / sets[i].u.h]];
    });
  };
  const phoneSpots = [[0, 2.77 + 1.65, -0.1, 0, 1]];
  [...row([1, 2, 3], 1.36, 1.41), ...row([4, 5, 6], 1.4, 0)].forEach(([i, p]) => {
    phoneSpots[i] = p;
  });
  const v = new T.Vector3(),
    at = new T.Vector3(),
    target = new T.Vector3();
  let asked = false;

  function draw(f) {
    if (!asked && f.seen) {
      asked = true;
      pics();
    }
    const [W, H] = size(),
      phone = narrow.matches,
      spots = phone ? phoneSpots : LAPTOP,
      { p, t } = f;
    aerials.phone.forEach((a) => {
      a.visible = phone;
    });
    aerials.laptop.forEach((a) => {
      a.visible = !phone;
    });
    // The room for the sets, in px, and the scale that fills it.
    const box = phone ? [8, f.head + 4, W - 8, H - f.strip - 16] : [W * 0.03, 62, W - 74, H - f.strip - 18],
      need = phone ? [5.95, 7.0] : [10.6, 4.75];
    const s = Math.min((box[2] - box[0]) / need[0], (box[3] - box[1]) / need[1]) * (phone ? 1 : 0.97),
      sx = (box[0] + box[2]) / 2,
      sy = (box[1] + box[3]) / 2,
      ty = need[1] / 2 - 0.04;
    const mi = spots.map((_, i) => ease((p - 0.02 - i * 0.017) / 0.2)),
      m = mi[6];
    // The walk past the sets: out to the left, across to the right, then straight into the screen.
    const a1 = (phone ? 22 : 27) * RAD,
      a2 = (phone ? 16 : 17) * RAD,
      walk = -a1 * ease((p - 0.3) / 0.16) + (a1 + a2) * ease((p - 0.45) / 0.27);
    const calm = m * (1 - t),
      yaw = walk * (1 - t) + look.x * 5 * RAD * calm,
      pitch = (7 - look.y * 2.5) * RAD * calm;
    const u1 = sets[0].u,
      sp = spots[0],
      vis = Math.min(u1.sh, (u1.sw * H) / W) * 0.96,
      e = ease(t);
    target.set(0, ty, 0);
    at.set(sp[0] + Math.cos(sp[3]) * u1.sx, sp[1], sp[2] + 0.14 - Math.sin(sp[3]) * u1.sx);
    target.lerp(at, e);
    aim(cam, {
      target,
      yaw: yaw + sp[3] * e,
      pitch,
      s: s * (H / vis / s) ** e,
      sx: mix(sx, W / 2, e),
      sy: mix(sy, H / 2, e),
    });

    view.places = sets.map((q, i) => {
      const [x, y, z, turn, k = 1] = spots[i],
        g = mi[i],
        r = f.from[i],
        over = Math.sin(g * Math.PI);
      const w = q.u.w * k * s,
        h = q.u.h * k * s,
        face = [sx + x * s - w / 2, sy - (y - ty) * s - h / 2, w, h].map((b, j) => mix(r[j], b, g));
      q.o.position.set((face[0] + face[2] / 2 - sx) / s, ty - (face[1] + face[3] / 2 - sy) / s, z * g + over * 0.9);
      q.o.scale.set(face[2] / s / q.u.w, face[3] / s / q.u.h, mix(0.05, k, g));
      q.o.rotation.set(phone ? (1 - g) * Math.PI : 0, turn * g + (phone ? 0 : (g - 1) * Math.PI), 0);
      q.m.emissiveIntensity = clamp((g - 0.72) * 4) * (i ? 1 - t * 0.5 : 1);
      q.lamp.visible = g > 0.6;
      q.lamp.material.color.set(!i ? '#ff3b1f' : i === f.lit ? '#2bd66b' : '#2a2a2e');
      q.o.updateMatrixWorld();
      const c = twins[i];
      c.position.copy(q.o.position);
      c.scale.copy(q.o.scale);
      c.rotation.copy(q.o.rotation);
      // The link over it: with the bar while it turns, on the set's face once it stands.
      const b = clamp((g - 0.8) * 5);
      if (b) {
        // The largest upright box inside the face as it is seen, so its labels stay on their own set.
        const [a0, a1, b0, b1] = [
          [-1, 1],
          [1, 1],
          [-1, -1],
          [1, -1],
        ].map(([a, d]) => project(cam, v.set(a * q.half[0], d * q.half[1], 0.05).applyMatrix4(q.o.matrixWorld)));
        const l = Math.max(a0[0], b0[0]),
          tp = Math.max(a0[1], a1[1]);
        [l, tp, Math.min(a1[0], b1[0]) - l, Math.min(b0[1], b1[1]) - tp].forEach((n, j) => {
          face[j] = mix(face[j], n, b);
        });
      }
      return {
        r: face,
        m: g,
        solid: Math.max(1 - clamp(g * 9), i ? 0 : clamp((t - 0.8) * 5)),
        label: Math.max(1 - g * 7, clamp((g - 0.82) * 6)),
      };
    });
    const shine = clamp((m - 0.8) * 5) * (1 - clamp(t * 3));
    under.visible = shine > 0;
    dim.forEach((c, o) => {
      c.opacity = shine * 0.13;
      if (o.emissiveMap !== undefined && c.emissiveIntensity !== undefined) c.emissiveIntensity = o.emissiveIntensity;
      if (c.isMeshBasicMaterial) c.color.copy(o.color);
    });
  }
  const stage = document.querySelector('#test-card .stage'),
    view = { scene, cam, draw, host: () => stage, places: [] };
  return view;
}
