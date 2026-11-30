// Languages for the athlete app: English (as written in the code) or Croatian.
// The app is written in English; in Croatian every piece of app text is swapped for its translation from
// coaching-hr.js as it appears on screen (text, placeholders, labels, pop-up questions), so the rest of the code
// stays as it is. Text Bruno writes himself (plans, notes, feedback) is shown as he wrote it.
// The choice is kept on the phone and in the athlete's profile (coaching_profiles.lang), so Bruno sees it too.

const LANG_KEY = 'coaching-lang';
const LANGS = { en: 'English', hr: 'Hrvatski' };
function storedLang() { try { const v = localStorage.getItem(LANG_KEY); return LANGS[v] ? v : null; } catch (e) { return null; } }
function phoneLang() { return /^(hr|bs|sr)/i.test(navigator.language || '') ? 'hr' : 'en'; }
let LANG = storedLang() || phoneLang();
function setStoredLang(lang) { try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* private mode */ } }

// Numbers and dates follow the language: 78,4 kg and "3. pro" in Croatian
// (the coach page stays in English; it loads this file only for the Croatian guide texts)
const COACH_PAGE = /coach.html$/.test(location.pathname);
if (COACH_PAGE) LANG = 'en';
if (typeof LOCALE !== 'undefined' && LANG === 'hr') LOCALE = 'hr-HR';
document.documentElement.lang = LANG;

/* ---------- Translating one piece of text ---------- */

// Croatian plural: 1 trening, 2 treninga, 5 treninga (one / few / many)
function hrPlural(n, one, few, many) {
  const x = Math.abs(Math.round(Number(String(n).replace(/\./g, '').replace(',', '.')))) || 0;
  if (x % 10 === 1 && x % 100 !== 11) return one;
  if (x % 10 >= 2 && x % 10 <= 4 && (x % 100 < 12 || x % 100 > 14)) return few;
  return many;
}

const TR = { exact: new Map(), lower: new Map(), patterns: [], foods: [], made: new Set() };
function addTranslations(dict, patterns = []) {
  for (const [en, hr] of Object.entries(dict)) { TR.exact.set(en, hr); TR.lower.set(en.toLowerCase(), hr); }
  for (const [en, hr] of patterns) {
    // "Step {0} of {1}" -> /^Step (.+?) of (.+?)$/; {#0} only matches a number ("{#0} days" but not "kcal a day")
    const rx = new RegExp('^' + en.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{#(\d)\}/g, '([\\d.,½¼¾−+-]+)').replace(/\{(\d)\}/g, '(.+?)') + '$', 's');
    TR.patterns.push([rx, hr]);
  }
}
// Food names also show inside longer lines ("Chicken breast, raw 150 g"), so they are matched at the start too
function addFoodNames(map) {
  for (const [en, hr] of Object.entries(map)) { TR.exact.set(en, hr); TR.lower.set(en.toLowerCase(), hr.toLowerCase()); TR.foods.push([en, hr]); }
  TR.foods.sort((a, b) => b[0].length - a[0].length);
}

// A piece inside a pattern ("Swap {0}"): a known word or food if there is one, else as it is
function trPart(s) {
  if (s === undefined) return s;
  const t = String(s);
  if (TR.exact.has(t)) return TR.exact.get(t);
  if (TR.lower.has(t.toLowerCase())) { const h = TR.lower.get(t.toLowerCase()); return t === t.toLowerCase() ? h.toLowerCase() : h; }
  const food = trFoodStart(t);
  return food ?? t;
}
function trFoodStart(t) {
  const low = t.toLowerCase();
  for (const [en, hr] of TR.foods) {
    if (low.startsWith(en.toLowerCase()) && (t.length === en.length || /^[\s,:(·]/.test(t.slice(en.length)))) {
      const head = t === low ? hr.toLowerCase() : hr;
      return head + trRest(t.slice(en.length));
    }
  }
  return null;
}
function trRest(rest) { const m = rest.match(/^(\s*)(.*)$/s); return m[2] ? m[1] + (tr(m[2]) ?? m[2]) : rest; }

function tr(text, vars) {
  if (text === null || text === undefined) return text;
  let s = String(text);
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  if (LANG !== 'hr' || !/[A-Za-z]/.test(s)) return s;
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const core = m[2];
  if (!core || TR.made.has(core)) return s;
  let out = TR.exact.get(core);
  if (out === undefined) {
    for (const [rx, hr] of TR.patterns) {
      const g = core.match(rx);
      if (!g) continue;
      // a rule written as a function gets the pieces as they are (numbers, words) and may pass (undefined)
      out = typeof hr === 'function' ? hr(...g.slice(1)) : hr.replace(/\{(\d)\}/g, (x, i) => trPart(g[Number(i) + 1]) ?? '');
      if (out !== undefined && out !== core) break;   // a rule that changes nothing lets the next one try
      out = undefined;
    }
  }
  if (out === undefined) out = trFoodStart(core) ?? undefined;
  if (out === undefined) return s;
  TR.made.add(out);
  return m[1] + out + m[3];
}

/* ---------- Translating the page as it is drawn ---------- */

const TR_ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
function trSkip(node) {
  const p = node.nodeType === 1 ? node : node.parentElement;
  return !p || p.closest('script, style, textarea, [data-no-tr], [contenteditable="true"]');
}
function trText(n) {
  if (trSkip(n)) return;
  let t = tr(n.data);
  if (t === n.data && /[A-Za-z]/.test(n.data)) {
    // "4" and " exercises" drawn as two pieces: translate them together (for the plural) and keep the number where it is
    const num = n.previousSibling?.textContent?.trim();
    if (num && /^[\d.,]+$/.test(num)) {
      const both = tr(num + n.data);
      if (both !== num + n.data && both.startsWith(num)) t = both.slice(num.length);
    }
  }
  if (t !== n.data) n.data = t;
}
function trNode(root) {
  if (LANG !== 'hr' || !root) return;
  if (root.nodeType === 3) return trText(root);
  if (root.nodeType !== 1 || trSkip(root)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n = root;
  while (n) {
    if (n.nodeType === 3) trText(n);
    else for (const a of TR_ATTRS) { const v = n.getAttribute(a); if (v) { const t = tr(v); if (t !== v) n.setAttribute(a, t); } }
    n = walker.nextNode();
  }
}
function startTranslating() {
  if (LANG !== 'hr') return;
  trNode(document.body);
  document.title = tr(document.title);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') trNode(m.target);
      else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName); if (v) { const t = tr(v); if (t !== v) m.target.setAttribute(m.attributeName, t); } }
      else m.addedNodes.forEach(trNode);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: TR_ATTRS });
  // The browser's own pop-up questions
  const ask = window.confirm.bind(window), say = window.alert.bind(window);
  window.confirm = (msg) => ask(tr(msg));
  window.alert = (msg) => say(tr(msg));
}

