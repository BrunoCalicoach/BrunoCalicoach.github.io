/* Film mode for the app tutorial videos (film.html).
   The real app runs in demo film data (coaching.html?demo&film) inside a phone on a 1080 × 1920 stage.
   Each part is a list of steps; Bruno presses → (or a clicker) at every ▶ in his script and the app does that step:
   a finger moves to the button and taps it, text is typed, a frame highlights what he is talking about. */

const STAGE = { phoneX: 123 + 8, phoneY: 428 + 8, scale: 2.18 };
const $ = (id) => document.getElementById(id);
const app = $('app'), finger = $('finger'), glow = $('glow');
const params = new URLSearchParams(location.search);
const LANG = params.get('lang') === 'hr' ? 'hr' : 'en';
let FAST = false;   // replaying steps after "back": no animation, no waiting
const sleep = (ms) => new Promise((r) => setTimeout(r, FAST ? 0 : ms));

/* ---------- The app inside the phone ---------- */
const doc = () => app.contentDocument;
const win = () => app.contentWindow;

function loadApp(as = 'demo-athlete', hash = 'training', fresh = true) {
  try {
    if (fresh) localStorage.removeItem('coaching-film-db-v1');
    localStorage.setItem('coaching-lang', LANG);
    localStorage.setItem('coaching-tour-v1:' + as, '1');
    localStorage.setItem('coaching-timer-full', '0');
    localStorage.setItem('coaching-install-dismissed', '1');
  } catch (e) { /* ignore */ }
  return new Promise((resolve) => {
    app.onload = async () => {
      await waitFor(() => doc().querySelector('#tabs:not(.hidden)'), 8000);
      // no scrollbar in the video
      const st = doc().createElement('style');
      st.textContent = 'html{scrollbar-width:none}::-webkit-scrollbar{display:none}';
      doc().head.append(st);
      await sleep(400);
      resolve();
    };
    // a new address every time: the same page with only another #hash would not reload
    app.src = `coaching.html?demo&film&as=${as}&take=${Date.now()}#${hash}`;
  });
}

async function waitFor(fn, ms = 4000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { const v = fn(); if (v) return v; } catch (e) { /* not there yet */ } await new Promise((r) => setTimeout(r, 60)); }
  return null;
}

// Find an element: a CSS selector, optionally the one whose text contains `text`
async function find(sel, text = null, root = null) {
  return waitFor(() => {
    const all = [...(root || doc()).querySelectorAll(sel)];
    const hit = text == null ? all : all.filter((e) => e.textContent.toLowerCase().includes(String(text).toLowerCase()));
    return hit.find((e) => e.getClientRects().length) || null;
  });
}
const tab = (name) => find('#tabs button', name);
const exCard = (n) => waitFor(() => [...doc().querySelectorAll(".card.ex")][n - 1]);

/* ---------- Stage coordinates ---------- */
function stageRect(elem) {
  const r = elem.getBoundingClientRect();
  return { x: STAGE.phoneX + r.left * STAGE.scale, y: STAGE.phoneY + r.top * STAGE.scale, w: r.width * STAGE.scale, h: r.height * STAGE.scale };
}

// Scroll the app so `elem` sits near the top (below the header), smoothly
async function show(elem, offset = 80) {
  if (!elem) return;
  const w = win(), from = w.scrollY;
  const max = doc().documentElement.scrollHeight - w.innerHeight;
  const to = Math.max(0, Math.min(max, from + elem.getBoundingClientRect().top - offset));
  if (Math.abs(to - from) < 4) return;
  if (FAST) { w.scrollTo(0, to); return; }
  const t0 = performance.now(), dur = Math.min(900, 300 + Math.abs(to - from) * 0.6);
  // timer-driven (not requestAnimationFrame), so it also finishes when the window is in the background
  await new Promise((done) => {
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      w.scrollTo(0, from + (to - from) * e);
      if (k < 1) setTimeout(step, 16); else done();
    };
    step();
  });
  await sleep(120);
}
// Scroll only if the element is not fully in view
async function reveal(elem) {
  if (!elem) return;
  const r = elem.getBoundingClientRect(), h = win().innerHeight;
  if (r.top < 64 || r.bottom > h - 70) await show(elem, Math.max(80, (h - r.height) / 2));
}
async function scrollTop() { if (win().scrollY > 0) await show(doc().body, 0); }

