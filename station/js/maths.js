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
