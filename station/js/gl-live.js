// Which 3D picture the page's one live canvas shows. Pure, so node can test it.
import { clamp } from './maths.js';

// The progress at which a title card is off its stage (station.css: --k), and how far it has lifted, 0 to 1.
// Channel 6's card lifts more slowly on the phone station.
export const LIFTED = 0.11;
export const liftAt = (n, p, phone) => (n === 6 && phone ? clamp((p - 0.02) / 0.18) : clamp((p - 0.025) / 0.085));

// The last section with any part on the screen: its number while its title card is up, then its scene.
// a: how far the section has come up the screen, 0 to 1; k: how far its title card has lifted; p: its progress.
export function liveAt({ y, vh, tops, ps }, phone) {
  let n = 0;
  tops.forEach((top, i) => {
    if (top < y + vh - 0.5) n = i;
  });
  const p = ps[n] || 0,
    a = clamp((y + vh - tops[n]) / vh);
  const k = n && n < 7 ? liftAt(n, p, phone) : 1;
  return { n, kind: k < 1 ? 'number' : 'scene', a, k, p };
}

// A flat picture gives way to its 3D one only where nobody is looking: while its section is off the screen, or
// while the card is at rest.
export const canSwap = ({ y, vh, tops, heights, ps }, n) =>
  tops[n] >= y + vh || tops[n] + heights[n] <= y || (n === 0 && !(ps[0] > 0.004));
