// Wires the station's modules. Each later task adds its own import and call here.
// Order matters for scenes: wire a scene BEFORE start(), or it misses the first `motion` and `measure`
// events. Even then a visitor who starts in channel 0, or with reduced motion, gets no first `channel`
// or `motion` event: a scene reads `state` when it initialises instead of waiting for one.
import { resolveHash } from './anchors.js';
import { start, go, jump, setPaused, screenHeight } from './driver.js';
import { motionAllowed } from './maths.js';
import { initFurniture } from './furniture.js';
import { initCard } from './scene-card.js';
import { initMovie } from './scene-movie.js';
import { initShunlu } from './scene-shunlu.js';
import { initSuns } from './scene-suns.js';
import { initGuide } from './guide.js';
import { initInfo } from './info.js';
import { initOnDemand } from './ondemand.js';
import { on } from './state.js';
import { s } from './strings.js';
import { bootGl } from './gl.js';

// Pause motion / Play motion. The label is the state, so the button carries no aria-pressed.
function wireStill() {
  const btn = document.getElementById('still');
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paint = () => { btn.textContent = s(paused ? 'still.play' : 'still.pause'); };
  setPaused(paused);
  paint();
  // Below the motion threshold the button would promise something it cannot do.
  const reveal = () => { btn.hidden = !motionAllowed({ reduced: false, vh: screenHeight(), paused: false }); };
  reveal();
  on('measure', reveal);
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
    jump(n);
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
initCard();
initMovie();
initShunlu();
initSuns();
initGuide();
initInfo();
initFurniture();
// After initInfo(): an open info card takes Escape before the player does.
initOnDemand();
start();
// After start(), so the jump is measured in the layout the visitor will see.
goToHash();
addEventListener('hashchange', goToHash);
const later = () => (window.requestIdleCallback || setTimeout)(() => bootGl().catch(console.error));
if (document.readyState === 'complete') later(); else addEventListener('load', later);
