// The title cards' numbers in 3D (4 is part of the sun, gl-suns.js). Each turns to face the visitor as its card comes
// up the screen (a, 0 to 1) and turns on as the card lifts off the scene (k), and each does one thing of its own on
// the way: the 1 is a clapper that claps, a car jumps onto the 2, the 3 fills with a drink, the 5 closes up from a
// fan of cards, and photos are pinned to the 6.
import { clamp, ease, mix } from './maths.js';

const RAD = Math.PI / 180;

// The room for a number on its title card: from under the controls (and an On demand cut's transport) to the card's name.
// w and h: the number's own size. Returns where its middle goes, in px, and the px to one of its units.
export function roomOn(ident, W, phone, w, h) {
  const css = getComputedStyle(ident),
    pad = parseFloat(css.paddingLeft);
  const top = phone ? parseFloat(css.paddingTop) + 4 : 58,
    bottom = ident.querySelector('.row').offsetTop - (phone ? 14 : 20);
  const right = phone ? W - pad : W - 90,
    wide = (right - pad) * (phone ? 0.78 : 0.6);
  return {
    x: phone ? W / 2 : mix(pad, right, 0.6),
    y: (top + bottom) / 2,
    s: Math.min((bottom - top) / h, wide / w) * 0.94,
  };
}

