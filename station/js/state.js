// Shared state and a tiny event bus. Events: progress (n, p), channel (n, prev), motion (isOn),
// measure (), remote ().
export const state = { motion: false, channel: 0 };

const listeners = new Map();

export function on(type, fn) {
  if (!listeners.has(type)) listeners.set(type, []);
  listeners.get(type).push(fn);
}

export function emit(type, ...args) {
  for (const fn of listeners.get(type) || []) fn(...args);
}
