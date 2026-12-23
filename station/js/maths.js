// Pure scroll maths for the station. No DOM access: importable by Node tests.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Smoothstep on a clamped input.
export const ease = (v) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};

export const mix = (a, b, f) => a + (b - a) * f;

// 0 to 1 across the pinned distance (section height minus one screen).
export const progress = (scrollY, top, height, vh) =>
  clamp((scrollY - top) / Math.max(1, height - vh));

// Last section whose top is at or above mid-screen.
export const activeChannel = (scrollY, vh, tops) => {
  let active = 0;
  tops.forEach((top, i) => {
    if (scrollY + vh * 0.5 >= top) active = i;
  });
  return active;
};

// Motion runs unless the system asks for reduced motion (and the visitor has not pressed Play motion),
// the screen is shorter than 520px, or the visitor pressed Pause motion.
export const motionAllowed = ({ reduced, vh, paused }) => !reduced && !paused && vh >= 520;

// A place on the page that survives a change of layout: the section holding the top edge of the
// screen and how far through it the edge is. Above the first section is { n: 0, f: 0 }.
export const placeOf = (scrollY, tops, heights) => {
  let n = 0;
  tops.forEach((top, i) => {
    if (scrollY >= top) n = i;
  });
  const f = heights[n] > 0 ? clamp((scrollY - tops[n]) / heights[n]) : 0;
  return { n, f };
};

// The scroll position of a place in the layout the tops and heights describe.
export const placeTop = ({ n, f }, tops, heights) => tops[n] + f * heights[n];

// Static (the burst and its sound) shows at most once in any 400 ms: a visitor rocking the scroll across a channel's
// edge then sees three flashes a second at most, the general flash threshold. `last` is when static last showed.
export const staticAllowed = (now, last) => now - last >= 400;

// Whether a resize laid the page out again, so the visitor's place must be put back: motion turned on or off, or the
// stage's height or the window's width changed, with motion on or off. A phone's toolbar showing or hiding changes
// none of these (the stage is 100svh), so it leaves the page alone.
export const relaidOut = (was, now) => was.motion !== now.motion || was.vh !== now.vh || was.width !== now.width;

// Whether the first screen's Ask field still shows at half or more while the card moves to the wall: station.css
// fades it as 1 - 3m with the card's move m. A control shown at half or more takes taps; one shown less takes none.
export const askShown = (m) => 1 - m * 3 >= 0.5;
