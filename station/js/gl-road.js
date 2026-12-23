// SPIKE: channel 2's road, car, rider and plane. scene-shunlu.js still owns the timeline (carAt, agreeAt).
import { ease } from './maths.js';

export function makeRoad({ T, aim, project, paint, size, look, narrow, keep, rad, clamp, mix }, src, env) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 200);
  scene.environment = env; scene.environmentIntensity = .72;
  const sun = new T.DirectionalLight('#fff3e0', 2.5); sun.castShadow = true; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  scene.add(sun, sun.target, src);
  src.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const floor = new T.Mesh(new T.PlaneGeometry(90, 90), new T.ShadowMaterial({ opacity: .36 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const [ground, car, rider, arm, bag, plane] = ['ground', 'car', 'rider', 'arm', 'bag', 'plane'].map((n) => src.getObjectByName(n));
  rider.add(arm); arm.position.set(-.19, .66, 0);
  const { path, rider: stand } = ground.userData, n = path.length / 2 - 1;
  const point = (f, out) => { const x = clamp(f) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i; return out.set(mix(path[i * 2], path[i * 2 + 2], k), .21, mix(path[i * 2 + 1], path[i * 2 + 3], k)); };
  const a = new T.Vector3(), b = new T.Vector3(), v = new T.Vector3(), target = new T.Vector3(), whole = new T.Vector3(-2.7, .4, .1), roof = new T.Vector3();
  // The car starts clear of Irvine's pin, stops by the rider at d .4 and ends in front of LAX.
  const along = (d) => (d < .4 ? .085 + d / .4 * .3 : .385 + (d - .4) / .6 * .565);
  const world = document.querySelector('#shunlu .world');
  const tag = (from) => { const el = document.createElement('span'); el.className = 'gl-tag'; el.setAttribute('aria-hidden', 'true'); const t = document.querySelector(from), put = () => { el.textContent = t.textContent; }; put(); document.addEventListener('langchange', put); world.append(el); return el; };
  const home = tag('.s-map .pin text'), pick = tag('#s-pick text');
  // Two probes give the phone's band for the picture: above the trip card, then above the line both sides agreed.
  const band = ['gl-a', 'gl-b'].map((c) => { const el = document.createElement('i'); el.className = c; world.append(el); return el; });
  const side = document.querySelector('.s-side');
  let last = null, mapped = 0;

  const put = (el, xy, show, dx, dy, W) => { el.style.opacity = show.toFixed(2); if (show > 0) el.style.transform = `translate(${Math.min(xy[0] + dx, W - el.offsetWidth - 8).toFixed(1)}px, ${(xy[1] + dy).toFixed(1)}px)`; };

  function draw(f) {
    last = f; keep(() => draw(last));
    const [W, H] = size(), phone = narrow.matches, { p, d, agree } = f, at = along(d);
    point(at, a); point(at + .012, b); point(at - .012, v);
    car.position.copy(a); car.rotation.y = Math.atan2(-(b.z - v.z), b.x - v.x);
    // The rider waves, throws the bag on the roof, then hops in.
    const hop = ease((p - .5) / .065), toss = ease((p - .465) / .06);
    rider.visible = hop < 1; rider.position.set(mix(stand[0], a.x, hop), Math.sin(hop * Math.PI) * 1.5 + hop * .7, mix(stand[1], a.z, hop)); rider.scale.setScalar(1 - hop * .62);
    arm.rotation.z = Math.sin(p * 120) * .35 * (1 - toss) - .1;
    car.updateMatrixWorld(); roof.set(.02, 1.27, .1).applyMatrix4(car.matrixWorld);
    bag.position.set(mix(stand[0] + .55, roof.x, toss), mix(0, roof.y, toss) + Math.sin(toss * Math.PI) * 1.1, mix(stand[1] + .1, roof.z, toss));
    bag.rotation.set(toss * Math.PI / 2, 0, 0); bag.rotation.y = car.rotation.y * toss;
    const fly = clamp((p - .2) / .78); plane.position.set(mix(-10.5, -.9, fly), mix(3.1, 2.7, fly), mix(1.2, -4, fly)); plane.rotation.set(.16 * Math.sin(fly * 5), Math.atan2(5.2, 9.6), -.04);

    let s, sx, sy, zoom = 0;
    if (phone) {
      const [q, r] = band.map((e) => [e.offsetTop, e.offsetHeight]), k = ease((p - .55) / .05);
      const top = mix(q[0], r[0], k), h = mix(q[1], r[1], k);
      s = Math.min(W / 7.2, h / mix(2.5, 3.3, k)); sx = W * mix(.46, mix(.5, .72, ease((d - .8) / .2)), k); sy = top + h * mix(.56, .62, k);
      target.copy(a); target.x += .35; target.y = .75;
      world.style.setProperty('--gl-end', (top + h).toFixed(0) + 'px');
    } else {
      const right = side.offsetLeft - 6, top = 58, bottom = H - 74; zoom = 1 - ease((p - .13) / .27);
      s = Math.min(right / 11.4, (bottom - top) / 9.1) * mix(1, 1.4, zoom); sx = right / 2 + 6; sy = (top + bottom) / 2;
      world.style.setProperty('--gl-side', (right + 6).toFixed(0) + 'px');
      target.copy(whole).lerp(a, zoom);
    }
    const yaw = mix(-26, phone ? 14 : 1, p) + look.x * 5, pitch = mix(33, 41, p) - look.y * 2.5;
    aim(cam, { target, yaw: yaw * rad, pitch: pitch * rad, s, sx, sy });
    // The light travels with what is on screen, so the shadows keep their sharpness.
    const reach = phone ? 6.5 : 11, map = phone ? 1024 : 2048; b.copy(phone ? a : whole);
    sun.target.position.copy(b); sun.position.set(b.x - 7, b.y + 13, b.z + 5);
    if (mapped !== map) { mapped = map; Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 40 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(map, map); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    put(home, project(cam, v.set(path[0], 2.35, path[1])), clamp((.34 - p) / .04), -26, -34, W);
    put(pick, project(cam, v.set(stand[0], .7, stand[1])), clamp((p - .2) / .06) * (1 - agree), phone ? -30 : 62, phone ? 34 : -14, W);
    paint(world, scene, cam);
  }
  return { draw };
}
