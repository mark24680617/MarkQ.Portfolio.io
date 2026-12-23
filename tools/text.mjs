/* The page as text, for search engines and agents that run no scripts: node tools/text.mjs
   It reads the copy out of index.html and i18n-zh.js and writes index.md, zh/index.md, zh/index.html, llms.txt,
   sitemap.xml and the structured data inside index.html. Nothing here is copy of its own except the labels in SAY.
   Run it after any copy change; tests/text.test.mjs fails until you do. */
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';

export const URL_ROOT = 'https://markqiu.me/';
const ME = URL_ROOT + '#mark';
const NAMES = { en: 'Mark Qiu', zh: '邱天承' };
const both = (lang) => lang === 'zh' ? `${NAMES.zh}（${NAMES.en}）` : `${NAMES.en} (${NAMES.zh})`;
const SAY = {
  en: { products: 'Products', built: 'Built with', tags: 'Tags', links: 'Links', site: 'The full site, in English and Chinese', other: 'This text in Chinese', gallery: 'Photo gallery', colon: ': ', comma: ', ' },
  zh: { products: '产品', built: '技术栈', tags: '标签', links: '链接', site: '中文网页', other: '英文文字版', gallery: '摄影相册', colon: '：', comma: '、', open: '打开完整网站', english: 'English' },
};
// Products that publish a page of their own for agents.
const FOR_AGENTS = { 'https://makemeamovie.app/': 'https://makemeamovie.app/llms.txt', 'https://shunlu.app/': 'https://shunlu.app/llms.txt' };