/* ---------- Finger and highlight ---------- */
async function moveTo(elem) {
  const r = stageRect(elem);
  finger.style.left = r.x + r.w / 2 + 'px';
  finger.style.top = r.y + r.h / 2 + 'px';
  finger.classList.add('on');
  await sleep(650);
}
async function tap(elem, { scroll = true } = {}) {
  if (!elem) return;
  if (scroll) await reveal(elem);
  await moveTo(elem);
  finger.classList.add('press');
  await sleep(140);
  finger.classList.remove('press', 'ripple'); void finger.offsetWidth; finger.classList.add('ripple');
  elem.click();
  await sleep(350);
}
function hideFinger() { finger.classList.remove('on'); }

async function type(elem, text) {
  await tap(elem);
  elem.focus();
  elem.value = '';
  for (const ch of text) {
    elem.value += ch;
    elem.dispatchEvent(new (win().Event)('input', { bubbles: true }));
    await sleep(text.length > 12 ? 45 : 120);
  }
  elem.dispatchEvent(new (win().Event)('change', { bubbles: true }));
  elem.blur();
  await sleep(200);
}
async function pick(select, value) {
  await tap(select);
  select.value = value;
  select.dispatchEvent(new (win().Event)('change', { bubbles: true }));
  await sleep(300);
}

// Frame one element (or several: the box around all of them)
async function highlight(...elems) {
  elems = elems.flat().filter(Boolean);
  if (!elems.length) return;
  const rs = elems.map(stageRect);
  const x = Math.min(...rs.map((r) => r.x)) - 12, y = Math.min(...rs.map((r) => r.y)) - 12;
  const x2 = Math.max(...rs.map((r) => r.x + r.w)) + 12, y2 = Math.max(...rs.map((r) => r.y + r.h)) + 12;
  // keep the frame inside the phone screen
  const sx = STAGE.phoneX, sy = STAGE.phoneY, sw = 375 * STAGE.scale, sh = 667 * STAGE.scale;
  const L = Math.max(sx + 4, x), T = Math.max(sy + 4, y), R = Math.min(sx + sw - 4, x2), B = Math.min(sy + sh - 4, y2);
  Object.assign(glow.style, { left: L + 'px', top: T + 'px', width: R - L + 'px', height: B - T + 'px' });
  glow.classList.add('on');
  await sleep(500);
}
function unlight() { glow.classList.remove('on'); }
function clear() { unlight(); hideFinger(); }

