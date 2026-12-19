// Wires the station's modules. Each later task adds its own import and call here.
import { resolveHash } from './anchors.js';
import { start, go, setPaused } from './driver.js';
import { s } from './strings.js';

// Pause motion / Play motion. The label is the state, so the button carries no aria-pressed.
function wireStill() {
  const btn = document.getElementById('still');
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paint = () => { btn.textContent = s(paused ? 'still.play' : 'still.pause'); };
  setPaused(paused);
  paint();
  btn.hidden = false;
  btn.addEventListener('click', () => { paused = !paused; setPaused(paused); paint(); });
  // The language engine rewrites the label on every change; put the right one back.
  document.addEventListener('langchange', paint);
}

// A link or button with data-go="N" jumps to channel N. Modified clicks keep the browser's own behaviour.
function wireGo() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-go]');
    if (!el || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const n = Number(el.dataset.go);
    go(n);
    // Keep the address shareable without piling up history entries.
    history.replaceState(null, '', '#' + document.querySelector(`[data-ch="${n}"]`).id);
  });
}

function goToHash() {
  const id = resolveHash(location.hash);
  const el = id && document.getElementById(id);
  if (el) go(Number(el.dataset.ch));
}

wireStill();
wireGo();
start();
// After start(), so the jump is measured in the layout the visitor will see.
goToHash();
addEventListener('hashchange', goToHash);
