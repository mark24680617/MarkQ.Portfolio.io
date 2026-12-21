// Channel 4's sun: the points it is made of. Pure, so node can test the ranges.
export const SUN_POINTS = 10000;

// Five numbers per point, in this order: where it starts (x, then y, in window widths and heights, a little
// beyond the edges), its angle on the sun, its radius on the sun (0 to 1, denser at the centre), and its
// own delay and twinkle (0 to 1). `rand` is injected so a test can fix the sequence.
export function makePoints(n, rand = Math.random) {
  const pts = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) {
    pts[i * 5] = rand() * 1.5 - 0.25;
    pts[i * 5 + 1] = rand() * 1.5 - 0.25;
    pts[i * 5 + 2] = rand() * Math.PI * 2;
    pts[i * 5 + 3] = Math.pow(rand(), 0.62);
    pts[i * 5 + 4] = rand();
  }
  return pts;
}