/* ---------- The parts: one step per ▶ in the script ---------- */
const PARTS = [
  {
    no: 'PART 1', title: 'APP OVERVIEW', sub: 'The main layout',
    setup: async () => { await loadApp('demo-athlete', 'training'); },
    steps: [
      { cue: '"…you\'ll be introduced to the main layout…" (tabs at the bottom)', run: async () => { await highlight(await find('#tabs')); } },
      { cue: '"If you have a REGULAR plan, you\'ll see four tabs…" (switches to a REGULAR athlete)', run: async () => {
        clear(); await loadApp('demo-regular', 'training', false); await highlight(await find('#tabs')); } },
      { cue: '"…on a PRO plan, you\'ll also have an additional SHOPPING tab…"', run: async () => {
        clear(); await loadApp('demo-athlete', 'training', false); await highlight(await tab('Shopping')); } },
      { cue: '"The TRAINING, PROGRESS, and LIFESTYLE tabs are exactly the same…"', run: async () => {
        for (const n of ['Training', 'Progress', 'Lifestyle']) { await highlight(await tab(n)); await sleep(650); } } },
      { cue: '"…the NUTRITION tab is only fully accessible with a PRO plan."', run: async () => { await highlight(await tab('Nutrition')); } },
      { cue: '"…you\'ll receive a complete nutrition plan…" (opens Nutrition)', run: async () => {
        unlight(); await tap(await tab('Nutrition')); hideFinger(); await sleep(500);
        const plans = await find('h2', 'Meal plan'); if (plans) await show(plans.closest('.card') || plans, 90); } },
      { cue: '"…you\'ll also have access to the SHOPPING tab…" (opens Shopping)', run: async () => { await tap(await tab('Shopping')); hideFinger(); } },
      { cue: '"Now that we\'ve covered the basics, let\'s move on…" (back to Training)', run: async () => { await tap(await tab('Training')); hideFinger(); await scrollTop(); } }
    ]
  },
  {
    no: 'PART 2', title: 'TRAINING TAB', sub: 'Workouts, timers and feedback',
    setup: async () => { await loadApp('demo-athlete', 'training'); },
    steps: [
      { cue: '"…a screen displaying all your training weeks."', run: async () => { await highlight(await find('.week-hero')); } },
      { cue: '"…a TESTING PHASE at the top and three to four workouts…"', run: async () => {
        await highlight(await find('.week-hero h1'));
        await sleep(900);
        const cards = [...doc().querySelectorAll('.day-card')];
        await reveal(cards[cards.length - 1]); await highlight(cards); } },
      { cue: '"Further down, you\'ll find your workout history…"', run: async () => {
        unlight(); const t = await find('.section-title', 'All weeks'); await show(t, 140);
        await highlight(t, ...doc().querySelectorAll('.week-row')); } },
      { cue: '"Below that, you\'ll find the EXERCISE LIBRARY…" (opens it)', run: async () => {
        unlight(); const lib = await find('details.lib'); if (!lib) return;
        await show(lib, 200); await tap(lib.querySelector('summary')); hideFinger(); await sleep(300); await show(lib, 90); await highlight(lib); } },
      { cue: '"Now, let\'s click on a workout. For example, TESTING 1."', run: async () => {
        unlight(); const lib = doc().querySelector('details.lib'); if (lib) lib.open = false;
        await scrollTop(); await tap(await find('.day-card', 'TESTING 1')); hideFinger(); await sleep(400); } },
      { cue: '"Each exercise is separated into its own box…"', run: async () => { await highlight(await exCard(1)); } },
      { cue: '"In this example, our first exercise is DIPS."', run: async () => { await highlight((await exCard(1)).querySelector('.ex-name')); } },
      { cue: '"…the number of rounds, rest periods…"', run: async () => { await highlight((await exCard(1)).querySelector('.targets')); } },
      { cue: '"…and my personal notes…"', run: async () => { const n = (await exCard(1)).querySelector('.ex-notes'); await reveal(n); await highlight(n); } },
      { cue: '"…let\'s say you managed to complete 15 reps…" (types 15)', run: async () => {
        unlight(); const c = await exCard(1); const inp = c.querySelector('[aria-label="Set 1 reps"]'); await reveal(inp); await type(inp, '15'); } },
      { cue: '"…let\'s also enter an RPE of 10."', run: async () => { const c = await exCard(1); await pick(c.querySelector('select'), '10'); hideFinger(); } },
      { cue: '"…press the REST button to start the timer…"', run: async () => {
        const c = await exCard(1); await show(c, 80); await tap(c.querySelector('.ex-head button')); hideFinger(); await sleep(300); await highlight(await find('.timer')); } },
      { cue: '"You can also minimise or maximise the timer…" (makes it big)', run: async () => {
        unlight(); await tap(await find('.timer .timer-size'), { scroll: false }); hideFinger(); } },
      { cue: '(timer back to small)', run: async () => { await tap(await find('.timer .timer-min'), { scroll: false }); hideFinger(); } },
      { cue: 'INTERVAL: "Moving on to our second exercise…"', run: async () => {
        const done = await find('.timer button', 'Done'); if (done) { await tap(done, { scroll: false }); hideFinger(); }
        const c = await exCard(2); await show(c, 80); await highlight(c); } },
      { cue: '"…one additional button here: INTERVAL."', run: async () => { await highlight(await find('.ex-head button', 'Interval', await exCard(2))); } },
      { cue: '"…with every new round, you add one more rep…"', run: async () => {
        const c = await exCard(2); const reps = [...c.querySelectorAll('.target')].find((t) => /reps/i.test(t.textContent)); await highlight(reps || c.querySelector('.targets')); } },
      { cue: '"When you press the INTERVAL button, a five-second countdown…"', run: async () => {
        unlight(); await tap(await find('.ex-head button', 'Interval', await exCard(2))); hideFinger(); await sleep(200); await highlight(await find('.timer')); } },
      { cue: '"It shows you which round you\'re currently on…"', run: async () => { await highlight(await find('.timer')); } },
      { cue: 'FEEDBACK: "…provide your feedback." (stops the timer, goes to the end)', run: async () => {
        unlight(); const done = await find('.timer button', 'Done'); if (done) { await tap(done, { scroll: false }); hideFinger(); }
        const card = await find('[data-tour="finish"]'); await show(card, 120); await highlight(card); } },
      { cue: '"You can rate the overall difficulty…" (taps 8)', run: async () => {
        unlight(); const b = [...doc().querySelectorAll('.rating button')][7]; await tap(b); hideFinger(); } },
      { cue: '"You can also leave additional comments…" (types a comment)', run: async () => {
        await type(await find('[data-tour="finish"] textarea'), 'Felt strong on dips. The ladder got really hard around round 8.'); hideFinger(); } },
      { cue: '"…simply press FINISH WORKOUT…"', run: async () => {
        await tap(await find('[data-tour="finish"] .btn.primary')); hideFinger(); await sleep(600); await scrollTop(); await highlight(await find('.day-card', 'TESTING 1')); } },
      { cue: '"Now, let\'s move on to the PROGRESS tab." (opens Progress)', run: async () => { unlight(); await tap(await tab('Progress')); hideFinger(); } }
    ]
  }
];