/* ───────── index.html as a tree: just enough HTML for this one well-formed page */
const VOID = new Set(['area', 'br', 'hr', 'img', 'input', 'link', 'meta', 'source']);
const ENTITIES = { amp: '&', copy: '©', rsquo: '’', larr: '←', middot: '·', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
const decode = (s) => s.replace(/&(#?\w+);/g, (m, name) => {
  if (!ENTITIES[name]) throw new Error(`tools/text.mjs cannot read ${m}: add it to ENTITIES`);
  return ENTITIES[name];
});
function parse(html) {
  const root = { tag: '', attrs: {}, kids: [] }, open = [root];
  const src = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/g, '');
  let last = 0;
  for (const m of src.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|[^>"])*?)(\/?)>/g)) {
    open.at(-1).kids.push(decode(src.slice(last, m.index)));
    last = m.index + m[0].length;
    const tag = m[2].toLowerCase();
    if (m[1]) { while (open.length > 1 && open.pop().tag !== tag); continue; }
    const node = { tag, attrs: {}, kids: [] };
    for (const a of m[3].matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) node.attrs[a[1]] = decode(a[2] ?? '');
    open.at(-1).kids.push(node);
    if (!m[4] && !VOID.has(tag)) open.push(node);
  }
  return root;
}
const isA = (n, sel) => sel[0] === '.' ? (n.attrs.class || '').split(' ').includes(sel.slice(1)) : sel[0] === '#' ? n.attrs.id === sel.slice(1) : n.tag === sel;
const find = (n, sel) => n.kids.flatMap((k) => typeof k === 'string' ? [] : [...(isA(k, sel) ? [k] : []), ...find(k, sel)]);

/* ───────── What the page says, in one language */
function edition(tree, lang, zh) {
  const say = (key) => lang === 'zh' && Object.hasOwn(zh, key) ? decode(zh[key]) : undefined;
  const raw = (n) => typeof n === 'string' ? n : n.attrs['aria-hidden'] === 'true' ? ''
    : say(n.attrs['data-i18n'] ?? n.attrs['data-i18n-html'] ?? '') ?? n.kids.map(raw).join('');
  const text = (n) => n ? raw(n).replace(/<\/?[a-z][^>]*>/g, '').replace(/[↗→]/g, '').replace(/\s+/g, ' ').trim() : '';
  const one = (n, sel) => text(find(n, sel)[0]);
  const links = (n) => find(n, '.links').flatMap((p) => find(p, 'a')).map((a) => ({ label: text(a), href: a.attrs.href }));
  // The paragraphs of an info card that are prose: not its label, its dates or its links.
  const prose = (n) => find(n, '.info-body').flatMap((b) => find(b, 'p')).filter((p) => !p.attrs.class).map(text);
  const tags = (n, sel) => find(n, sel).map(text);
  const meta = find(tree, 'meta').find((m) => m.attrs.name === 'description');
  const products = find(tree, '.ch').filter((c) => c.attrs['data-ch'] >= 1 && c.attrs['data-ch'] <= 4).map((c) => ({
    n: c.attrs['data-ch'], style: c.attrs.style.replace(/--len:[^;]*;/, ''), name: one(c, 'h2'), status: one(c, '.st'), prose: prose(c), points: find(c, '.badge').map(text),
    built: find(find(c, '.credits')[0], 'span').slice(1).map(text), tags: [...tags(c, '.lbl'), ...tags(c, '.tag')], links: links(c), url: find(c, '.go')[0].attrs.href,
  }));
  const groups = [];
  const walk = (n) => n.kids.forEach((k) => {
    if (typeof k === 'string') return;
    if (isA(k, '.g-h')) groups.push({ key: k.attrs['data-i18n'], title: text(k), entries: [] });
    else if (k.tag !== 'article') walk(k);
    else {
      const full = prose(k), short = one(k, 'p'), project = groups.at(-1).key === 'g.shipped';
      // A job or a school reads as its line and its details, a project as its long description alone.
      groups.at(-1).entries.push({ when: one(k, '.when'), name: one(k, 'h4'), prose: project && full.length ? full : [short, ...full], points: tags(k, 'li'), tags: tags(k, '.tag'), links: links(k) });
    }
  });
  walk(find(tree, '#guide')[0]);
  const out = find(tree, '#outside')[0], off = find(tree, '#say-hello')[0];
  return {
    lang, name: one(tree, 'h1'), title: lang === 'zh' ? one(tree, 'title').replace(NAMES.zh, both('zh')) : one(tree, 'title'), description: say('head.description') ?? meta.attrs.content, statement: one(tree, '.who'), products, groups,
    outside: { title: one(out, 'h2'), prose: `${one(out, '.o-copy')}${lang === 'zh' ? '' : ' '}${one(out, '.st')}${lang === 'zh' ? '。' : '. '}${one(off, '.guitar')}` },
    contact: { title: one(off, 'h2'), links: find(off, 'li').flatMap((li) => find(li, 'a')).map((a) => ({ label: text(a), href: a.attrs.href })) },
  };
}

/* ───────── The files */
const mdLinks = (links, L) => links.map((l) => `[${l.label}](${l.href})`).join(L.comma);
function markdown(e) {
  const L = SAY[e.lang], other = e.lang === 'en' ? 'zh/index.md' : 'index.md';
  const block = (name, x) => [`### ${name}`, ...(x.status ? [x.status] : []), ...x.prose,
    [...x.points, ...(x.built ? [`${L.built}${L.colon}${x.built.join(L.comma)}`] : []), ...(x.tags.length ? [`${L.tags}${L.colon}${x.tags.join(L.comma)}`] : []), ...(x.links.length ? [`${L.links}${L.colon}${mdLinks(x.links, L)}`] : [])].map((p) => `- ${p}`).join('\n')];
  return [`# ${both(e.lang)}`, `> ${e.description}`, e.statement,
    [`- [${L.site}](${URL_ROOT}${e.lang === 'zh' ? 'zh/' : ''})`, `- [${L.other}](${URL_ROOT}${other})`, ...e.contact.links.map((l) => `- [${l.label}](${l.href})`)].join('\n'),
    `## ${L.products}`, ...e.products.flatMap((p) => block(p.name, p)),
    ...e.groups.flatMap((g) => [`## ${g.title}`, ...g.entries.flatMap((x) => block(x.name, { ...x, status: x.when }))]),
    `## ${e.outside.title}`, e.outside.prose, `- [${L.gallery}](${URL_ROOT}gallery.html)`].filter(Boolean).join('\n\n') + '\n';
}

function llms(e, zh, gallery) {
  for (const url in FOR_AGENTS) if (!e.products.some((p) => p.url === url)) throw new Error(`tools/text.mjs: ${url} in FOR_AGENTS is not a product on the page`);
  return `# ${e.name}

> ${e.description}

${e.name} (${zh.name} in Chinese) is the founder of LUQ LABS. The home page is an animated TV station; the text versions below hold its main text without the pictures.

## The site

- [Everything as text, in English](${URL_ROOT}index.md): products, work history, other projects, school and contact links
- [中文文字版](${URL_ROOT}zh/index.md): 产品、工作经历、其他作品、学校和联系方式
- [中文网页](${URL_ROOT}zh/): 同样的内容，网页形式
- [Home page](${URL_ROOT}): the full site, in English and Chinese
- [Photo gallery](${URL_ROOT}gallery.html): ${gallery}

## Products

${e.products.map((p) => `- [${p.name}](${p.url}): ${p.status}`).join('\n')}

## The products' own pages for agents

${e.products.filter((p) => FOR_AGENTS[p.url]).map((p) => `- [${p.name}](${FOR_AGENTS[p.url]})`).join('\n')}

## Contact

${e.contact.links.map((l) => `- [${l.label}](${l.href})`).join('\n')}
`;
}

function structured(e) {
  const zh = e.lang === 'zh', page = zh ? URL_ROOT + 'zh/' : URL_ROOT, inLanguage = zh ? 'zh-Hans' : 'en';
  const group = (key) => e.groups.find((g) => g.key === key).entries;
  const jobs = group('g.work').filter((j) => /to now|至今/.test(j.when)), college = group('g.school').find((s) => /Bachelor|学士|本科/.test(s.prose.join(' ')));
  const person = {
    '@type': 'Person', '@id': ME, name: NAMES[e.lang], alternateName: NAMES[zh ? 'en' : 'zh'], url: URL_ROOT, jobTitle: e.title.split(/, |，/).at(-1), description: e.description,
    sameAs: e.contact.links.map((l) => l.href).filter((h) => /linkedin\.com\/in\/|github\.com\//.test(h)),
    worksFor: jobs.map((j) => ({ '@type': 'Organization', name: j.name, url: j.links[0]?.href })),
    alumniOf: { '@type': 'CollegeOrUniversity', name: college.name },
  };
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', '@id': URL_ROOT + '#site', url: URL_ROOT, name: NAMES.en, alternateName: NAMES.zh, inLanguage: ['en', 'zh-Hans'], publisher: { '@id': ME } },
    { '@type': 'ProfilePage', '@id': page + '#page', url: page, name: e.title, description: e.description, inLanguage, isPartOf: { '@id': URL_ROOT + '#site' }, mainEntity: person },
    ...e.products.map((p) => ({ '@type': 'CreativeWork', name: p.name, url: p.url, description: p.prose[0], creator: { '@id': ME } })),
  ] }).replace(/</g, '\\u003c');
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function chinesePage(e, css) {
  const L = SAY.zh, a = (l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`, p = (s) => `<p>${esc(s)}</p>`;
  const rest = (x) => [x.points.length ? `<ul>${x.points.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : '', x.built ? `<p class="built">${L.built}${L.colon}${x.built.map(esc).join(L.comma)}</p>` : '', x.tags.length ? `<p class="built">${L.tags}${L.colon}${x.tags.map(esc).join(L.comma)}</p>` : '', x.links.length ? `<p class="links">${x.links.map(a).join(' ')}</p>` : ''];
  const lines = (...s) => s.flat().filter(Boolean).join('\n');
  return `<!doctype html>
<!-- Made by tools/text.mjs from index.html and i18n-zh.js. Change those and run it again. -->
<html lang="zh-Hans">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(e.title)}</title>
<meta name="author" content="${e.name}">
<meta name="description" content="${esc(e.description)}">
<meta name="robots" content="max-snippet:-1, max-image-preview:large">
<link rel="canonical" href="${URL_ROOT}zh/">
<link rel="alternate" hreflang="en" href="${URL_ROOT}">
<link rel="alternate" hreflang="zh-Hans" href="${URL_ROOT}zh/">
<link rel="alternate" hreflang="x-default" href="${URL_ROOT}">
<link rel="alternate" type="text/markdown" href="/zh/index.md">
<link rel="describedby" type="text/markdown" href="/llms.txt">
<meta property="og:type" content="website">
<meta property="og:url" content="${URL_ROOT}zh/">
<meta property="og:title" content="${esc(e.title)}">
<meta property="og:description" content="${esc(e.description)}">
<meta property="og:image" content="${URL_ROOT}station/img/share.png">
<meta property="og:locale" content="zh_CN">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/station/img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${css}">
<script type="application/ld+json">${structured(e)}</script>
</head>
<body>
<header>
<h1>${esc(e.name)} <span lang="en">${NAMES.en}</span></h1>
${p(e.statement)}
<p class="open"><a href="/?lang=zh">${L.open}</a> <a href="/?lang=en" lang="en">${L.english}</a></p>
</header>
<main>
${e.products.map((x) => lines(`<section style="${esc(x.style)}">`, `<h2><b>${x.n}</b> ${esc(x.name)}</h2>`, `<p class="st">${esc(x.status)}</p>`, x.prose.map(p), rest(x), '</section>')).join('\n')}
${e.groups.map((g) => lines('<section class="list" style="--c:#2EC4B6;--ink:#000">', `<h2>${esc(g.title)}</h2>`, g.entries.map((x) => lines('<article>', `<p class="when">${esc(x.when)}</p>`, `<h3>${esc(x.name)}</h3>`, x.prose.map(p), rest(x), '</article>')), '</section>')).join('\n')}
<section style="--c:#2B59E0;--ink:#fff">
<h2>${esc(e.outside.title)}</h2>
${p(e.outside.prose)}
<p class="links"><a href="/gallery.html?lang=zh">${L.gallery}</a></p>
</section>
</main>
<footer style="--c:#D9D7CF;--ink:#000">
<h2>${esc(e.contact.title)}</h2>
<p class="links">${e.contact.links.map(a).join(' ')}</p>
</footer>
</body>
</html>
`;
}

const sitemap = (home, chinese) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${URL_ROOT}</loc><lastmod>${home}</lastmod></url>
  <url><loc>${URL_ROOT}zh/</loc><lastmod>${chinese}</lastmod></url>
  <url><loc>${URL_ROOT}gallery.html</loc></url>
</urlset>
`;

/** Every file this makes, by path. `read` returns a file of the repository as text; A page whose text has
    changed since the last run gets `day` in the sitemap; the others keep their date. */
export function build(read, day = '') {
  const page = read('index.html'), tree = parse(page), box = { window: {} };
  runInContext(read('i18n-zh.js'), createContext(box));
  const en = edition(tree, 'en'), zh = edition(tree, 'zh', box.window.MQ_I18N_ZH);
  const made = {
    'index.html': page.replace(/(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (m, a, b) => a + structured(en) + b),
    'index.md': markdown(en), 'zh/index.md': markdown(zh), 'zh/index.html': chinesePage(zh, '/station/text.css'), 'llms.txt': llms(en, zh, find(parse(read('gallery.html')), 'meta').find((m) => m.attrs.name === 'description').attrs.content),
  };
  const dated = [...read('sitemap.xml').matchAll(/<lastmod>([^<]*)/g)].map((m) => m[1]), same = (file) => made[file] === read(file);
  return { ...made, 'sitemap.xml': sitemap(same('index.html') && same('index.md') ? dated[0] : day, same('zh/index.html') ? dated[1] : day) };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url)), day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  mkdirSync(root + 'zh', { recursive: true });
  for (const [file, text] of Object.entries(build((f) => readFileSync(root + f, 'utf8'), day))) writeFileSync(root + file, text);
}
