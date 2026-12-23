// Shared state and a tiny event bus. Events: progress (n, p), channel (n, prev), motion (isOn),
// measure (), remote (), frame () after each frame of scroll, lean () when the mouse moves the 3D wall, strum ().
export const state = { motion: false, channel: 0 };

const listeners = new Map();

export function on(type, fn) {
  if (!listeners.has(type)) listeners.set(type, []);
  listeners.get(type).push(fn);
}

// Walks a copy of the list, so a listener added during an emit waits for the next one, and a listener
// that throws is reported without stopping the others.
export function emit(type, ...args) {
  for (const fn of [...(listeners.get(type) || [])]) {
    try {
      fn(...args);
    } catch (err) {
      if (typeof reportError === 'function') reportError(err);
      else console.error(err);
    }
  }
}
