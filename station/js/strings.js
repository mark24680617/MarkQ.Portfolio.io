// Script-written text. `fill` is pure; `s` and `channelName` read the page when called, never on import.

// '{n} {name}' with { n: 3, name: 'X' } -> '3 X'. Unknown placeholders stay as written.
export const fill = (template, vars = {}) =>
  String(template).replace(/\{(\w+)\}/g, (whole, k) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : whole);

// The current text of #strings [data-s="KEY"], read at call time so it follows the language.
export const s = (key, vars) => {
  const el = document.querySelector(`#strings [data-s="${key}"]`);
  return fill(el ? el.textContent : key, vars);
};

// A channel's name as the rail shows it (product names stay English; channels 5 to 7 are translated).
export const channelName = (n) => {
  const el = document.querySelector(`nav.rail a[data-go="${n}"] .nm`);
  return el ? el.textContent.trim() : '';
};
