# Mark Qiu — Personal Portfolio

A single-page portfolio for myself.

## Highlights

- **The home page is a television station** — a test card, then seven channels, each a pinned scene that plays as you scroll, with 3D objects: a wall of TV sets, a road, a bar, a sun and a guitar. An On demand player quotes the length of a cut, then plays it. With reduced motion on, or after you pause it, the same content shows as a plain page
- **LUQ LABS products** — Ten Thousand Suns (3D exhibition), Lu Xun & Han Pictorial Art (client exhibition), CitizenReady AI, Rental Note, and Shunlu (carpool board, iOS)
- **Experience & projects** — work history plus notable projects (Make Me a Movie, CocktailSteps, Find a Job, LineCanary, LicenseLink, WFC)
- **Education** — B.S. Informatics, UC Irvine; Harvard Business School Foundry
- **Photography** — an interactive globe and a full gallery of landscapes across 20+ destinations
- **Bilingual** — an EN/中文 switch on both pages; English is the default and `?lang=zh` is shareable

## Tech

Plain **HTML / CSS / vanilla JavaScript** — no build step. The only libraries are cobe for the globe (loaded from esm.sh by `globe.js`) and Three.js, for the gallery and, in a trimmed copy under `station/vendor/`, for the home page's 3D. Motion is one scroll listener that writes each channel's progress to a CSS variable. The home page's fonts are self-hosted.

- `index.html` — the station page: all the markup and all the English copy
- `station/station.css`, `station/channels.css` — the station's styles: the shared layer, then one rule set per scene. `gl.css` and `bar.css` place the 3D; `text.css` is for the Chinese text page
- `station/js/gl*.js`, `station/models/` — the 3D objects, drawn by one WebGL canvas that moves between the scenes; the models are made in Blender
- `station/bar/` — the bar on channel 3: 97 frames rendered in Blender, played by the scroll
- `station/js/` — native ES modules. `maths.js`, `wall.js`, `cuts.js`, `anchors.js` and `sunpoints.js` are pure functions with unit tests; `driver.js` reads the scroll; `scene-*.js` is one scene each; `guide.js`, `info.js`, `furniture.js` and `ondemand.js` are the guide, the info cards, the page's controls and the On demand dialog; `main.js` wires them together
- `station/fonts/`, `station/img/`, `station/media/` — self-hosted fonts with their licences, pictures, and the demo clip
- `gallery.html`, `gallery.js` — photo gallery with lightbox (Three.js)
- `globe.js` — interactive 3D globe (cobe)
- `index.md`, `zh/index.md`, `zh/index.html`, `llms.txt`, `sitemap.xml` — the site as text, for search engines and
  agents that run no scripts. `tools/text.mjs` makes them, and the structured data in `index.html`, from the page's own copy
- `robots.txt` lets every crawler in, `.nojekyll` makes GitHub Pages serve the `.md` files as they are, and the
  32-character `.txt` file proves to IndexNow that the site is ours
- `i18n-zh.js`, `i18n.js` — EN/中文 switch. English is the authored default and
  lives in the HTML; `i18n-zh.js` holds only the Chinese. `?lang=zh` deep-links
  into Chinese and the choice persists in `localStorage`.

Run `node --test tests/` to run every test.

Run `node tools/text.mjs` after any copy change, in English or Chinese: it rewrites the
text files and dates the changed pages in the sitemap.
`tests/text.test.mjs` fails while they are out of date.

Run the translation gate with `node --test tests/i18n.test.mjs` before committing
any copy change. It fails on a missing key, a key nothing uses, English left
unmarked in text or in a translatable attribute, a stale allow-list entry, and
markup nested where the engine would destroy it.

Run `node --test tests/gallery.test.mjs` after adding photos. It fails when a
listed file is missing, when one location's photos are split apart in
`gallery.js`, or when the gallery stops playing them in that order.

## Preview

The page uses ES modules, so it has to be served over http; a `file:` address will not load them. From the repository root:

```
npx http-server -a 127.0.0.1 -p 8000 -c-1
```

Then open http://127.0.0.1:8000/. The demo clip is requested with byte ranges, which Safari requires, so use a server that answers them. `http-server` does. `python3 -m http.server` does not: it answered the clip with 200 where a range request needs 206.

`station/img/share.png` is a capture of the first screen at 1200 by 630. I take it again whenever the first screen changes.
