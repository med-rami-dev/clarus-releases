// The languages of the window. The page and the scripts are written in English; this file
// shows them in the chosen language. It watches the page and swaps each English text (and
// title, label, placeholder...) for the one in i18n/<language>.js, whose keys are the English
// texts. The website uses the same file (website/js/i18n.js): change both together
// (tools/i18n-check.mjs says so if you forget).
//
// Keys:
//   "Mute"                          a plain text
//   "{0} is working"                a text with parts that change
//   "Tap <0>Scan</0> to start"      a sentence with a bold word, link... in it; <0/> is one that
//                                   is translated (or left alone) by itself: an icon, a line
//                                   break, or an element with data-tr-slot
//   "Light|theme"                   the same English word with another meaning: data-tr="Light|theme"
// translate="no" on an element keeps everything in it as it is (what people said, file names).
// A script that needs a text itself (a canvas, joined words) calls tr('English text'), or
// tr('Light', 'compressor') for "Light|compressor".
(() => {
  const LANGS = {
    en: 'English', ar: 'العربية', de: 'Deutsch', es: 'Español', fr: 'Français', hi: 'हिन्दी',
    id: 'Bahasa Indonesia', it: 'Italiano', ja: '日本語', ko: '한국어', nl: 'Nederlands', fa: 'فارسی',
    pl: 'Polski', pt: 'Português (Brasil)', ru: 'Русский', tr: 'Türkçe', uk: 'Українська',
    vi: 'Tiếng Việt', zh: '简体中文', 'zh-Hant': '繁體中文',
  };
  const RTL = ['ar', 'fa'];
  const HTML_LANG = { zh: 'zh-Hans', pt: 'pt-BR' };
  const STORE = 'clarus-lang';
  const ATTRS = ['title', 'aria-label', 'placeholder', 'alt', 'label', 'content'];
  const BASE = document.currentScript.dataset.languages || 'i18n/';
  const VERSION = (document.currentScript.src.match(/\?v=\w+$/) || [''])[0];   // the website's ?v=2, so browsers fetch new files
  const html = document.documentElement;

  const known = (code) => Object.prototype.hasOwnProperty.call(LANGS, code);
  const dicts = {};
  let choice = '';          // '' = the same as Windows or the browser
  let lang = 'en';
  let dict = null;          // null: English, nothing to do
  let templates = [];
  let cache = new Map();
  let names = null;         // English language name -> its name in this language

  function system() {
    for (const tag of navigator.languages || [navigator.language || 'en']) {
      const t = String(tag).toLowerCase();
      if (/^zh\b/.test(t)) return /hant|-tw|-hk|-mo/.test(t) ? 'zh-Hant' : 'zh';
      const base = t.split('-')[0];
      if (known(base)) return base;
    }
    return 'en';
  }

  // ---- texts ------------------------------------------------------------------------------
  const squash = (s) => s.replace(/\s+/g, ' ').trim();
  const PLAIN = /^[^\p{L}]*$|^[+\u2212−\d.,\s]+(dB|Hz|kHz|ms|s|st|MB|GB|%)$/u;   // meters and numbers, many a second

  function prepare() {
    cache = new Map();
    names = null;
    templates = Object.keys(dict || {}).filter((k) => k.includes('{0}')).map((key) => {
      const order = [];
      const source = key.split(/\{(\d)\}/).map((part, i) => {
        if (i % 2) { order.push(part); return '(.+?)'; }
        return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('');
      return { key, order, size: key.replace(/\{\d\}/g, '').length, re: new RegExp(`^${source}$`) };
    }).sort((a, b) => b.size - a.size);
  }

  function languageName(text) {
    if (!names) {
      names = new Map();
      try {
        const from = new Intl.DisplayNames('en', { type: 'language' });
        const to = new Intl.DisplayNames(html.lang, { type: 'language' });
        for (const c of 'en ar fr es pt de it ru tr pl nl sv uk ro el cs hu fi da no he fa ur hi bn id ms fil vi th zh ja ko sr hr bg sk lt sw ta'.split(' ')) {
          names.set(from.of(c), to.of(c));
        }
      } catch { /* no names on this system: they stay in English */ }
    }
    return names.get(text);
  }

  // The translation of an English text, or null if there is none. whole: do not take it apart.
  function find(text, depth, whole) {
    const own = Object.prototype.hasOwnProperty.call(dict, text) ? dict[text] : languageName(text);
    if (own) return own;
    if (depth > 2) return null;
    for (const t of templates) {
      const m = t.re.exec(text);
      if (!m) continue;
      const parts = {};
      let fits = true;
      t.order.forEach((n, i) => { parts[n] = m[i + 1]; if (/[.!?…] \p{Lu}/u.test(m[i + 1])) fits = false; });
      if (!fits) continue;       // it swallowed a whole sentence: the next lines take it apart
      return dict[t.key].replace(/\{(\d)\}/g, (_, n) => (parts[n] === undefined ? '' : find(parts[n], depth + 1) || parts[n]));
    }
    if (whole) return null;
    // several sentences put together: the longest known start, then the rest
    const ends = [...text.matchAll(/[.!?…]\s+(?=\S)/g)].map((m) => m.index + 1).reverse();
    for (const at of ends) {
      const start = find(text.slice(0, at), depth, true);
      if (!start) continue;
      const rest = text.slice(at).trim();
      return `${start}${/^(ja|zh)/.test(lang) ? '' : ' '}${find(rest, depth) || rest}`;
    }
    // "Equalizer: Warm", "A · B"
    for (const sep of [' · ', ': ']) {
      if (!text.includes(sep)) continue;
      const parts = text.split(sep);
      const done = parts.map((p) => find(p, depth, true));
      if (sep === ': ' ? done[0] : done.some(Boolean)) return done.map((d, i) => d || parts[i]).join(sep);
    }
    return null;
  }

  const missed = new Set();   // English texts without a translation, for tools/ and testing
  function lookup(text) {
    if (!dict || PLAIN.test(text)) return null;
    let out = cache.get(text);
    if (out === undefined) {
      out = find(text, 0);
      if (cache.size > 3000) cache.clear();
      cache.set(text, out);
      if (out === null && missed.size < 2000) missed.add(text);
    }
    return out;
  }

  // For scripts: the text in the chosen language, or as it is
  function tr(text, meaning) {
    const core = squash(String(text));
    const out = core && ((meaning && lookup(`${core}|${meaning}`)) || lookup(core));
    if (!out) return String(text);
    const [, before, after] = /^(\s*)[\s\S]*?(\s*)$/.exec(text);
    return before + out + after;
  }

  // ---- the page ---------------------------------------------------------------------------
  const texts = new WeakMap();     // text node -> { src, out }
  const attrs = new WeakMap();     // element -> { attribute: { src, out } }
  const riches = new WeakMap();    // element -> { was: [[element, its nodes]], now: nodes }
  const mine = new WeakSet();      // text nodes made for a sentence with elements in it
  const touched = new Set();       // WeakRefs of everything changed, to go back to English
  let tidyAt = 5000;
  function remember(node) {
    touched.add(new WeakRef(node));
    if (touched.size < tidyAt) return;
    for (const ref of touched) { const n = ref.deref(); if (!n || !n.isConnected) touched.delete(ref); }
    tidyAt = Math.max(5000, touched.size * 2);
  }

  const left = (el) => !!(el.closest && el.closest('[translate="no"], script, style, textarea, svg, code'));
  const isSlot = (el) => el.hasAttribute('data-tr-slot') || el.getAttribute('translate') === 'no' || !/\p{L}/u.test(el.textContent) || el.localName === 'svg';

  function doText(node) {
    if (mine.has(node)) return;
    const seen = texts.get(node);
    if (seen && seen.out === node.data) return;
    texts.delete(node);
    const key = node.parentElement && node.parentElement.dataset.tr;
    const core = squash(node.data);
    if (!core) return;
    const out = (key && lookup(key)) || lookup(core);
    if (!out || out === core) return;
    const src = node.data;
    const [, before, after] = /^(\s*)[\s\S]*?(\s*)$/.exec(src);
    node.data = before + out + after;
    texts.set(node, { src, out: node.data });
    remember(node);
  }

  function doAttr(el, name) {
    if (name === 'content' && !(el.localName === 'meta' && /description|title/.test(el.name + el.getAttribute('property')))) return;
    const value = el.getAttribute(name);
    const seen = attrs.get(el) || {};
    if (!value || (seen[name] && seen[name].out === value)) return;
    const out = lookup(squash(value));
    if (!out) { if (seen[name]) delete seen[name]; return; }
    seen[name] = { src: value, out };
    attrs.set(el, seen);
    el.setAttribute(name, out);
    remember(el);
  }

  // A sentence with elements in it, as "Tap <0>Scan</0> to start". Icons at either end are left out.
  function sentence(el) {
    let nodes = [...el.childNodes].filter((n) => n.nodeType === 3 || n.nodeType === 1);
    const idle = (n) => (n.nodeType === 3 ? !n.data.trim() : isSlot(n) && !n.hasAttribute('data-tr-slot'));
    while (nodes.length && idle(nodes[0])) nodes = nodes.slice(1);
    while (nodes.length && idle(nodes[nodes.length - 1])) nodes = nodes.slice(0, -1);
    if (!nodes.some((n) => n.nodeType === 1) || !nodes.some((n) => n.nodeType === 3 && /\p{L}/u.test(n.data))) return null;
    const els = [];
    const write = (list) => list.map((n) => {
      if (n.nodeType === 3) return n.data;
      if (n.nodeType !== 1) return '';
      const i = els.push(n) - 1;
      return isSlot(n) ? `<${i}/>` : `<${i}>${write([...n.childNodes])}</${i}>`;
    }).join('');
    return { key: squash(write(nodes)), els, nodes };
  }

  function doSentence(el) {
    const seen = riches.get(el);
    if (seen) {
      const now = [...el.childNodes];
      if (now.length === seen.now.length && now.every((n, i) => n === seen.now[i])) return true;
      riches.delete(el);
    }
    const s = sentence(el);
    if (!s) return false;
    const out = lookup(s.key);
    if (!out) return false;
    const was = [[el, [...el.childNodes]]];
    const root = [];
    const stack = [root];
    const open = [];
    for (const part of out.split(/(<\/?\d+\/?>)/)) {
      const m = /^<(\/?)(\d+)(\/?)>$/.exec(part);
      const top = stack[stack.length - 1];
      if (!m) {
        if (part) { const t = document.createTextNode(part); mine.add(t); top.push(t); }
      } else if (m[1]) {
        const e = open.pop();
        const inside = stack.pop();
        if (e) { was.push([e, [...e.childNodes]]); e.replaceChildren(...inside); }
      } else if (s.els[m[2]]) {
        top.push(s.els[m[2]]);
        if (!m[3]) { open.push(s.els[m[2]]); stack.push([]); }
      }
    }
    // what was around the sentence (icons, spaces) stays around it
    const all = was[0][1];
    const from = all.indexOf(s.nodes[0]);
    const to = all.indexOf(s.nodes[s.nodes.length - 1]);
    const edge = (n, re) => (n.nodeType === 3 && re.test(n.data) ? [document.createTextNode(' ')] : []);
    const space = [...edge(s.nodes[0], /^\s/), ...root, ...edge(s.nodes[s.nodes.length - 1], /\s$/)];
    el.replaceChildren(...all.slice(0, from), ...space, ...all.slice(to + 1));
    riches.set(el, { was, now: [...el.childNodes] });
    remember(el);
    s.els.forEach((e) => visit(e));
    return true;
  }

  function visit(node) {
    if (node.nodeType === 3) { if (node.parentElement && !left(node.parentElement)) doText(node); return; }
    if (node.nodeType !== 1 || left(node)) return;
    for (const name of ATTRS) if (node.hasAttribute(name)) doAttr(node, name);
    if (doSentence(node)) return;
    for (const c of [...node.childNodes]) visit(c);
  }

  const watcher = new MutationObserver((records) => {
    if (!dict) return;
    for (const r of records) {
      if (r.type === 'attributes') { if (!left(r.target)) doAttr(r.target, r.attributeName); }
      else if (r.type === 'characterData') visit(r.target);
      else if (r.target.isConnected && r.addedNodes.length) {
        if (left(r.target) || doSentence(r.target)) continue;
        for (const n of r.addedNodes) if (n.parentNode) visit(n);
      }
    }
    watcher.takeRecords();   // only our own changes are left
  });

  function toEnglish() {
    for (const ref of [...touched].reverse()) {
      const n = ref.deref();
      if (!n) continue;
      if (n.nodeType === 3) {
        const t = texts.get(n);
        if (t && t.out === n.data) n.data = t.src;
        texts.delete(n);
        continue;
      }
      const a = attrs.get(n) || {};
      for (const name of Object.keys(a)) if (n.getAttribute(name) === a[name].out) n.setAttribute(name, a[name].src);
      attrs.delete(n);
      const r = riches.get(n);
      if (r && [...n.childNodes].every((c, i) => c === r.now[i])) for (const [e, nodes] of r.was) e.replaceChildren(...nodes);
      riches.delete(n);
    }
    touched.clear();
  }

  // ---- choosing ---------------------------------------------------------------------------
  function load(code) {
    if (code === 'en' || dicts[code]) return Promise.resolve();
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = `${BASE}${code}.js${VERSION}`;
      s.onload = s.onerror = () => resolve();
      document.head.append(s);
    });
  }

  const page = new Promise((r) => { if (document.readyState !== 'loading') r(); else document.addEventListener('DOMContentLoaded', () => r(), { once: true }); });

  async function use(code) {
    await load(code);
    await page;
    if (code !== (choice || system())) return;   // another one was picked meanwhile
    watcher.disconnect();
    toEnglish();
    lang = dicts[code] ? code : 'en';
    dict = dicts[code] || null;
    html.lang = HTML_LANG[lang] || lang;
    html.dir = RTL.includes(lang) ? 'rtl' : 'ltr';
    prepare();
    if (dict) {
      visit(html);
      watcher.observe(html, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    }
    html.classList.remove('tr-wait');
    window.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  }

  function set(code) {
    choice = known(code) ? code : '';
    try { if (choice) localStorage.setItem(STORE, choice); else localStorage.removeItem(STORE); } catch { /* private window */ }
    return use(choice || system());
  }

  window.tr = tr;
  window.i18n = {
    langs: LANGS, tr, set, missed, sentence,
    get lang() { return lang; },
    get choice() { return choice; },
    get system() { return system(); },
    add: (code, texts_) => { dicts[code] = texts_; },
  };

  let start = '';
  try { start = new URLSearchParams(location.search).get('lang') || localStorage.getItem(STORE) || ''; } catch { /* private window */ }
  choice = known(start) ? start : '';
  if ((choice || system()) !== 'en') {
    html.classList.add('tr-wait');           // no flash of English first
    setTimeout(() => html.classList.remove('tr-wait'), 1500);
  }
  use(choice || system());
})();
