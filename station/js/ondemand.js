// On demand: the visitor says what they want to watch (the field on the first screen, the dialog's own field,
// one of its four chips, or the button in the controls). The station answers with a quoted time and a rundown
// and plays nothing before "Yes". Then the page scrolls itself through those channels, with a transport (the
// time left, Pause, Stop) and a bar of the cut, and ends on the quoted time. Any move of the visitor's (a
// scroll, a scroll key, a card opened) pauses it, with Resume; Stop, Escape, a jump to a channel and motion
// turning off end it. The cuts are four fixed lists matched by keyword (cuts.js): no model is called.
// Every name and every word the visitor typed is written as text; no element is made from a string.
import { CUTS, FALLBACK, findCut, total, mmss, seatFraction, locate, nextInCut } from './cuts.js';
import { sectionTop, scrollSpan } from './driver.js';
import { showNext, releaseNext } from './furniture.js';
import { state, on } from './state.js';
import { s, channelName } from './strings.js';

const $ = (id) => document.getElementById(id);
const railLink = (n) => document.querySelector(`nav.rail a[data-go="${n}"]`);
// A plain left click: the one main.js turns into a jump.
const plain = (e) => e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

// Wire in main.js after initInfo(), so an open info card takes Escape before the player does, and before start().
export function initOnDemand() {
  const odb = $('odb'), ask0 = $('ask0'), q0 = $('q0'), od = $('od'), q1 = $('q1');
  const talk = $('od-talk'), you = $('od-you'), quote = $('od-q'), yes = $('od-yes'), rundown = $('od-run');
  const tx = $('tx'), msg = $('tx-msg'), left = $('tx-left'), first = $('tx-pause'), second = $('tx-stop');
  const bar = $('tx-bar'), live = $('live');

  // The answer in the dialog: { cut, miss, chip, words }, or null when none is showing.
  let answer = null;
  // The cut on air, or null. `used` is the seconds played; where the page is follows from it through locate().
  // `mode` is 'playing', 'paused' or 'over'; `seg` is the segment last announced; `y` the position last seated.
  let cut = null;
  let raf = 0, last = 0;

  /* ───────── Asking */

  // A channel's name as the rail shows it, with its lang="zh" part where it has one.
  const names = (n) => [...railLink(n).querySelector('.nm').childNodes].map((node) => node.cloneNode(true));

  // A rundown row: the number on the channel's colour, the name, and with motion on the segment's time.
  const row = (n, d) => {
    const li = document.createElement('li'), a = document.createElement('a');
    const num = document.createElement('b'), name = document.createElement('span');
    a.href = '#' + document.querySelector(`[data-ch="${n}"]`).id;
    a.dataset.go = n;
    num.textContent = n;
    name.append(...names(n));
    a.append(num, name);
    if (state.motion) {
      const t = document.createElement('span');
      t.className = 't';
      t.textContent = mmss(d);
      a.append(t);
    }
    li.append(a);
    return li;
  };

  // The bubble, the quote and Yes, in the current language. With motion off nothing can play: the stops instead.
  const paintWords = () => {
    you.textContent = answer.chip ? answer.chip.textContent : answer.words;
    const n = total(answer.cut);
    const t = n === 120 ? s('od.2min') : s('od.sec', { n });
    quote.textContent = (answer.miss ? s('od.nomatch') : '') + (state.motion ? s('od.quote', { t }) : s('od.still'));
    yes.hidden = !state.motion;
  };

  const paintAnswer = () => {
    paintWords();
    rundown.replaceChildren(...answer.cut.segs.map(([n, d]) => row(n, d)));
    talk.hidden = false;
  };

  const focusAnswer = () => (state.motion ? yes : rundown.querySelector('a')).focus();

  // The button's way in, and an empty ask: the dialog with no answer, its field empty and focused.
  const open = () => {
    pause();
    answer = null;
    talk.hidden = true;
    q1.value = '';
    if (!od.open) od.showModal();
    q1.focus();
  };

  // A chip names its cut; words are matched by keyword, and a miss gets everything, said so.
  const ask = (words, chip = null) => {
    if (!chip && !words.trim()) return open();
    pause();
    const k = chip ? Number(chip.dataset.cut) : findCut(words);
    answer = { cut: CUTS[k < 0 ? FALLBACK : k], miss: k < 0, chip, words: words.trim() };
    q1.value = chip ? '' : answer.words;
    paintAnswer();
    if (!od.open) od.showModal();
    focusAnswer();
  };

  /* ───────── Playing */

  // The bar's played share, and the time left while playing (written only when the second changes).
  const meter = () => {
    bar.style.setProperty('--f', `${((cut.used / cut.total) * 100).toFixed(2)}%`);
    const secs = cut.mode === 'playing' ? Math.ceil(cut.total - cut.used) : -1;
    if (secs === cut.left) return;
    cut.left = secs;
    left.textContent = secs < 0 ? '' : s('tx.left', { t: mmss(secs) });
  };

  // The transport's words for the state the cut is in. The language engine rewrites both buttons from their
  // own keys on every change, so this runs then too.
  const paint = () => {
    const { mode } = cut;
    msg.textContent = mode === 'over'
      ? s('tx.over', { t: mmss(cut.total) })
      : s(mode === 'paused' ? 'tx.paused' : 'tx.cut');
    first.textContent = s(mode === 'over' ? 'tx.again' : mode === 'paused' ? 'tx.resume' : 'tx.pause');
    second.textContent = s(mode === 'over' ? 'tx.close' : 'tx.stop');
    cut.left = null;
    meter();
  };

  const end = () => {
    cut.mode = 'over';
    releaseNext();
    live.textContent = s('live.over');
    paint();
  };

  // Moves the cut on by dt seconds and puts the page there: the one place where its time becomes a position.
  const advance = (dt) => {
    cut.used = Math.min(cut.total, cut.used + dt);
    const { i, at } = locate(cut.def, cut.used);
    if (i === cut.def.segs.length) return end(); // the page stays where the last segment left it
    const [n, d] = cut.def.segs[i];
    if (i !== cut.seg) {
      cut.seg = i;
      live.textContent = s('live.now', { n, name: channelName(n) });
    }
    scrollTo({ top: sectionTop(n) + scrollSpan(n) * seatFraction(at, d), behavior: 'instant' });
    // Remember where the page really is: the browser rounds, and clamps at the end of the page.
    cut.y = scrollY;
    showNext(nextInCut(cut.def, cut.used), 'next.cut');
    meter();
  };

  // The loop, one frame at a time. The visitor comes first: a page that moved without the player pauses it.
  const tick = (now) => {
    raf = 0;
    if (!cut || cut.mode !== 'playing') return;
    if (Math.abs(scrollY - cut.y) > 4) return pause();
    // At most 1 s a frame. The cap is for a tab in the background, which gets no frames: back on screen, the cut
    // goes on from where it was, one second later at most, instead of having played while nobody saw it. A slow
    // frame counts in full, so the cut ends on time by the clock. The first frame's time can be a little earlier
    // than the Yes that started it, hence never less than 0.
    advance(Math.min(1, Math.max(0, (now - last) / 1000)));
    last = now;
    if (cut.mode === 'playing') raf = requestAnimationFrame(tick);
  };

  // Seats the page where the cut is and runs the loop: one loop, ever.
  const roll = () => {
    cancelAnimationFrame(raf);
    last = performance.now();
    advance(0);
    raf = requestAnimationFrame(tick);
  };

  const pause = () => {
    if (!cut || cut.mode !== 'playing') return;
    cut.mode = 'paused';
    cancelAnimationFrame(raf);
    raf = 0;
    releaseNext();
    paint();
  };

  const resume = () => {
    cut.mode = 'playing';
    paint();
    roll();
  };

  // Ends the cut and takes the transport away. Focus inside the transport goes to the On demand button. After a
  // jump, focus is the jump's to move, and the bumper is given back only once the click is over: given back now,
  // the furniture's own rule could renumber the very bumper being clicked before main.js reads where to go.
  const stop = (byJump = false) => {
    if (!cut) return;
    const inside = tx.contains(document.activeElement);
    cut = null;
    cancelAnimationFrame(raf);
    raf = 0;
    tx.hidden = bar.hidden = true;
    live.textContent = '';
    if (byJump) {
      setTimeout(() => { if (!cut) releaseNext(); });
      return;
    }
    releaseNext();
    if (inside) odb.focus();
  };

  // Yes: a new cut replaces any other.
  const play = (def) => {
    stop();
    cut = { def, total: total(def), used: 0, seg: -1, y: 0, mode: 'playing', left: null };
    bar.replaceChildren(...def.segs.map(([n, d]) => {
      const span = document.createElement('span');
      span.style.setProperty('--c', railLink(n).style.getPropertyValue('--c'));
      span.style.flex = String(d);
      return span;
    }));
    tx.hidden = bar.hidden = false;
    paint();
    // Not back to the field that asked: on channel 0 it goes inert once the cut leaves.
    first.focus({ preventScroll: true });
    roll();
  };

  /* ───────── Wiring */

  ask0.addEventListener('submit', (e) => {
    e.preventDefault();
    const words = q0.value;
    q0.value = '';
    ask(words);
  });
  $('ask1').addEventListener('submit', (e) => {
    e.preventDefault();
    ask(q1.value);
  });
  od.querySelectorAll('[data-cut]').forEach((chip) => chip.addEventListener('click', () => ask('', chip)));
  odb.addEventListener('click', open);
  yes.addEventListener('click', () => {
    od.close();
    play(answer.cut);
  });
  // A stop chosen from the rundown closes the dialog first, so it hands focus back before main.js's jump moves it
  // to the channel's heading.
  rundown.addEventListener('click', (e) => { if (e.target.closest('a[data-go]') && plain(e)) od.close(); });

  first.addEventListener('click', () => {
    if (cut.mode === 'playing') pause();
    else if (cut.mode === 'paused') resume();
    else {
      // Pick another: the dialog opens from the On demand button, and hands focus back to it.
      stop();
      odb.focus();
      open();
    }
  });
  second.addEventListener('click', () => stop());

  // The visitor takes over: a scroll key, the wheel, a swipe, or a card opened to read (the page must not
  // change channel under it).
  on('remote', pause);
  addEventListener('wheel', pause, { passive: true });
  // A finger that moves is a swipe, except on a control (a link, a button, a Details summary): a tap there may
  // move a few pixels, and its click must find the control as it was, Pause still Pause, the bumper still on
  // its channel. Such a touch pauses once it has gone further than a tap can (16 px), as a slow swipe does.
  let from = null;
  addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    from = e.target.closest('a, button, summary') ? [t.clientX, t.clientY] : null;
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (!from || Math.hypot(t.clientX - from[0], t.clientY - from[1]) > 16) pause();
  }, { passive: true });
  document.addEventListener('toggle', (e) => { if (e.target.localName === 'details' && e.target.open) pause(); }, true);

  // A jump to a channel ends the cut before main.js makes it.
  document.addEventListener('click', (e) => { if (cut && plain(e) && e.target.closest('[data-go]')) stop(true); }, true);

  // Escape that closed a dialog or an info card has done its work; the next one ends the cut.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !cut || e.defaultPrevented) return;
    if (e.target.closest('dialog') || document.querySelector('dialog[open]')) return;
    stop();
  });

  // Nothing plays by itself on the plain page. An answer showing is drawn again for the new state.
  on('motion', (isOn) => {
    if (!isOn) stop();
    if (!answer) return;
    const inside = talk.contains(document.activeElement);
    paintAnswer();
    if (inside) focusAnswer();
  });

  document.addEventListener('langchange', () => {
    if (cut) paint();
    if (!answer) return;
    paintWords();
    rundown.querySelectorAll('a').forEach((a) => a.children[1].replaceChildren(...names(a.dataset.go)));
  });

  // Works with motion on or off: the plain page gets the stops.
  odb.hidden = false;
  ask0.hidden = false;
}
