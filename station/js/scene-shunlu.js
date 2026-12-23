// Channel 2: a car drives the route from Irvine to LAX. It stops at the pick-up point (0.4 of the way) while
// the rider and the driver agree, then both ride on to LAX with the rider just behind. The three pure
// functions below are the scene's whole timeline; this module writes their results as the section's --d and
// --agree (CSS draws the route, the card and the pick-up ring from those), moves the two dots along the
// road, and sets the class .agreed so only one of the card's two sentences is exposed to a screen reader.
// With motion off it removes all of that, which leaves the markup's own finished state.
// Imports nothing that touches the page on load, so node can test the timeline.
import { clamp } from './maths.js';
import { state, on } from './state.js';
import { gl } from './gl.js';

const PICKUP = 0.4;
const BEHIND = 0.035;

// How far along the route the car is: to the pick-up point by p 0.42, parked until 0.58, at LAX by 0.9.
export const carAt = (p) => 0.4 * clamp((p - 0.12) / 0.3) + 0.6 * clamp((p - 0.58) / 0.32);
// 0 until p 0.44, 1 from p 0.54: the two sides have agreed.
export const agreeAt = (p) => clamp((p - 0.44) / 0.1);
// The rider waits at the pick-up point until both sides agree, then rides just behind the car.
export const riderAt = (p) => (agreeAt(p) < 1 ? PICKUP : carAt(p) - BEHIND);

export function initShunlu() {
  const sec = document.getElementById('shunlu');
  const road = document.getElementById('s-road');
  const car = document.getElementById('s-car');
  const rider = document.getElementById('s-rider');
  // The markup's own finished state, put back when motion goes off.
  const home = [car, rider].map((g) => g.getAttribute('transform'));
  const length = road.getTotalLength();
  // The driver's last progress for channel 2. It resets to 0 when motion turns off, as the driver's does.
  let p = 0;

  const place = (g, f) => {
    const pt = road.getPointAtLength(length * clamp(f));
    g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
  };

  const render = () => {
    if (!state.motion) {
      sec.style.removeProperty('--d');
      sec.style.removeProperty('--agree');
      sec.classList.remove('agreed');
      car.setAttribute('transform', home[0]);
      rider.setAttribute('transform', home[1]);
      return;
    }
    const agree = agreeAt(p);
    sec.style.setProperty('--d', carAt(p).toFixed(4));
    sec.style.setProperty('--agree', agree.toFixed(3));
    // The card's two lines cross-fade; this is the moment between them, so exactly one is ever exposed.
    sec.classList.toggle('agreed', agree >= 0.5);
    place(car, carAt(p));
    place(rider, riderAt(p));
    if (p > 0 || state.channel === 2) gl.road?.draw({ p, d: carAt(p), agree });
  };

  on('progress', (n, v) => {
    if (n !== 2) return;
    p = v;
    render();
  });
  on('motion', (isOn) => {
    if (!isOn) p = 0;
    render();
  });
  on('measure', () => { if (state.motion && state.channel === 2) render(); });
  render();
}