export function makeNumbers({ T, aim, size, look, narrow, again }, src, env) {
  // Looked up once: a part leaves `src` when it joins its number.
  const parts = {};
  src.traverse((o) => {
    parts[o.name] = o;
  });
  const node = (n) => parts[n];
  const hero = (n) => {
    const g = new T.Group();
    g.add(node('n' + n));
    return g;
  };

  const clap = hero(1),
    arm = node('arm1'),
    pin = node('arm1').userData;
  clap.add(node('stick'), arm);
  arm.position.set(pin.x, pin.y, 0);
  const one = (a) => {
    arm.rotation.z = 42 * RAD * (1 - ease((a - 0.62) / 0.2));
  };

  const ride = hero(2),
    car = node('car2');
  ride.add(car);
  // It comes in from the left in one jump, lands at a = 0.86 and dips once on its wheels.
  const two = (a) => {
    const j = clamp((a - 0.3) / 0.56),
      dip = clamp((a - 0.86) / 0.12);
    car.position.set(mix(-3.4, 0.02, j), 1.06 + 5.2 * j * (1 - j) - 0.05 * Math.sin(dip * Math.PI), 0);
    car.rotation.z = (1 - j) * mix(0.75, -0.5, j);
  };

  const glass = hero(3),
    drink = node('drink3'),
    level = new T.Plane(new T.Vector3(0, -1, 0), 0);
  // Glass without a second drawing of the page: clear where it faces the visitor, bright at its edges and in its lights.
  node('n3').traverse((o) => {
    if (!o.isMesh) return;
    o.material = new T.MeshStandardMaterial({
      color: '#fff4e2',
      roughness: 0.04,
      envMapIntensity: 2.2,
      transparent: true,
      depthWrite: false,
    });
    o.material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float edge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
        diffuseColor.a = clamp(0.1 + edge * 0.75 + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.3)), 0.0, 1.0);
        #include <opaque_fragment>`,
      );
    };
    o.renderOrder = 2;
  });
  // The drink is cut level at `level`; the far side of the cut, seen from inside, is its surface.
  const surface = drink.clone();
  drink.traverse((o) => {
    if (o.isMesh)
      o.material = new T.MeshStandardMaterial({ color: '#8f1d06', roughness: 0.12, clippingPlanes: [level] });
  });
  surface.traverse((o) => {
    if (o.isMesh) o.material = new T.MeshBasicMaterial({ color: '#d9531e', side: T.BackSide, clippingPlanes: [level] });
  });
  glass.add(drink, surface);
  const three = (a, k) => {
    level.normal.set(Math.sin(a * 10) * 0.3 * (1 - a) + k * 0.12, -1, 0).normalize();
    level.constant = mix(-1.15, 0.52, ease((a - 0.2) / 0.75));
  };

  const deck = new T.Group(),
    card = node('n5'),
    h5 = card.userData.h;
  const cards = [0, 1, 2, 3, 4, 5].map((i) => {
    const c = i ? card.clone() : card;
    if (i % 2)
      c.traverse((o) => {
        if (o.isMesh) {
          o.material = o.material.clone();
          o.material.color.set('#0b0b0c');
        }
      });
    deck.add(c);
    return c;
  });
  const five = (a, k) => {
    const fan = 1 - ease((a - 0.25) / 0.7) + k * 0.4;
    cards.forEach((c, i) => {
      c.position.set(i * mix(0.035, 0.2, fan), i * mix(0.03, 0.12, fan), 0.32 - i * mix(0.13, 0.3, fan));
      c.rotation.z = -i * 0.09 * fan;
    });
  };

  const wall6 = hero(6),
    photo = node('photo'),
    load = new T.TextureLoader();
  // [picture, where it is pinned, its tilt, its size, when it arrives]
  const photos = [
    ['yosemite', [0.44, -0.56, 0.42], -0.12, 1, 0.45],
    ['joshua', [-0.5, 0.52, 0.42], 0.14, 0.88, 0.58],
  ].map(([name, at, tilt, scale, from], i) => {
    const o = i ? photo.clone() : photo,
      m = new T.MeshBasicMaterial({ color: '#777' });
    o.getObjectByName('pic').material = m;
    load.load(`station/img/prints/${name}.webp`, (t) => {
      t.colorSpace = T.SRGBColorSpace;
      t.flipY = false;
      m.map = t;
      m.color.set('#fff');
      m.needsUpdate = true;
      again();
    });
    o.scale.setScalar(scale);
    wall6.add(o);
    return { o, at, tilt, from };
  });
  const six = (a) =>
    photos.forEach(({ o, at, tilt, from }) => {
      const g = ease((a - from) / 0.34),
        s = Math.sign(at[0]);
      o.position.set(at[0] + s * 3 * (1 - g), at[1] + 0.8 * (1 - g), at[2] + 1.6 * (1 - g));
      o.rotation.set(0.05, 0, tilt + s * 2.4 * (1 - g));
    });

  // [the object, what it does, its width and height, how much of the height is over the number itself]
  const w = (n) => node('n' + n).userData.w,
    h = (n) => node('n' + n).userData.h;
  const kinds = [
    [1, clap, one, w(1), h(1) + 0.55, 0.55],
    [2, ride, two, w(2), h(2) + 0.62, 0.62],
    [3, glass, three, w(3), h(3), 0],
    [5, deck, five, card.userData.w + 0.4, h5 + 0.15, 0.15],
    [6, wall6, six, w(6) + 0.35, h(6), 0],
  ];

  return kinds.map(([n, object, own, wide, tall, over]) => {
    const scene = new T.Scene(),
      cam = new T.PerspectiveCamera(30, 1, 0.1, 100),
      group = new T.Group();
    const ident = document.querySelector(`[data-ch="${n}"] .ident`);
    scene.environment = env;
    scene.environmentIntensity = 0.72;
    group.add(object);
    // Its shadow falls on the card behind it.
    const back = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.26 }));
    back.position.z = -1.05;
    back.receiveShadow = true;
    const sun = new T.DirectionalLight('#fff6e8', 1.75);
    sun.position.set(-4, 5, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 20 });
    scene.add(group, back, sun);
    object.traverse((o) => {
      if (o.isMesh && !(n === 3 && o.material.transparent)) {
        o.castShadow = true;
        o.receiveShadow = n !== 3;
      }
    });
    const target = new T.Vector3(0, over / 2, 0);

    const draw = ({ a, k }) => {
      const { x, y, s } = roomOn(ident, size()[0], narrow.matches, wide, tall);
      own(a, k);
      group.rotation.set(
        (mix(-16, 9, ease(a)) + look.y * 5) * RAD,
        (mix(-78, -20, ease(a)) + k * 62 + look.x * 9) * RAD,
        0,
      );
      aim(cam, { target, s, sx: x, sy: y });
    };
    return { scene, cam, draw, host: () => ident, keep: true };
  });
}
