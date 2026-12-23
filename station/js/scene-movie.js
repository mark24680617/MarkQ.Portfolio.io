// Channel 1: the brief types itself, the quote and the seven steps come up, the film frame fills stage by
// stage, then the film plays and the product's card takes the chat's place. CSS draws nearly all of it from
// the section's --p. This writes the typed text, the class .made (the card is up, so its link takes clicks),
// the stage pictures and the poster the first time the scene moves, and starts and stops the clip. With
// motion off it draws the finished state: the whole sentence, no class, the clip stopped.
// Imports nothing that touches the page on load, so node can test `typed` and `cardTakesClicks`.
import { clamp } from './maths.js';
import { state, on } from './state.js';
import { s } from './strings.js';
import { syncVideo } from './video.js';

// The part of the brief typed at progress p: nothing up to 0.06, all of it from 0.21. Counted in code
// points, so a Chinese brief types one character at a time and no character is ever split.
export const typed = (text, p) => {
  const chars = [...text];
  return chars.slice(0, Math.round(chars.length * clamp((p - 0.06) / 0.15))).join('');
};

// Whether the card takes clicks at progress p (the class .made): once it is half shown. channels.css fades it in
// with --f, from p .77 over .04 on a laptop and from .76 over .03 on the phone station (1000 px wide and under).
export const cardTakesClicks = (p, phone) => p >= (phone ? 0.775 : 0.79);

export function initMovie() {
  const sec = document.getElementById('make-me-a-movie');
  const box = document.getElementById('typed');
  // The untyped rest of the sentence, kept in place but unseen, so the bubble has its final size from the
  // first letter and no word jumps to the next line as it is typed. A screen reader hears neither part: both are
  // aria-hidden, and a visually hidden copy in the bubble (index.html) reads the whole sentence once.
  const rest = sec.querySelector('.m-rest');
  const pictures = [...sec.querySelectorAll('img[data-src]')];
  const video = sec.querySelector('video');
  // The driver's last progress for channel 1. It resets to 0 when motion turns off, as the driver's does.
  let p = 0, loaded = false;
  const narrow = matchMedia('(max-width: 1000px)'); // channels.css's own rule

  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };

  const render = () => {
    const brief = s('movie.brief');
    if (!state.motion) {
      write(box, brief);
      write(rest, '');
      sec.classList.remove('made');
      syncVideo(video, false);
      return;
    }
    // Not in the markup, so neither the plain page nor the first screen requests them.
    if (!loaded && p > 0) {
      loaded = true;
      pictures.forEach((img) => { img.src = img.dataset.src; });
      video.poster = video.dataset.poster;
    }
    const shown = typed(brief, p);
    write(box, shown);
    write(rest, brief.slice(shown.length));
    sec.classList.toggle('made', cardTakesClicks(p, narrow.matches));
    syncVideo(video, state.channel === 1 && p > 0.76);
  };

  on('progress', (n, v) => {
    if (n !== 1) return;
    p = v;
    render();
  });
  // Once the visitor scrolls on, channel 1 sits at progress 1 and sends nothing more: the change of
  // channel is what stops the clip.
  on('channel', render);
  on('motion', (isOn) => {
    if (!isOn) p = 0;
    render();
  });
  on('measure', render);
  // The engine has just put the whole sentence back into #typed, in the new language.
  document.addEventListener('langchange', render);
  render();
}
