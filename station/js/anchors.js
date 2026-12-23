// The eight channel ids, in channel order.
const CHANNELS = ['test-card', 'make-me-a-movie', 'shunlu', 'cocktailsteps', 'ten-thousand-suns', 'guide', 'outside', 'say-hello'];

// Anchors of the previous home page, each sent to the channel that now holds its content.
export const LEGACY = Object.freeze({
  hero: 'test-card',
  about: 'test-card',
  luqlabs: 'guide',
  experience: 'guide',
  education: 'guide',
  photos: 'outside',
  contact: 'say-hello',
});

// '#shunlu' -> 'shunlu', '#contact' -> 'say-hello', anything else -> null.
// Own-property check: '#__proto__' or '#toString' must not resolve through Object.prototype.
export function resolveHash(hash) {
  const name = String(hash ?? '').replace(/^#/, '');
  if (CHANNELS.includes(name)) return name;
  return Object.prototype.hasOwnProperty.call(LEGACY, name) ? LEGACY[name] : null;
}