/* ---------- Player ---------- */
let part = 0, at = 0, busy = false, queued = 0;

function drawPanel() {
  const P = PARTS[part];
  $('part-no').textContent = P.no; $('part-title').textContent = P.title; $('part-sub').textContent = P.sub;
  $('step-no').textContent = at; $('step-total').textContent = P.steps.length;
  $('cue-now').textContent = at ? P.steps[at - 1].cue : 'Ready. Start talking; press → at the first ▶.';
  $('cue-next').textContent = at < P.steps.length ? P.steps[at].cue : 'End of this part.';
  document.querySelectorAll('#parts button').forEach((b, i) => b.classList.toggle('on', i === part));
}

let take = 0;   // a newer start (another part, R, ←) wins over one still loading
async function startPart(i, upTo = 0) {
  const mine = ++take;
  busy = true; queued = 0; part = i; at = 0; clear(); drawPanel();
  await PARTS[i].setup();
  if (mine !== take) return;
  if (upTo) {
    FAST = true; document.body.classList.add('fast');
    for (; at < upTo && mine === take; at++) { try { await PARTS[part].steps[at].run(); } catch (e) { console.warn(e); } }
    FAST = false; document.body.classList.remove('fast');
  }
  if (mine !== take) return;
  drawPanel(); busy = false;
}

async function next() {
  if (busy) { queued++; return; }
  const P = PARTS[part];
  if (at >= P.steps.length) return;
  busy = true;
  try { await P.steps[at].run(); } catch (e) { console.warn('Step failed', e); }
  at++; drawPanel(); busy = false;
  if (queued > 0) { queued--; next(); }
}

function back() { if (!busy && at > 0) startPart(part, at - 1); }

addEventListener('keydown', (e) => {
  if (['ArrowRight', 'PageDown', ' ', 'Enter', 'ArrowDown'].includes(e.key)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'PageUp', 'ArrowUp', 'Backspace'].includes(e.key)) { e.preventDefault(); back(); }
  else if (e.key === 'r' || e.key === 'R') startPart(part);
  else if (/^[1-9]$/.test(e.key) && PARTS[+e.key - 1]) startPart(+e.key - 1);
});
// Keys pressed while the app has focus still steer the film
app.addEventListener('load', () => { try { win().addEventListener('keydown', (e) => { if (!e.isTrusted) return; dispatchEvent(new KeyboardEvent('keydown', { key: e.key })); e.preventDefault(); }); } catch (e) { /* ignore */ } });

// Fit the 1500 × 1920 page into the window (1:1 in an OBS browser source of that size)
function fit() {
  const s = Math.min(innerWidth / 1500, innerHeight / 1920);
  $('wrap').style.transform = `scale(${s})`;
}
addEventListener('resize', fit); fit();

$('parts').append(...PARTS.map((P, i) => { const b = document.createElement('button'); b.textContent = `${i + 1}. ${P.title}`; b.onclick = () => { b.blur(); startPart(i); }; return b; }));
startPart(Math.max(0, Math.min(PARTS.length - 1, (+params.get('part') || 1) - 1)));
