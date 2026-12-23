// SPIKE: the seven bars turn over, one after another, and land as seven TV sets; the camera walks past them and
// goes into channel 1's screen. scene-card.js still owns the timeline; this draws it and says where each set's face is.
import { ease } from './maths.js';

const LAPTOP = [[0, 1.65, 0, .03], [3.88, .68, .25, -.1], [3.74, 2.01, .1, .05], [3.86, 3.25, 0, -.07], [-3.92, .7, .35, .14], [-3.77, 2.04, .05, -.05], [-3.87, 3.27, 0, .1]];

export function makeWall({ T, aim, project, paint, size, look, narrow, keep, rad, clamp, mix }, src, env) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 100), front = new T.Group(), under = new T.Group();
  scene.environment = env;
  const sun = new T.DirectionalLight('#fff4e6', 1.5); sun.position.set(-5, 7, 9); scene.add(sun, front, under);
  under.scale.y = -1; // the shine on the studio floor
  const load = new T.TextureLoader();
  const plain = [], dim = new Map();
  const dimmed = (m) => { if (!dim.has(m)) { const c = m.clone(); c.transparent = true; c.opacity = 0; dim.set(m, c); } return dim.get(m); };

  // The picture on a screen, cropped to fill it like object-fit: cover, `zoom` closer than that.
  const fit = (t, ratio, sw, sh, zoom = 1) => {
    const r = sw / sh, x = Math.min(1, r / ratio) / zoom, y = Math.min(1, ratio / r) / zoom;
    t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.repeat.set(x, y); t.offset.set((1 - x) / 2, (1 - y) / 2); return t;
  };
  const drawn = (fn) => { const c = document.createElement('canvas'); c.width = 384; c.height = 272; fn(c.getContext('2d')); return new T.CanvasTexture(c); };
  const guide = (x) => { x.fillStyle = '#2EC4B6'; x.fillRect(0, 0, 384, 272); [26, 104, 182].forEach((y, r) => { let a = -46 + r * 26; [104, 136, 112, 140].forEach((w) => { x.fillStyle = '#000'; x.fillRect(a + 6, y + 6, w, 58); x.fillStyle = '#fff'; x.fillRect(a, y, w, 58); x.strokeStyle = '#000'; x.lineWidth = 4; x.strokeRect(a, y, w, 58); x.fillStyle = '#000'; x.fillRect(a + 12, y + 15, w * .55, 9); x.fillStyle = '#999'; x.fillRect(a + 12, y + 34, w * .7, 6); a += w + 18; }); }); };
  const bars = (x) => ['#ECE658', '#C4321C', '#C69856', '#050407', '#2EC4B6', '#2B59E0', '#D9D7CF'].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 384 / 7, 0, 56, 272); });

  const video = document.querySelector('.b1 .feed');
  let redraw = () => {};
  const film = [null, null]; // the poster, then the clip itself once it has a frame
  const sets = [1, 2, 3, 4, 5, 6, 7].map((n) => {
    const o = src.getObjectByName('tv' + n), u = o.userData, scr = o.getObjectByName('scr' + n);
    const m = new T.MeshStandardMaterial({ color: '#000', roughness: .12, emissive: '#fff', emissiveIntensity: 0, envMapIntensity: .55 });
    scr.material = m;
    const show = (t, ratio, zoom) => { m.emissiveMap = fit(t, ratio, u.sw, u.sh, zoom); m.needsUpdate = true; const d = dim.get(m); if (d) { d.emissiveMap = m.emissiveMap; d.needsUpdate = true; } redraw(); };
    const lamp = new T.Mesh(new T.SphereGeometry(n === 1 ? .15 : .085, 20, 10), new T.MeshBasicMaterial({ color: '#2a2a2e' }));
    lamp.position.set(u.w / 2 - (n === 1 ? .44 : .2), u.h / 2 + .01, -.2); lamp.scale.y = .7; o.add(lamp);
    front.add(o);
    return { n, o, u, m, lamp, show, half: [u.w / 2, u.h / 2] };
  });
  const ant = src.getObjectByName('ant');
  const aerial = (i, k) => { const a = ant.clone(); a.position.set(0, sets[i].half[1], -sets[i].u.d * .45); a.scale.setScalar(k); sets[i].o.add(a); return a; };
  const aerials = { phone: [aerial(0, 1.25)], laptop: [aerial(3, 1), aerial(6, 1)] };
  const twins = sets.map((s) => { const c = s.o.clone(true); c.traverse((k) => { if (k.isMesh) k.material = dimmed(k.material); }); under.add(c); return c; });
  const pics = () => {
    const get = (f, i, ratio, zoom) => load.load(f, (t) => sets[i].show(t, ratio, zoom));
    load.load('station/img/wall-poster.webp', (t) => { film[0] = t; if (!film[1]) sets[0].show(t, 16 / 9, 1.14); });
    get('station/img/shunlu.webp', 1, 4 / 3); get('station/img/cocktail.webp', 2, 4 / 3); get('station/img/suns.webp', 3, 4 / 3); get('station/img/prints/multnomah.webp', 5, 1);
    sets[4].show(drawn(guide), 384 / 272); sets[6].show(drawn(bars), 384 / 272);
  };
  // The clip on the big screen: each new frame of it asks for one drawing.
  const onFrame = () => { redraw(); if (!video.paused) (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(onFrame) : requestAnimationFrame(onFrame)); };
  video.addEventListener('playing', () => {
    if (!film[1]) { film[1] = new T.VideoTexture(video); sets[0].show(film[1], 16 / 9, 1.14); }
    onFrame();
  });

  // Where each set stands: [x, y, z, yaw, scale], and the room they take.
  const row = (ids, h, y) => { const w = ids.map((i) => sets[i].u.w * h / sets[i].u.h), all = w.reduce((a, b) => a + b + .05, -.05); let x = -all / 2; return ids.map((i, k) => { const c = x + w[k] / 2; x += w[k] + .05; return [i, [c, y + h / 2, 0, (k - 1) * -.05, h / sets[i].u.h]]; }); };
  const phoneSpots = [[0, 2.77 + 1.65, -.1, 0, 1]]; [...row([1, 2, 3], 1.36, 1.41), ...row([4, 5, 6], 1.4, 0)].forEach(([i, p]) => { phoneSpots[i] = p; });
  const v = new T.Vector3(), at = new T.Vector3(), target = new T.Vector3();
  let asked = false, last = null;

  function draw(f) {
    last = f; keep(() => draw(last));
    if (!asked && f.seen) { asked = true; pics(); }
    const [W, H] = size(), phone = narrow.matches, spots = phone ? phoneSpots : LAPTOP, { p, t } = f;
    aerials.phone.forEach((a) => { a.visible = phone; }); aerials.laptop.forEach((a) => { a.visible = !phone; });
    // The room for the sets, in px, and the scale that fills it.
    const box = phone ? [8, f.head + 4, W - 8, H - f.strip - 4] : [W * .03, 62, W - 74, H - f.strip - 18], need = phone ? [5.95, 7.0] : [10.6, 4.75];
    const s = Math.min((box[2] - box[0]) / need[0], (box[3] - box[1]) / need[1]) * (phone ? 1 : .97), sx = (box[0] + box[2]) / 2, sy = (box[1] + box[3]) / 2, ty = need[1] / 2 - .04;
    const mi = spots.map((_, i) => ease((p - .02 - i * .017) / .2)), m = mi[6];
    // The walk past the sets: out to the left, across to the right, then straight into the screen.
    const a1 = (phone ? 22 : 27) * rad, a2 = (phone ? 16 : 17) * rad, walk = -a1 * ease((p - .3) / .16) + (a1 + a2) * ease((p - .45) / .27);
    const calm = m * (1 - t), yaw = walk * (1 - t) + look.x * 5 * rad * calm, pitch = (7 - look.y * 2.5) * rad * calm;
    const u1 = sets[0].u, sp = spots[0], vis = Math.min(u1.sh, u1.sw * H / W) * .96, e = ease(t);
    target.set(0, ty, 0);
    at.set(sp[0] + Math.cos(sp[3]) * u1.sx, sp[1], sp[2] + .14 - Math.sin(sp[3]) * u1.sx);
    target.lerp(at, e);
    aim(cam, { target, yaw: yaw + sp[3] * e, pitch, s: s * (H / vis / s) ** e, sx: mix(sx, W / 2, e), sy: mix(sy, H / 2, e) });

    const out = sets.map((q, i) => {
      const [x, y, z, turn, k = 1] = spots[i], g = mi[i], r = f.from[i], over = Math.sin(g * Math.PI);
      const w = q.u.w * k * s, h = q.u.h * k * s, face = [sx + x * s - w / 2, sy - (y - ty) * s - h / 2, w, h].map((b, j) => mix(r[j], b, g));
      q.o.position.set((face[0] + face[2] / 2 - sx) / s, ty - (face[1] + face[3] / 2 - sy) / s, z * g + over * .9);
      q.o.scale.set(face[2] / s / q.u.w, face[3] / s / q.u.h, mix(.05, k, g));
      q.o.rotation.set(phone ? (1 - g) * Math.PI : 0, turn * g + (phone ? 0 : (g - 1) * Math.PI), 0);
      q.m.emissiveIntensity = clamp((g - .72) * 4) * (i ? 1 - t * .5 : 1);
      q.lamp.visible = g > .6;
      q.lamp.material.color.set(!i ? '#ff3b1f' : i === f.lit ? '#2bd66b' : '#2a2a2e');
      q.o.updateMatrixWorld();
      const c = twins[i]; c.position.copy(q.o.position); c.scale.copy(q.o.scale); c.rotation.copy(q.o.rotation);
      // The link over it: with the bar while it turns, on the set's face once it stands.
      const b = clamp((g - .8) * 5);
      if (b) {
        const pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, d]) => project(cam, v.set(a * q.half[0], d * q.half[1], .05).applyMatrix4(q.o.matrixWorld)));
        const xs = pts.map((n) => n[0]), ys = pts.map((n) => n[1]), l = Math.min(...xs), tp = Math.min(...ys);
        [l, tp, Math.max(...xs) - l, Math.max(...ys) - tp].forEach((n, j) => { face[j] = mix(face[j], n, b); });
      }
      return { r: face, m: g, solid: Math.max(1 - clamp(g * 9), i ? 0 : clamp((t - .8) * 5)), label: Math.max(1 - g * 7, clamp((g - .82) * 6)) };
    });
    const shine = clamp((m - .8) * 5) * (1 - clamp(t * 3)); under.visible = shine > 0;
    dim.forEach((c, o) => { c.opacity = shine * .13; if (o.emissiveMap !== undefined && c.emissiveIntensity !== undefined) c.emissiveIntensity = o.emissiveIntensity; if (c.isMeshBasicMaterial) c.color.copy(o.color); });
    paint(f.stage, scene, cam);
    return out;
  }
  redraw = () => { if (last && last.stage.contains(document.querySelector('canvas.gl'))) draw(last); };
  return { draw };
}
