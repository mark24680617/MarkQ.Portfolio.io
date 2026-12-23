import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { build, URL_ROOT } from '../tools/text.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(ROOT + f, 'utf8');
const MADE = build(read);
const PAGES = { en: read('index.html'), zh: read('zh/index.html'), gallery: read('gallery.html') };
const all = (src, re) => [...src.matchAll(re)].map((m) => m[1]);
const localFile = (url) => { const p = url.slice(URL_ROOT.length).replace(/[?#].*/, ''); return ROOT + (p === '' || p.endsWith('/') ? p + 'index.html' : p); };

test('the text files are what tools/text.mjs makes from the page today; if this fails, run node tools/text.mjs', () => {
  assert.deepEqual(Object.keys(MADE).sort(), ['index.html', 'index.md', 'llms.txt', 'sitemap.xml', 'zh/index.html', 'zh/index.md']);
  for (const [file, text] of Object.entries(MADE)) assert.equal(read(file), text, `${file} is out of date`);
});

test('the text has every product, job, project and school, in English and in Chinese, with nothing left over from the markup', () => {
  for (const [file, name] of [['index.md', 'Mark Qiu (邱天承)'], ['zh/index.md', '邱天承（Mark Qiu）']]) {
    const md = read(file);
    assert.ok(md.startsWith(`# ${name}\n`), `${file} does not open with both names`);
    assert.equal(all(md, /^(### )/gm).length, 4 + 15, `${file}: four products and the guide's fifteen blocks`);
    assert.doesNotMatch(md, /<\/?[a-z]|&[a-z]+;|undefined|↗| {2}|\n{3}/, `${file} has leftovers`);
    for (const a of all(PAGES.en, /<p class="links">([\s\S]*?)<\/p>/g).flatMap((p) => all(p, /href="([^"]+)"/g))) assert.ok(md.includes(`](${a})`), `${file} is missing the link ${a}`);
  }
  const latin = read('zh/index.md').split('\n').filter((l) => /[A-Za-z]{3,} [a-z]{3,} [a-z]{3,}/.test(l) && !/[一-鿿]/.test(l));
  assert.deepEqual(latin, [], 'an English sentence in the Chinese text');
});

// Strings of the page that the text leaves out on purpose: labels, and lines that say again what stands beside them.
const LEFT_OUT = ['info.more', 'ch.5', 'g.st', 'luqlabs.tagline', 'luqlabs.citizenready.badge', 'luqlabs.rental.badge',
  'exp.luqlabs.title', 'exp.luqlabs.meta', 'exp.phoenix.title', 'exp.phoenix.meta', 'exp.bilibili.title', 'exp.bilibili.meta', 'exp.socccd.title', 'exp.socccd.meta'];

test('no line of the copy is lost on the way: every string of the info cards and the guide is in both texts, or is named above as left out', () => {
  const box = { window: {} };
  runInContext(read('i18n-zh.js'), createContext(box));
  const plain = (h) => h.replace(/<[^>]*>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/[↗→]/g, '').replace(/\s+/g, ' ').trim();
  const guide = PAGES.en.slice(PAGES.en.indexOf('id="guide"'), PAGES.en.indexOf('id="outside"'));
  const cards = all(PAGES.en, /(<details class="info">[\s\S]*?<\/details>)/g).join('') + all(PAGES.en, /(<p class="st"[\s\S]*?<\/p>)/g).join('') + guide;
  const [en, zh] = [read('index.md'), read('zh/index.md')], unused = new Set(LEFT_OUT);
  let seen = 0;
  for (const [, , key, inner] of cards.matchAll(/<(\w+)[^>]*\sdata-i18n(?:-html)?="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)) {
    if (LEFT_OUT.includes(key)) { unused.delete(key); continue; }
    seen++;
    // A project's one-line version gives way to its long description.
    if (/^g\.(citizen|rental|findajob|linecanary|luxun|licenselink|wfc)$/.test(key)) continue;
    assert.ok(en.includes(plain(inner)), `index.md lost ${key}: ${plain(inner)}`);
    assert.ok(zh.includes(plain(box.window.MQ_I18N_ZH[key])), `zh/index.md lost ${key}`);
  }
  assert.ok(seen > 80, `only ${seen} strings were compared`);
  assert.deepEqual([...unused], [], 'LEFT_OUT names strings the page no longer has');
  for (const tag of all(cards, /<span class="tag">([^<]*)<\/span>/g)) for (const md of [en, zh]) assert.ok(md.includes(plain(tag)), `the tag ${tag} is lost`);
});

test('the Chinese page carries both names in its title', () => {
  assert.match(PAGES.zh, /<title>邱天承（Mark Qiu），产品工程师<\/title>/);
});

test('a reader without scripts finds the Chinese page and the Chinese name on the home page, and the page in llms.txt', () => {
  assert.match(PAGES.en.replace(/<script[\s\S]*?<\/script>/g, ''), /<a href="zh\/" hreflang="zh-Hans" lang="zh">[^<]*邱天承[^<]*<\/a>/);
  assert.ok(read('llms.txt').includes(`](${URL_ROOT}zh/)`));
  assert.ok(read('zh/index.md').includes(`](${URL_ROOT}zh/)`), 'without scripts /?lang=zh is the English page');
});

test('both language pages name each other and themselves, and each names itself as the address to index', () => {
  for (const [lang, url] of [['en', URL_ROOT], ['zh', URL_ROOT + 'zh/']]) {
    const head = PAGES[lang].slice(0, PAGES[lang].indexOf('</head>'));
    assert.deepEqual(all(head, /<link rel="canonical" href="([^"]+)">/g), [url]);
    const pairs = [...head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]);
    assert.deepEqual(pairs, [['en', URL_ROOT], ['zh-Hans', URL_ROOT + 'zh/'], ['x-default', URL_ROOT]]);
  }
  assert.deepEqual(all(PAGES.gallery, /<link rel="canonical" href="([^"]+)">/g), [URL_ROOT + 'gallery.html']);
});

test('the structured data parses, is about one person, and says only what the page says', () => {
  const text = PAGES.en.replace(/<script[\s\S]*?<\/script>/g, '');
  for (const lang of ['en', 'zh']) {
    const blocks = all(PAGES[lang], /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
    assert.equal(blocks.length, 1);
    const graph = JSON.parse(blocks[0])['@graph'];
    const person = graph.find((n) => n['@type'] === 'ProfilePage').mainEntity;
    assert.equal(person['@id'], URL_ROOT + '#mark');
    assert.deepEqual([person.name, person.alternateName].sort(), ['Mark Qiu', '邱天承']);
    for (const url of [...person.sameAs, ...graph.filter((n) => n.creator).map((n) => n.url)]) assert.ok(text.includes(`href="${url}"`), `${url} is not on the page`);
    for (const org of [...person.worksFor, person.alumniOf]) assert.ok(PAGES[lang].replace(/<script[\s\S]*?<\/script>/g, '').includes(org.name), `${org.name} is not on the ${lang} page`);
    assert.ok(read(lang === 'zh' ? 'zh/index.md' : 'index.md').split('\n')[4].includes(person.jobTitle), 'the job title is not the one in the opening line');
    assert.ok(person.sameAs.every((u) => /linkedin\.com\/in\/|github\.com\//.test(u)), 'sameAs is for profiles of the person');
    assert.doesNotMatch(blocks[0], /@gmail|Harvard|哈佛/, 'no address to harvest, and the Foundry programme is not a degree');
  }
});

test('the current jobs, the school and the profiles are chosen by what the page says, not by their place in it', () => {
  const graphOf = (change) => {
    const made = build((f) => f === 'index.html' ? change(PAGES.en) : read(f));
    return JSON.parse(all(made['index.html'], /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)[0])['@graph'][1].mainEntity;
  };
  const jobs = (p) => p.worksFor.map((o) => o.name);
  assert.deepEqual(jobs(graphOf((h) => h)), ['LUQ LABS', 'Phoenix TV US']);
  assert.deepEqual(jobs(graphOf((h) => h.replace('2026 to now, part-time', '2026, part-time'))), ['LUQ LABS']);
  const old = '<article class="g-b"><span class="when">2021</span><h4>Old Job</h4><p>Clerk.</p></article>';
  assert.deepEqual(jobs(graphOf((h) => h.replace('<article class="g-b">', old + '<article class="g-b">'))), ['LUQ LABS', 'Phoenix TV US']);
  assert.equal(graphOf((h) => h.replace('<li><a href="mailto:', '<li><a href="https://luqlabs.com">LUQ LABS</a></li><li><a href="mailto:')).sameAs.length, 2);
  assert.match(read('index.md'), /### LUQ LABS\n\n[^\n]+\n\nFounder\./, 'llms.txt calls Mark Qiu the founder');
  assert.throws(() => graphOf((h) => h.replaceAll('https://shunlu.app/', 'https://www.shunlu.app/')), /shunlu/, 'a product moved and its llms.txt address did not');
  assert.throws(() => graphOf((h) => h.replace('&rsquo;', '&#8217;')), /&#8217;/, 'an entity the tool cannot read');
});

test('the sitemap keeps a page\'s date until its text changes', () => {
  const dates = (change) => all(build((f) => f === 'index.html' ? change(PAGES.en) : read(f), '2030-01-01')['sitemap.xml'], /<lastmod>([^<]*)/g);
  assert.deepEqual(dates((h) => h), all(read('sitemap.xml'), /<lastmod>([^<]*)/g));
  assert.deepEqual(dates((h) => h.replace('Handle IT for', 'Run IT for')), ['2030-01-01', all(read('sitemap.xml'), /<lastmod>([^<]*)/g)[1]]);
});

test('crawlers are let in, find the sitemap, and every address in it is a file here that allows indexing', () => {
  const robots = read('robots.txt');
  assert.match(robots, /^User-agent: \*\nAllow: \/$/m);
  assert.doesNotMatch(robots, /^Disallow: \S/m);
  assert.ok(robots.includes(`Sitemap: ${URL_ROOT}sitemap.xml`));
  const urls = all(read('sitemap.xml'), /<loc>([^<]+)<\/loc>/g);
  assert.deepEqual(urls, [URL_ROOT, URL_ROOT + 'zh/', URL_ROOT + 'gallery.html']);
  for (const u of urls) assert.doesNotMatch(readFileSync(localFile(u), 'utf8'), /noindex/, u);
  const links = ['llms.txt', 'index.md', 'zh/index.md', 'zh/index.html'].flatMap((f) => all(read(f), /(https:\/\/markqiu\.me\/[^\s)"<]*)/g));
  for (const u of links) assert.ok(existsSync(localFile(u)), `${u} has no file`);
  assert.ok(existsSync(ROOT + '.nojekyll'), 'without .nojekyll GitHub Pages turns index.md into a second index.html');
});

test('a page that asks not to be indexed is named in none of these files', () => {
  const quiet = readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`${ROOT}${d.name}/index.html`) && read(`${d.name}/index.html`).includes('noindex')).map((d) => d.name);
  for (const f of ['robots.txt', 'README.md', ...Object.keys(MADE)]) for (const name of quiet) assert.ok(!read(f).toLowerCase().includes(name), `${f} names ${name}`);
});

test('the IndexNow key file holds its own name', () => {
  const keys = readdirSync(ROOT).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  assert.equal(keys.length, 1);
  assert.equal(read(keys[0]).trim(), keys[0].slice(0, 32));
});