/* ---------- Choosing the language ---------- */

const FLAGS = {
  en: '<svg class="flag" viewBox="0 0 60 30" aria-hidden="true"><clipPath id="uk-t"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/></clipPath><path d="M0,0 v30 h60 v-30 z" fill="#012169"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#uk-t)" stroke="#C8102E" stroke-width="4"/><path d="M30,0 v30 M0,15 h60" stroke="#fff" stroke-width="10"/><path d="M30,0 v30 M0,15 h60" stroke="#C8102E" stroke-width="6"/></svg>',
  hr: '<svg class="flag" viewBox="0 0 60 30" aria-hidden="true"><rect width="60" height="10" fill="#FF0000"/><rect y="10" width="60" height="10" fill="#fff"/><rect y="20" width="60" height="10" fill="#171796"/><g transform="translate(23.5 7.5)"><path d="M0 0 H13 V9 Q13 15 6.5 17 Q0 15 0 9 Z" fill="#fff" stroke="#FF0000" stroke-width=".8"/><g fill="#FF0000"><rect x="0" y="0" width="2.6" height="2.6"/><rect x="5.2" y="0" width="2.6" height="2.6"/><rect x="10.4" y="0" width="2.6" height="2.6"/><rect x="2.6" y="2.6" width="2.6" height="2.6"/><rect x="7.8" y="2.6" width="2.6" height="2.6"/><rect x="0" y="5.2" width="2.6" height="2.6"/><rect x="5.2" y="5.2" width="2.6" height="2.6"/><rect x="10.4" y="5.2" width="2.6" height="2.6"/><rect x="2.6" y="7.8" width="2.6" height="2.6"/><rect x="7.8" y="7.8" width="2.6" height="2.6"/><rect x="0.6" y="10.4" width="2" height="2.6"/><rect x="5.2" y="10.4" width="2.6" height="2.6"/><rect x="10.4" y="10.4" width="2" height="2.6"/><rect x="3" y="13" width="2.2" height="2.2"/><rect x="7.8" y="13" width="2.2" height="2.2"/></g></g></svg>'
};
function langButton(code, onPick, active = false) {
  return el('button', { class: 'lang-btn' + (active ? ' active' : ''), type: 'button', 'data-no-tr': '', onclick: () => onPick(code) },
    el('span', { html: FLAGS[code] }), el('span', {}, LANGS[code]));
}
// Switching reloads the app, so every screen is drawn again in the new language
function switchLang(code, save) {
  if (code === LANG && storedLang() === code) return;
  setStoredLang(code);
  Promise.resolve(save ? save(code) : null).catch(() => {}).finally(() => location.reload());
}
// Small "English · Hrvatski" switch for the log-in screen
function langSwitchLine() {
  return el('div', { class: 'lang-line', 'data-no-tr': '' },
    ...['en', 'hr'].map((c) => el('button', { type: 'button', class: 'link-btn' + (c === LANG ? ' active' : ''), onclick: () => switchLang(c) }, LANGS[c])));
}
