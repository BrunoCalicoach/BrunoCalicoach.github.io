// Free Holiday Calisthenics Challenge (holiday.html).
// After the Brevo sign-up (signup.js fires "signup:done") the plan opens on the page: the test, 2 weeks of
// workouts at the visitor's level, the retest with results side by side, and Bruno's coaching offer.
// Everything is saved only in the visitor's browser (localStorage). A link with ?plan (used in the emails)
// opens the plan straight away.
(function () {
  const HR = (document.documentElement.lang || '').slice(0, 2) === 'hr';
  const KEY = 'holiday-challenge-v1';
  const root = document.querySelector('[data-hc-plan]');
  const section = document.getElementById('plan');
  const form = document.querySelector('[data-hc-form]');
  if (!root || !section) return;

  /* ---------- Saved progress ---------- */
  let S = {};
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } };
  S.done = S.done || {};

  const track = (path) => { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title: path, event: true }); };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Text ---------- */
  const T = HR ? {
    hi: (n) => (n ? `Bok ${n}, ovo je tvoj plan` : 'Tvoj plan'),
    intro: 'Napravi test, odradi 6 treninga u 2 tjedna i ponovi test. Napredak se sprema u ovom pregledniku, pa se na ovu stranicu vraćaj s istog uređaja.',
    progress: (d, t) => `${d} od ${t} koraka gotovo`,
    testTitle: '1. korak: Test',
    testHow: 'Zagrij se 10 minuta. Odradi svaku vježbu do otkaza, strogom tehnikom i punim opsegom pokreta, s 5 minuta odmora između vježbi.',
    pull: 'Zgibovi', pullHint: 'Iz punog visa, brada iznad šipke',
    dip: 'Propadanja', dipHint: 'Na razboju; početnici na stolicama',
    push: 'Sklekovi', pushHint: 'Prsa do poda, tijelo ravno',
    saveTest: 'Spremi rezultate',
    yourResults: 'Tvoji rezultati',
    redo: 'Ponovi test',
    levelIs: (l) => `Tvoja razina: ${l}`,
    levelPick: 'Promijeni razinu:',
    noTest: 'Napravi test da vidiš koja razina ti odgovara, ili odmah odaberi razinu.',
    week: (n) => `Tjedan ${n}`,
    workout: (n) => `Trening ${n}`,
    markDone: 'Označi kao odrađeno',
    doneLabel: 'Odrađeno ✓ (klikni za poništavanje)',
    rest: 'Odmor',
    retestTitle: 'Zadnji korak: Ponovi test',
    retestHow: 'Nakon 6. treninga odmori 1–2 dana, pa ponovi isti test pod istim uvjetima.',
    retestEarly: (n) => `Još ${n} ${n === 1 ? 'trening' : n < 5 ? 'treninga' : 'treninga'} do ponovnog testa. Rezultate možeš upisati i ranije.`,
    saveRetest: 'Pokaži moj napredak',
    before: 'Prije', after: 'Poslije',
    reps: 'pon.',
    gainTotal: (n) => n > 0 ? `Ukupno +${n} ponavljanja u 2 tjedna. Odličan posao!` : 'Ovaj put bez pomaka. Blagdani znaju biti naporni; pravi plan to mijenja.',
    offerTitle: 'Zamisli 3 mjeseca s planom napravljenim samo za tebe',
    offerText: 'Ovaj izazov je isti za sve na tvojoj razini. U 1-na-1 coachingu plan se gradi oko tvojih rezultata i ciljeva, ja ti svaki tjedan dajem povratne informacije, a sve pratiš u coaching aplikaciji.',
    offerNY: 'Novogodišnja ponuda: kreni s 3 mjeseca i uštedi 60€, do 15. siječnja.',
    offerBtn: 'Prijavi se za coaching',
    offerMore: 'Pogledaj programe',
    soft: 'Želiš plan napravljen oko svojih brojki, uz moje povratne informacije svaki tjedan?',
    softLink: 'Pogledaj 1-na-1 coaching',
    unlockedTitle: 'Tvoj plan je spreman!',
    unlockedText: 'Potvrdi prijavu klikom na poveznicu u e-mailu s adrese coaching@brunozgela.com, da ti mogu slati podsjetnike i poveznicu za ponovni test.',
    openPlan: 'Otvori moj plan',
    already: 'Već si prijavljen. Tvoj plan te čeka ispod.',
    getPlanOpen: 'Otvori moj plan',
    fill: 'Upiši broj ponavljanja za sve tri vježbe.'
  } : {
    hi: (n) => (n ? `Hi ${n}, here's your plan` : 'Your plan'),
    intro: 'Do the test, complete 6 workouts over 2 weeks, then retest. Your progress is saved in this browser, so come back to this page on the same device.',
    progress: (d, t) => `${d} of ${t} steps done`,
    testTitle: 'Step 1: The test',
    testHow: 'Warm up for 10 minutes. Do each exercise to failure with strict form and full range of motion, resting 5 minutes between exercises.',
    pull: 'Pull-ups', pullHint: 'From a dead hang, chin over the bar',
    dip: 'Dips', dipHint: 'On dip bars; beginners on chairs',
    push: 'Push-ups', pushHint: 'Chest to the floor, body straight',
    saveTest: 'Save my results',
    yourResults: 'Your results',
    redo: 'Redo the test',
    levelIs: (l) => `Your level: ${l}`,
    levelPick: 'Change level:',
    noTest: 'Do the test to see which level fits you, or pick a level right away.',
    week: (n) => `Week ${n}`,
    workout: (n) => `Workout ${n}`,
    markDone: 'Mark as done',
    doneLabel: 'Done ✓ (tap to undo)',
    rest: 'Rest',
    retestTitle: 'Last step: Retest',
    retestHow: 'After workout 6, rest for 1–2 days, then repeat the same test under the same conditions.',
    retestEarly: (n) => `${n} workout${n === 1 ? '' : 's'} to go before the retest. You can enter results earlier too.`,
    saveRetest: 'Show my progress',
    before: 'Before', after: 'After',
    reps: 'reps',
    gainTotal: (n) => n > 0 ? `+${n} reps in total in 2 weeks. Great work!` : 'No change this time. The holidays can be busy; a real plan changes that.',
    offerTitle: 'Imagine 3 months with a plan built only for you',
    offerText: 'This challenge is the same for everyone at your level. In 1-on-1 coaching your plan is built around your results and goals, I give you feedback every week, and you track everything in the coaching app.',
    offerNY: 'New Year offer: start with 3 months and save 60€, until 15 January.',
    offerBtn: 'Apply for coaching',
    offerMore: 'See the programs',
    soft: 'Want a plan built around your numbers, with my feedback every week?',
    softLink: 'See 1-on-1 coaching',
    unlockedTitle: 'Your plan is ready!',
    unlockedText: 'Please confirm with the link in the email from coaching@brunozgela.com, so I can send you reminders and the retest link.',
    openPlan: 'Open my plan',
    already: "You're already signed up. Your plan is waiting below.",
    getPlanOpen: 'Open my plan',
    fill: 'Enter your reps for all three exercises.'
  };

  const LEVELS = {
    beginner: HR ? 'Početnik' : 'Beginner',
    intermediate: HR ? 'Srednja razina' : 'Intermediate',
    advanced: HR ? 'Napredni' : 'Advanced'
  };
  const levelFor = (pull) => (pull <= 5 ? 'beginner' : pull <= 15 ? 'intermediate' : 'advanced');

  /* ---------- The workouts (DRAFT by Claude, to be replaced with Bruno's own routines) ----------
     Each workout: [title EN, title HR, exercises]. Each exercise: [name, sets × reps, rest, note EN, note HR].
     Exercise names are translated through NAMES below. */
  const NAMES = {
    'Australian rows': 'Australski zgibovi', 'Negative pull-ups': 'Negativni zgibovi', 'Scapula pull-ups': 'Skapularni zgibovi',
    'Incline push-ups': 'Sklekovi na povišenju', 'Push-ups': 'Sklekovi', 'Diamond push-ups': 'Dijamantni sklekovi',
    'Archer push-ups': 'Archer sklekovi', 'Pike push-ups': 'Pike sklekovi', 'Chair dips': 'Propadanja na stolicama',
    'Dips': 'Propadanja', 'Pull-ups': 'Zgibovi', 'Bodyweight squats': 'Čučnjevi', 'Lunges': 'Iskoraci',
    'Bulgarian split squats': 'Bugarski čučnjevi', 'Jump squats': 'Čučnjevi sa skokom', 'Box pistol squats': 'Pistol čučnjevi na klupu',
    'Pistol squats': 'Pistol čučnjevi', 'Shrimp squats': 'Shrimp čučnjevi', 'Glute bridges': 'Podizanje zdjelice',
    'Plank': 'Plank', 'Hollow body hold': 'Hollow body izdržaj', 'Dead hang': 'Vis na šipki',
    'Hanging knee raises': 'Podizanje koljena u visu', 'Toes to bar': 'Toes to bar', 'Tuck L-sit': 'Tuck L-sit',
    'Tuck front lever': 'Tuck front lever', 'Muscle-up practice': 'Vježba muscle-upa', 'Pull-up EMOM': 'Zgibovi EMOM',
    'Dips EMOM': 'Propadanja EMOM', 'Pull-up ladder': 'Zgibovi u ljestvama', 'Pull-up pyramid': 'Zgibovi u piramidi',
    'Dips pyramid': 'Propadanja u piramidi', 'Circuit': 'Kružni trening'
  };
  const PLAN = {
    beginner: [
      [
        ['Pull and push', 'Povlačenje i potisak', [
          ['Australian rows', '3 × 8–10', '90 s'], ['Negative pull-ups', '3 × 3', '2 min', '5 seconds down', '5 sekundi spuštanja'],
          ['Incline push-ups', '3 × 10–12', '90 s'], ['Bodyweight squats', '3 × 15', '60 s'], ['Plank', '3 × 30 s', '60 s']]],
        ['Dips and legs', 'Propadanja i noge', [
          ['Chair dips', '3 × 8–10', '90 s'], ['Scapula pull-ups', '3 × 8', '60 s'], ['Lunges', '3 × 10 / leg', '60 s'],
          ['Dead hang', '3 × 20–30 s', '60 s'], ['Glute bridges', '3 × 15', '60 s']]],
        ['Full-body circuit', 'Kružni trening za cijelo tijelo', [
          ['Circuit', '3 rounds', '2 min', '5 Australian rows, 8 incline push-ups, 6 chair dips, 12 squats, 20 s hollow body hold. Rest only between rounds.',
            '5 australskih zgibova, 8 sklekova na povišenju, 6 propadanja na stolicama, 12 čučnjeva, 20 s hollow body izdržaja. Odmor samo između krugova.']]]
      ],
      [
        ['Pull and push', 'Povlačenje i potisak', [
          ['Australian rows', '4 × 8–10', '90 s'], ['Negative pull-ups', '4 × 3', '2 min', '5 seconds down', '5 sekundi spuštanja'],
          ['Incline push-ups', '3 × 12–15', '90 s'], ['Bodyweight squats', '3 × 20', '60 s'], ['Plank', '3 × 40 s', '60 s']]],
        ['Dips and legs', 'Propadanja i noge', [
          ['Chair dips', '4 × 8–10', '90 s'], ['Scapula pull-ups', '3 × 10', '60 s'], ['Lunges', '3 × 12 / leg', '60 s'],
          ['Dead hang', '3 × 30–40 s', '60 s'], ['Glute bridges', '3 × 20', '60 s']]],
        ['Full-body circuit', 'Kružni trening za cijelo tijelo', [
          ['Circuit', '4 rounds', '2 min', '5 Australian rows, 8 incline push-ups, 6 chair dips, 12 squats, 20 s hollow body hold. Rest only between rounds.',
            '5 australskih zgibova, 8 sklekova na povišenju, 6 propadanja na stolicama, 12 čučnjeva, 20 s hollow body izdržaja. Odmor samo između krugova.']]]
      ]
    ],
    intermediate: [
      [
        ['Strength', 'Snaga', [
          ['Pull-ups', '4 × 6–8', '2 min'], ['Dips', '4 × 10–12', '2 min'], ['Push-ups', '3 × 15–20', '90 s'],
          ['Bulgarian split squats', '3 × 8 / leg', '90 s'], ['Hanging knee raises', '3 × 10', '60 s']]],
        ['Endurance', 'Izdržljivost', [
          ['Pull-up EMOM', '8 min × 4', '', 'Every minute on the minute: 4 pull-ups, rest for the rest of the minute', 'Svake minute 4 zgiba, odmor do kraja minute'],
          ['Dips EMOM', '8 min × 6', ''], ['Pike push-ups', '3 × 8', '90 s'], ['Box pistol squats', '3 × 6 / leg', '90 s'], ['Tuck L-sit', '3 × 15 s', '60 s']]],
        ['Volume', 'Volumen', [
          ['Pull-up ladder', '1-2-3-4-5 × 2', '2 min', 'Rest as long as the last rung took between rungs', 'Između stepenica odmori koliko ti je trajala zadnja'],
          ['Dips', '3 × 12–15', '90 s'], ['Diamond push-ups', '3 × 12', '90 s'], ['Jump squats', '3 × 10', '60 s'], ['Hollow body hold', '3 × 30 s', '60 s']]]
      ],
      [
        ['Strength', 'Snaga', [
          ['Pull-ups', '5 × 6–8', '2 min'], ['Dips', '5 × 10–12', '2 min'], ['Push-ups', '4 × 15–20', '90 s'],
          ['Bulgarian split squats', '3 × 10 / leg', '90 s'], ['Hanging knee raises', '3 × 12', '60 s']]],
        ['Endurance', 'Izdržljivost', [
          ['Pull-up EMOM', '10 min × 4', '', 'Every minute on the minute: 4 pull-ups, rest for the rest of the minute', 'Svake minute 4 zgiba, odmor do kraja minute'],
          ['Dips EMOM', '10 min × 6', ''], ['Pike push-ups', '3 × 10', '90 s'], ['Box pistol squats', '3 × 8 / leg', '90 s'], ['Tuck L-sit', '3 × 20 s', '60 s']]],
        ['Volume', 'Volumen', [
          ['Pull-up ladder', '1-2-3-4-5 × 3', '2 min', 'Rest as long as the last rung took between rungs', 'Između stepenica odmori koliko ti je trajala zadnja'],
          ['Dips', '4 × 12–15', '90 s'], ['Diamond push-ups', '4 × 12', '90 s'], ['Jump squats', '3 × 12', '60 s'], ['Hollow body hold', '3 × 40 s', '60 s']]]
      ]
    ],
    advanced: [
      [
        ['Strength', 'Snaga', [
          ['Pull-ups', '5 × 10', '2 min'], ['Dips', '5 × 15', '2 min'], ['Archer push-ups', '3 × 8 / side', '90 s'],
          ['Pistol squats', '3 × 6 / leg', '90 s'], ['Toes to bar', '3 × 10', '90 s']]],
        ['Skills and endurance', 'Vještine i izdržljivost', [
          ['Muscle-up practice', '6 × 2–3', '2–3 min', 'Clean reps only; stop before your form breaks', 'Samo čista ponavljanja; stani prije nego se tehnika raspadne'],
          ['Pull-up EMOM', '10 min × 6', ''], ['Dips EMOM', '10 min × 10', ''], ['Tuck front lever', '4 × 10 s', '90 s']]],
        ['Pyramids', 'Piramide', [
          ['Pull-up pyramid', '2-4-6-8-6-4-2', '60–90 s'], ['Dips pyramid', '4-8-12-16-12-8-4', '60–90 s'],
          ['Push-ups', '100 for time', '', 'Break the sets up however you need', 'Podijeli serije kako ti odgovara'], ['Shrimp squats', '3 × 5 / leg', '90 s']]]
      ],
      [
        ['Strength', 'Snaga', [
          ['Pull-ups', '6 × 10', '2 min'], ['Dips', '6 × 15', '2 min'], ['Archer push-ups', '4 × 8 / side', '90 s'],
          ['Pistol squats', '4 × 6 / leg', '90 s'], ['Toes to bar', '3 × 12', '90 s']]],
        ['Skills and endurance', 'Vještine i izdržljivost', [
          ['Muscle-up practice', '8 × 2–3', '2–3 min', 'Clean reps only; stop before your form breaks', 'Samo čista ponavljanja; stani prije nego se tehnika raspadne'],
          ['Pull-up EMOM', '12 min × 6', ''], ['Dips EMOM', '12 min × 10', ''], ['Tuck front lever', '5 × 10 s', '90 s']]],
        ['Pyramids', 'Piramide', [
          ['Pull-up pyramid', '2-4-6-8-10-8-6-4-2', '60–90 s'], ['Dips pyramid', '4-8-12-16-20-16-12-8-4', '60–90 s'],
          ['Push-ups', '150 for time', '', 'Break the sets up however you need', 'Podijeli serije kako ti odgovara'], ['Shrimp squats', '4 × 5 / leg', '90 s']]]
      ]
    ]
  };
  const dose = (d) => (HR ? d.replace(' rounds', ' kruga').replace(' / leg', ' / nozi').replace(' / side', ' / strani').replace(' for time', ' na vrijeme') : d);

  /* ---------- Opening the plan ---------- */
  const params = new URLSearchParams(location.search);
  if (params.has('plan')) { S.unlocked = true; save(); }

  function showUnlocked(target, fresh) {
    target.innerHTML = `
      <div class="hc-unlocked">
        <h3>${esc(T.unlockedTitle)}</h3>
        ${fresh ? `<p>${esc(T.unlockedText)}</p>` : `<p>${esc(T.already)}</p>`}
        <a href="#plan" class="btn-primary px-7 py-4 rounded-xl font-semibold text-center">${esc(T.openPlan)}</a>
      </div>`;
  }
  function unlock() {
    section.hidden = false;
    document.querySelectorAll('[data-hc-get]').forEach((a) => { a.textContent = T.getPlanOpen; a.setAttribute('href', '#plan'); });
    render();
  }

  if (form) {
    form.addEventListener('submit', () => { const n = form.querySelector('[name="FIRSTNAME"]'); if (n) S.name = n.value.trim(); });
    form.addEventListener('signup:done', () => {
      S.unlocked = true; save(); track('holiday-signup');
      showUnlocked(form, true); unlock();
      setTimeout(() => section.scrollIntoView({ behavior: 'smooth', block: 'start' }), 900);
    });
    if (S.unlocked) showUnlocked(form, false);
  }

  /* ---------- Drawing the plan ---------- */
  const total = 8;   // test + 6 workouts + retest
  function stepsDone() { return (S.test ? 1 : 0) + Object.keys(S.done).filter((k) => S.done[k] && k.startsWith((S.level || '') + ':')).length + (S.retest ? 1 : 0); }
  function workoutsDone() { return Object.keys(S.done).filter((k) => S.done[k] && k.startsWith((S.level || '') + ':')).length; }

  function testInputs(prefix, values) {
    const one = (key, label, hint) => `
      <div class="hc-test">
        <label for="${prefix}-${key}">${esc(label)}<small>${esc(hint)}</small></label>
        <input id="${prefix}-${key}" type="number" inputmode="numeric" min="0" max="300" value="${values && values[key] != null ? values[key] : ''}" data-key="${key}">
      </div>`;
    return `<div class="hc-tests">${one('pull', T.pull, T.pullHint)}${one('dip', T.dip, T.dipHint)}${one('push', T.push, T.pushHint)}</div>`;
  }
  function readInputs(card) {
    const out = {}; let ok = true;
    card.querySelectorAll('input[data-key]').forEach((inp) => {
      const v = parseInt(inp.value, 10);
      if (!Number.isFinite(v) || v < 0) { ok = false; inp.classList.add('invalid'); } else { inp.classList.remove('invalid'); out[inp.dataset.key] = v; }
    });
    return ok ? out : null;
  }
  const resultsLine = (r) => `${T.pull} ${r.pull} · ${T.dip} ${r.dip} · ${T.push} ${r.push}`;

  function render() {
    const name = S.name ? esc(S.name) : '';
    const done = stepsDone();
    const level = S.level;
    let html = `
      <h2 class="hc-h2">${T.hi(name)}</h2>
      <p class="hc-sub">${esc(T.intro)}</p>
      <div class="hc-progress"><span style="width:${Math.round((done / total) * 100)}%"></span></div>
      <p class="hc-progress-text">${esc(T.progress(done, total))}</p>`;

    // Step 1: the test
    html += `<div class="hc-card" style="margin-top:22px" data-card="test"><h3>${esc(T.testTitle)}</h3>`;
    if (S.test && !S.editTest) {
      html += `<p style="margin-top:8px"><b style="color:#fff">${esc(T.yourResults)}:</b> ${esc(resultsLine(S.test))}</p>
        <div class="hc-row"><button type="button" class="hc-btn ghost" data-act="redo">${esc(T.redo)}</button></div>`;
    } else {
      html += `<p style="margin-top:8px">${esc(T.testHow)}</p>${testInputs('t', S.test)}
        <p class="signup-status error" data-msg></p>
        <div class="hc-row"><button type="button" class="hc-btn btn-primary" data-act="save-test">${esc(T.saveTest)}</button></div>`;
    }
    html += `</div>`;

    // Level and workouts
    html += `<div class="hc-card"><h3>${level ? esc(T.levelIs(LEVELS[level])) : esc(T.noTest)}</h3>
      <p style="margin-top:10px;font-size:.9rem">${esc(T.levelPick)}</p>
      <div class="hc-tabs">${Object.keys(LEVELS).map((k) => `<button type="button" class="hc-tab${k === level ? ' active' : ''}" data-level="${k}">${esc(LEVELS[k])}</button>`).join('')}</div>`;
    if (level) {
      let n = 0;
      PLAN[level].forEach((week, wi) => {
        html += `<div class="hc-week-title">${esc(T.week(wi + 1))}</div>`;
        week.forEach(([titleEn, titleHr, exercises], di) => {
          n++;
          const id = `${level}:${wi}:${di}`;
          const isDone = Boolean(S.done[id]);
          const next = !isDone && !html.includes('data-next');
          html += `<details class="hc-workout${isDone ? ' done' : ''}"${next ? ' open data-next' : ''}>
            <summary><span class="hc-workout-no">${isDone ? '✓' : n}</span>
              <span class="hc-workout-name">${esc(T.workout(n))}<small>${esc(HR ? titleHr : titleEn)}</small></span>
              <svg class="hc-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
            <div class="hc-workout-body">
              ${exercises.map(([ex, d, rest, noteEn, noteHr]) => `
                <div class="hc-ex"><span class="hc-ex-name">${esc(HR ? NAMES[ex] || ex : ex)}</span><span class="hc-ex-dose">${esc(dose(d))}</span>
                  ${rest || noteEn ? `<span class="hc-ex-meta">${rest ? `${esc(T.rest)}: ${esc(rest)}` : ''}${rest && noteEn ? ' · ' : ''}${noteEn ? esc(HR ? noteHr : noteEn) : ''}</span>` : ''}
                </div>`).join('')}
              <button type="button" class="hc-btn ${isDone ? 'ghost' : 'btn-primary'} hc-done-btn" data-done="${id}">${esc(isDone ? T.doneLabel : T.markDone)}</button>
            </div></details>`;
        });
      });
      html += `<div class="hc-soft">${esc(T.soft)} <a href="index.html#new-year" data-goatcounter-click="holiday-soft-coaching">${esc(T.softLink)}</a></div>`;
    }
    html += `</div>`;

    // Last step: the retest
    const left = 6 - workoutsDone();
    html += `<div class="hc-card" data-card="retest"><h3>${esc(T.retestTitle)}</h3>`;
    if (S.retest && S.test && !S.editRetest) {
      let gain = 0;
      html += `<div class="hc-results">${['pull', 'dip', 'push'].map((k) => {
        const d = S.retest[k] - S.test[k]; gain += Math.max(0, d);
        return `<div class="hc-result"><b>${esc(T[k])}</b><div class="from-to">${S.test[k]} → ${S.retest[k]}</div>
          <div class="gain${d > 0 ? '' : ' none'}">${d > 0 ? '+' : ''}${d} ${esc(T.reps)}</div></div>`;
      }).join('')}</div>
        <p style="margin-top:14px;color:#fff;font-weight:700">${esc(T.gainTotal(gain))}</p>
        <div class="hc-row"><button type="button" class="hc-btn ghost" data-act="redo-retest">${esc(T.redo)}</button></div>`;
    } else {
      html += `<p style="margin-top:8px">${esc(T.retestHow)}${left > 0 && level ? ' ' + esc(T.retestEarly(left)) : ''}</p>${testInputs('r', S.retest)}
        <p class="signup-status error" data-msg></p>
        <div class="hc-row"><button type="button" class="hc-btn btn-primary" data-act="save-retest">${esc(T.saveRetest)}</button></div>`;
    }
    html += `</div>`;

    // The offer, after the retest
    if (S.retest) html += offer();

    root.innerHTML = html;
  }

  function offer() {
    const full = typeof COACHING_FULL !== 'undefined' && COACHING_FULL;
    const ny = !full && typeof CAMPAIGN_END !== 'undefined' && Date.now() < Date.parse(CAMPAIGN_END);
    return `<div class="hc-offer">
      <h3>${esc(T.offerTitle)}</h3>
      <p>${esc(T.offerText)}</p>
      ${ny ? `<p class="hc-ny">${esc(T.offerNY)}</p>` : ''}
      <div class="hc-row">
        <a href="apply.html" class="btn-primary px-6 py-3 rounded-xl font-semibold" data-goatcounter-click="holiday-apply">${esc(T.offerBtn)}</a>
        <a href="index.html#new-year" class="hc-btn ghost" style="text-decoration:none" data-goatcounter-click="holiday-programs">${esc(T.offerMore)}</a>
      </div></div>`;
  }

  /* ---------- Taps ---------- */
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const card = b.closest('[data-card]');
    if (b.dataset.level) { S.level = b.dataset.level; save(); render(); return; }
    if (b.dataset.done) {
      S.done[b.dataset.done] = !S.done[b.dataset.done]; save();
      if (S.done[b.dataset.done]) track('holiday-workout-' + (workoutsDone()));
      render(); return;
    }
    const act = b.dataset.act;
    if (act === 'save-test' || act === 'save-retest') {
      const r = readInputs(card);
      const msg = card.querySelector('[data-msg]');
      if (!r) { msg.textContent = T.fill; return; }
      if (act === 'save-test') {
        const first = !S.test;
        S.test = r; S.editTest = false;
        if (first || !S.level) S.level = levelFor(r.pull);
        track('holiday-test');
      } else { S.retest = r; S.editRetest = false; track('holiday-retest'); }
      save(); render();
      if (act === 'save-retest') setTimeout(() => root.querySelector('.hc-offer')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200);
      return;
    }
    if (act === 'redo') { S.editTest = true; render(); }
    if (act === 'redo-retest') { S.editRetest = true; render(); }
  });
  // Coming back after signing up (or from an email link): open the plan straight away
  if (S.unlocked) unlock();
})();
