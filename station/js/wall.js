// Where each colour bar starts and where each monitor sits, for a stage W by H with a strip of height `strip` under the bars.
// Rects are [x, y, w, h] in CSS pixels, channel 1 first. No DOM access.
// `phone` says which layout the page shows (the caller passes the page's own media rule; W <= 1000 if left out).
// `nameRow` is the height of the name's own row between bands 3 and 4 on a phone's plain card (0: no such row).
// `head` is where a phone's plain card starts its bands, under the controls (0: at the top).
export function layWall(W, H, strip, { phone = W <= 1000, nameRow = 0, head = 0 } = {}) {
  const g = phone ? 8 : 14, top = phone ? 56 : 74;
  const aw = W - 2 * (phone ? 12 : W * 0.045), ah = H - strip - top - (phone ? 10 : 24);
  const full = [0, 0, W, H];
  let from, wall, clock = null;
  if (phone) {   // channel 1 across the top, the other six in two columns under it; every screen is 16:9
    const band = (H - head - strip - nameRow) / 7;
    from = Array.from({ length: 7 }, (_, i) => [0, head + i * band + (i > 2 ? nameRow : 0), W, band]);
    const w = Math.min(aw, (ah - g * 69 / 32) * 32 / 45), bh = w * 9 / 16, ws = (w - g) / 2, hs = ws * 9 / 16;
    const x = (W - w) / 2, y = top + (ah - (bh + 3 * g + 3 * hs)) / 2;
    wall = Array.from({ length: 7 }, (_, i) => i ? [x + ((i - 1) % 2) * (ws + g), y + bh + g + Math.floor((i - 1) / 2) * (hs + g), ws, hs] : [x, y, w, bh]);
  } else {       // a 4 by 4 grid: channel 1 fills nine cells, 2 to 4 run down its right, 5 to 7 along the bottom, a clock takes the corner
    from = Array.from({ length: 7 }, (_, i) => [i * W / 7, 0, W / 7, H - strip]);
    const hs = Math.min((ah - 3 * g) / 4, (aw - 3 * g) * 9 / 64), ws = hs * 16 / 9;
    const x = (W - 4 * ws - 3 * g) / 2, y = top + (ah - 4 * hs - 3 * g) / 2;
    const cell = (c, r, n = 1) => [x + c * (ws + g), y + r * (hs + g), n * ws + (n - 1) * g, n * hs + (n - 1) * g];
    wall = [cell(0, 0, 3), cell(3, 0), cell(3, 1), cell(3, 2), cell(0, 3), cell(1, 3), cell(2, 3)];
    clock = cell(3, 3);
  }
  return { phone, from, wall, full, clock };
}

// The part of rect [x, y, w, h] that is on the stage, or null if less than a usable strip of it is.
export function onStage([x, y, w, h], [, , W, H]) {
  const l = Math.max(0, x), u = Math.max(0, y);
  const r = [l, u, Math.min(W, x + w) - l, Math.min(H, y + h) - u];
  return Math.min(r[2], r[3]) < 24 ? null : r;
}
