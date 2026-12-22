/* i18n.js — the engine. English is never stored here: it is the authored text
   in the HTML, captured on first run and restored when switching back.
   A classic script, loaded by index.html and gallery.html after i18n-zh.js
   and before each page's modules; it applies the language as it runs, before
   the modules run. */
(function () {
  'use strict';

  var STORAGE_KEY = 'mq-lang';
  var HTML_LANG = { en: 'en', zh: 'zh-Hans' };

  var ZH = window.MQ_I18N_ZH || {};
  var GENRE = window.MQ_I18N_GENRE || {};

  var original = new WeakMap();

  /* Plain property lookup on HTML_LANG lets ?lang=toString or ?lang=__proto__
     resolve through the prototype chain. Own-property check closes that. */
  function isValidLang(lang) {
    return Object.prototype.hasOwnProperty.call(HTML_LANG, lang);
  }

  /* Same hazard as HTML_LANG above, reached through a dictionary key instead
     of a lang code: ZH['toString'] or GENRE['constructor'] would otherwise
     resolve through Object.prototype rather than falling back to English. */
  function lookup(dict, key) {
    return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : undefined;
  }

  function resolve() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q && isValidLang(q)) return q;
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored && isValidLang(stored)) return stored;
    } catch (e) {
      /* Safari private mode throws on localStorage. English is the right fallback. */
    }
    return 'en';
  }

  var current = resolve();

  /* Capture the English once, the first time an element is touched. */
  function english(el, kind, attr) {
    var slot = kind + '|' + (attr || '');
    var store = original.get(el);
    if (!store) { store = {}; original.set(el, store); }
    if (!(slot in store)) {
      store[slot] = kind === 'attr' ? el.getAttribute(attr)
        : kind === 'html' ? el.innerHTML
        : el.textContent;
    }
    return store[slot];
  }

  function apply(lang) {
    var zh = lang === 'zh';

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var en = english(el, 'text');
      el.textContent = zh ? (lookup(ZH, el.getAttribute('data-i18n')) || en) : en;
    });

    /* Only these keys are ever treated as markup, and only because the English
       they replace already contains inline tags. */
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var en = english(el, 'html');
      var html = zh ? (lookup(ZH, el.getAttribute('data-i18n-html')) || en) : en;
      /* Written only when it differs: the same markup written again replaces the elements in it with new ones,
         and on an English load the name would be painted twice. */
      if (el.innerHTML !== html) el.innerHTML = html;
    });

    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(',').forEach(function (pair) {
        var bits = pair.split(':');
        var attr = bits[0].trim();
        var key = bits[1] && bits[1].trim();
        if (!attr || !key) return;
        var en = english(el, 'attr', attr);
        el.setAttribute(attr, zh ? (lookup(ZH, key) || en) : en);
      });
    });

    /* Without this a screen reader keeps reading the new language with the old
       language's voice. */
    document.documentElement.lang = HTML_LANG[lang];
    document.body.classList.toggle('lang-zh', zh);

    syncLinks(lang);
    paintToggle(lang);
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
  }

  /* Carry the language across the index <-> gallery hop. */
  function syncLinks(lang) {
    document.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (!/^(index|gallery)\.html/.test(href)) return;
      var hashAt = href.indexOf('#');
      var hash = hashAt > -1 ? href.slice(hashAt) : '';
      var base = href.split('?')[0].split('#')[0];
      a.setAttribute('href', base + (lang === 'zh' ? '?lang=zh' : '') + hash);
    });
  }

  /* aria-label is a constant identifying the control, set once in each page's
     markup ("EN 中文 / Chinese" on the home page, "中文 / Chinese" in the
     gallery) — paintToggle only ever moves aria-pressed and the active
     segment, never the label. A label that changes to name the
     opposite action contradicts aria-pressed's own state and fails WCAG
     2.5.3 Label in Name against the visible "EN 中文" text. */
  function paintToggle(lang) {
    var btn = document.querySelector('.lang-toggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(lang === 'zh'));
    btn.querySelectorAll('[data-lang]').forEach(function (seg) {
      seg.classList.toggle('active', seg.getAttribute('data-lang') === lang);
    });
  }

  function set(lang) {
    if (!isValidLang(lang) || lang === current) return;
    current = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* see resolve() */ }
    var url = new URL(location.href);
    if (lang === 'zh') url.searchParams.set('lang', 'zh');
    else url.searchParams.delete('lang');
    try {
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) {
      /* Opaque origins (file://) throw here. A failed URL update must not
         abort the actual language switch below. */
    }
    apply(lang);
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.lang-toggle')) {
      set(current === 'zh' ? 'en' : 'zh');
    }
  });

  window.I18N = {
    get lang() { return current; },
    set: set,
    t: function (key, en) { return current === 'zh' ? (lookup(ZH, key) || en) : en; },
    genre: function (g) { return current === 'zh' ? (lookup(GENRE, g) || g) : g; },
  };

  apply(current);
})();
