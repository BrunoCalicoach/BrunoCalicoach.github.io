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
    testHow: 'Upiši svoj maksimalan broj ponavljanja za svaku vježbu, odrađenih pravilnom tehnikom.',
    pull: 'Zgibovi', pullHint: '',
    aus: 'Australski zgibovi', ausHint: 'Koristi istu visinu šipke kroz cijeli plan.',
    mu: 'Muscle-upovi', muHint: '',
    dip: 'Propadanja', dipHint: '',
    push: 'Sklekovi', pushHint: '',
    saveTest: 'Spremi rezultate',
    yourResults: 'Tvoji rezultati',
    redo: 'Ponovi test',
    levelIs: (l) => `Tvoj plan: ${l}`,
    noTest: 'Napravi test iznad i ovdje se otvara plan za tvoju razinu.',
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
    soft: (l) => (l === 'beginner' ? 'Želiš brže doći do Razine 2? U 1-na-1 coachingu plan je napravljen oko tvojih brojki, a ja te pratim svaki tjedan.'
      : l === 'intermediate' ? 'Želiš brže doći do Razine 3? U 1-na-1 coachingu plan je napravljen oko tvojih brojki, a ja te pratim svaki tjedan.'
      : 'Spreman za svoj sljedeći veliki korak? U 1-na-1 coachingu plan je napravljen oko tvojih ciljeva, a ja te pratim svaki tjedan.'),
    softLink: 'Pogledaj 1-na-1 coaching →',
    unlockedTitle: 'Tvoj plan je spreman!',
    unlockedText: 'Hvala što si potvrdio prijavu! Tvoj plan te čeka ispod.',
    pendingTitle: 'Provjeri svoj inbox',
    pendingText: 'Klikni na poveznicu u e-mailu s adrese coaching@brunozgela.com da potvrdiš prijavu. Plan ti se otvara čim potvrdiš. Ne vidiš e-mail? Pogledaj u Spam ili Promocije.',
    sentTo: 'Poslano na:', wrongEmail: 'Kriva adresa?', signUpAgain: 'Prijavi se ponovno',
    openPlan: 'Otvori moj plan',
    already: 'Već si prijavljen. Tvoj plan te čeka ispod.',
    getPlanOpen: 'Otvori moj plan',
    closedTitle: 'Blagdanski izazov je završio',
    closedText: 'Prijave su zatvorene 6. siječnja. Ako želiš nastaviti, u 1-na-1 coachingu dobivaš plan napravljen oko tvojih rezultata i ciljeva, uz moje povratne informacije svaki tjedan.',
    closedBtn: 'Prijavi se za coaching',
    closedMore: 'Pogledaj programe',
    closedHero: 'Pogledaj programe',
    fill: 'Upiši broj ponavljanja za sve četiri vježbe.'
  } : {
    hi: (n) => (n ? `Hi ${n}, here's your plan` : 'Your plan'),
    intro: 'Do the test, complete 6 workouts over 2 weeks, then retest. Your progress is saved in this browser, so come back to this page on the same device.',
    progress: (d, t) => `${d} of ${t} steps done`,
    testTitle: 'Step 1: The test',
    testHow: 'Enter your maximum number of reps for each exercise, performed with proper technique.',
    pull: 'Pull-ups', pullHint: '',
    aus: 'Australian pull-ups', ausHint: 'Use the same bar height for the whole plan.',
    mu: 'Muscle-ups', muHint: '',
    dip: 'Dips', dipHint: '',
    push: 'Push-ups', pushHint: '',
    saveTest: 'Save my results',
    yourResults: 'Your results',
    redo: 'Redo the test',
    levelIs: (l) => `Your plan: ${l}`,
    noTest: 'Do the test above and the plan for your level opens here.',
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
    soft: (l) => (l === 'beginner' ? 'Want to get to Level 2 faster? With 1-on-1 coaching, your plan is built around your numbers and I check in with you every week.'
      : l === 'intermediate' ? 'Want to get to Level 3 faster? With 1-on-1 coaching, your plan is built around your numbers and I check in with you every week.'
      : 'Ready for your next leap? With 1-on-1 coaching, your plan is built around your goals and I check in with you every week.'),
    softLink: 'See 1-on-1 coaching →',
    unlockedTitle: 'Your plan is ready!',
    unlockedText: 'Thanks for confirming! Your plan is waiting below.',
    pendingTitle: 'Check your inbox',
    pendingText: 'Click the link in the email from coaching@brunozgela.com to confirm your sign-up. Your plan opens as soon as you confirm. Can\'t find the email? Look in Spam or Promotions.',
    sentTo: 'Sent to:', wrongEmail: 'Wrong address?', signUpAgain: 'Sign up again',
    openPlan: 'Open my plan',
    already: "You're already signed up. Your plan is waiting below.",
    getPlanOpen: 'Open my plan',
    closedTitle: 'The Holiday Challenge has ended',
    closedText: 'Sign-ups closed on 6 January. If you want to keep going, 1-on-1 coaching gives you a plan built around your results and goals, with my feedback every week.',
    closedBtn: 'Apply for coaching',
    closedMore: 'See the programs',
    closedHero: 'See the programs',
    fill: 'Enter your reps for all four exercises.'
  };

  const LEVELS = {
    beginner: HR ? 'Razina 1' : 'Level 1',
    intermediate: HR ? 'Razina 2' : 'Level 2',
    advanced: HR ? 'Razina 3' : 'Level 3'
  };
  const levelFor = (pull) => (pull <= 6 ? 'beginner' : pull <= 15 ? 'intermediate' : 'advanced');
  // Only the level the test points to: a level picked by hand earlier is replaced
  S.level = S.test ? levelFor(S.test.pull) : null;

  /* ---------- The workouts: Bruno's plans (sent 2026-12-12) ----------
     Percentages are of the athlete's max in that exercise. Pull-ups, dips and push-ups come from the test,
     so the page shows the actual reps; other exercises show the percentage.
     Kinds: maxout, band, submax (90% → 80%, lower each set), emom (pct or fixed reps), superset (pct per round,
     or fixed reps with emom), reps (fixed sets × reps), rm (heavy sets with added weight), interval, abs (max in 30 s).
     A workout with "circuit" is one set of each exercise per round at 35–45% of max. */
  const NAMES = {
    'Pull-ups': 'Zgibovi', 'Band-assisted pull-ups': 'Zgibovi s elastičnom trakom', 'Light band pull-ups': 'Zgibovi s laganom elastičnom trakom', 'Weighted pull-ups': 'Zgibovi s opterećenjem',
    'Neutral-grip pull-ups': 'Zgibovi neutralnim hvatom', 'Chin-ups': 'Zgibovi pothvatom', 'Push-ups': 'Sklekovi',
    'Australian pull-ups': 'Australski zgibovi', 'Australian chin-ups': 'Australski zgibovi pothvatom',
    'Dips': 'Propadanja', 'Band-assisted dips': 'Propadanja s elastičnom trakom', 'Weighted dips': 'Propadanja s opterećenjem',
    'Muscle-ups': 'Muscle-upovi', 'Band-assisted muscle-ups': 'Muscle-upovi s elastičnom trakom', 'Weighted muscle-ups': 'Muscle-upovi s opterećenjem', 'Squats': 'Čučnjevi',
    'Pistol squats': 'Pistol čučnjevi', 'Supported pistol squats': 'Pistol čučnjevi uz oslonac', 'Wall sit': 'Čučanj uza zid', 'Alternating split squats': 'Naizmjenični split čučnjevi', 'Jump squats': 'Čučnjevi sa skokom',
    'Toes to bar': 'Toes to bar', 'L-sit to toes to bar': 'L-sit do toes to bar', 'L-sit hold': 'L-sit izdržaj', 'Tucked L-sit hold': 'Zgrčeni L-sit izdržaj', 'Leg raises': 'Podizanje nogu', 'Oblique knee raises': 'Kosi podizaji koljena', 'Knee raises': 'Podizanje koljena'
  };
  const MAXKEY = { 'Pull-ups': 'pull', 'Australian pull-ups': 'aus', 'Australian chin-ups': 'aus', 'Muscle-ups': 'mu', 'Dips': 'dip', 'Push-ups': 'push' };
  // Abs (Bruno's list of 14 Dec): sets × work time, rest after each set, then a max hold. Shown under their own "Abs" divider.
  const ab = (n, sets, work, rest) => ({ n, k: 'abs', sets, work, rest });
  const ABS1 = [ab('Oblique knee raises', 3, 20, 40), ab('Knee raises', 2, 20, 40), { n: 'Tucked L-sit hold', k: 'hold' }];   // Level 1
  const ABS3 = [ab('Leg raises', 2, 20, 40), ab('Oblique knee raises', 2, 30, 30), ab('Knee raises', 2, 30, 30), { n: 'L-sit hold', k: 'hold' }];   // Level 2
  const ABS = [ab('Toes to bar', 1, 20, 40), ab('L-sit to toes to bar', 1, 20, 40), ab('Leg raises', 1, 30, 30), ab('Oblique knee raises', 1, 30, 30), ab('Knee raises', 1, 30, 30), { n: 'L-sit hold', k: 'hold' }];   // Level 3
  const CIRCUIT = ['Pull-ups', 'Push-ups', 'Chin-ups', 'Dips', 'Squats'];
  const CIRCUIT2 = ['Pull-ups', 'Dips', 'Australian chin-ups', 'Push-ups', 'Squats'];   // Level 2
  const CPCT2 = { 'Pull-ups': 50, 'Dips': 50, 'Australian chin-ups': 50, 'Push-ups': 50 };
  // Level 3 workouts 2 and 5 start differently by the muscle-up test: 3 or more, 1–2, or 0 (or empty)
  const MU_FIRST = {
    many: { n: 'Muscle-ups', k: 'submax', sets: 3, rest: '3–4 min' },
    few: { n: 'Muscle-ups', k: 'maxout', sets: 3, rest: '3–4 min' },
    none: { n: 'Band-assisted muscle-ups', k: 'attempts', sets: 3, reps: '1–3', rest: '3–4 min' }
  };
  const byMu = (rest) => ({ many: [MU_FIRST.many, ...rest], few: [MU_FIRST.few, ...rest], none: [MU_FIRST.none, ...rest] });

  // Level 1 workouts 1 and 4: with fewer than 3 pull-ups in the test, they start with light band pull-ups and easier dips
  const L1_REST = [
    { n: 'Push-ups', k: 'submax', sets: 4, rest: '90–120 s' },
    { n: 'Australian pull-ups', k: 'submax', sets: 4, rest: '90–120 s' },
    { n: 'Squats', k: 'interval' },
    { n: 'Wall sit', k: 'reps', sets: 3, reps: '20–30 s', rest: '60 s', hold: true }];
  const beginnerWeek = [
    { byPull: {
      low: [
        { n: 'Light band pull-ups', k: 'band', sets: 3, reps: '1–3', rest: '3 min', lightBand: true },
        { n: 'Band-assisted dips', k: 'band', sets: 3, reps: '5–8', rest: '3 min' },
        ...L1_REST],
      normal: [
        { n: 'Pull-ups', k: 'maxout', sets: 3, rest: '3 min' },
        { n: 'Band-assisted dips', k: 'band', sets: 4, reps: '8–12', rest: '3 min' },
        ...L1_REST] } },
    { ex: [
      { n: 'Dips', k: 'maxout', sets: 3, rest: '3 min' },
      { n: 'Band-assisted pull-ups', k: 'band', sets: 4, reps: '5–8', rest: '3 min' },
      { n: 'Australian chin-ups', k: 'submax', sets: 4, rest: '90–120 s' },
      ...ABS1] },
    { ex: [
      { n: 'Band-assisted pull-ups', k: 'emom', every: 2, mins: 20, reps: '3–5', bandIfNeeded: true },
      { n: 'Band-assisted dips', k: 'emom', every: 1.5, mins: 15, reps: '4–6', bandIfNeeded: true },
      { n: ['Australian pull-ups', 'Push-ups'], k: 'superset', sets: 4, pct: [50, 50], rest: '3 min' },
      { n: ['Alternating split squats', 'Jump squats'], k: 'superset', sets: 6, emom: true, reps: ['10 / leg', '10'] }] }
  ];
  const PLAN = {
    beginner: [beginnerWeek, beginnerWeek],
    intermediate: [
      [
        { ex: [
          { n: 'Pull-ups', k: 'maxout', sets: 2, rest: '3–4 min' },
          { n: 'Dips', k: 'submax', sets: 4, rest: '3–4 min' },
          { n: ['Push-ups', 'Australian chin-ups'], k: 'superset', sets: 6, pct: [60, 50], rest: '3–4 min' },
          { n: 'Supported pistol squats', k: 'reps', sets: 4, reps: '8–12 / leg', rest: '90 s', vest: true }] },
        { ex: [
          { n: 'Dips', k: 'maxout', sets: 2, rest: '3–4 min' },
          { n: 'Pull-ups', k: 'submax', sets: 4, rest: '3–4 min' },
          { n: ['Push-ups', 'Australian chin-ups'], k: 'superset', sets: 6, pct: [60, 50], rest: '3–4 min' },
          ...ABS3] },
        { circuit: { rounds: 4, rest: '30–45 s', roundRest: '90 s', pct: 'L2' }, ex: CIRCUIT2 }
      ],
      [
        { ex: [
          { n: 'Pull-ups', k: 'maxout', sets: 3, rest: '3–4 min' },
          { n: ['Dips', 'Australian pull-ups'], k: 'superset', sets: 4, pct: [50, 50], rest: '2–3 min' },
          { n: 'Push-ups', k: 'climb', every: '30 s' },
          { n: ['Alternating split squats', 'Squats'], k: 'superset', sets: 4, reps: ['10 / leg', '20'], addWeight: true }] },
        { ex: [
          { n: 'Dips', k: 'maxout', sets: 3, rest: '3–4 min' },
          { n: ['Pull-ups', 'Push-ups'], k: 'superset', sets: 4, pct: [50, 50], rest: '2–3 min' },
          { n: 'Australian pull-ups', k: 'climb', every: '60 s' },
          ...ABS3] },
        { circuit: { rounds: 4, rest: '30–45 s', roundRest: '90 s', pct: 'L2' }, ex: CIRCUIT2 }
      ]
    ],
    advanced: [
      [
        { ex: [
          { n: 'Weighted dips', k: 'rm', sets: 3, reps: '3–5', rest: '3 min' },
          { n: 'Pull-ups', k: 'submax', sets: 3, rest: '4–5 min' },
          { n: ['Push-ups', 'Australian pull-ups'], k: 'superset', sets: 6, pct: [60, 50], rest: '3 min' },
          { n: 'Pistol squats', k: 'reps', sets: 4, reps: '8–12 / leg', rest: '90 s', vest: true }] },
        { byMu: byMu([
          { n: 'Weighted pull-ups', k: 'rm', sets: 3, reps: '3–5', rest: '3 min' },
          { n: 'Dips', k: 'submax', sets: 3, rest: '3–4 min' },
          { n: 'Push-ups', k: 'emom', mins: 10, pct: [35, 35] },
          ...ABS]) },
        { circuit: { rounds: 4, rest: '30–45 s', roundRest: '90 s', pct: { 'Pull-ups': 35, 'Push-ups': 45, 'Chin-ups': 30, 'Dips': 40 } }, ex: CIRCUIT }
      ],
      [
        { ex: [
          { n: 'Weighted pull-ups', k: 'rm', sets: 3, reps: '1–3', rest: '3 min' },
          { n: 'Dips', k: 'submax', sets: 4, rest: '3–4 min' },
          { n: 'Pull-ups', k: 'climb', every: '60 s' },
          { n: ['Australian pull-ups', 'Push-ups'], k: 'superset', sets: 6, pct: [60, 50], rest: '3 min' },
          { n: ['Alternating split squats', 'Squats'], k: 'superset', sets: 4, reps: ['10 / leg', '20'], addWeight: true }] },
        { byMu: byMu([
          { n: 'Weighted dips', k: 'rm', sets: 3, reps: '1–3', rest: '3 min' },
          { n: 'Push-ups', k: 'submax', sets: 4, rest: '3–4 min' },
          { n: 'Dips', k: 'climb', every: '45 s' },
          ...ABS]) },
        { circuit: { rounds: 4, rest: '30–45 s', roundRest: '90 s' }, ex: CIRCUIT }
      ]
    ]
  };

  /* ---------- Turning an exercise into what the athlete sees ---------- */
  const W = HR ? {
    reps: 'pon.', leg: '/ nozi', each: 'svaku rundu', rounds: (n) => `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'runde' : 'rundi'}`,
    pctOf: (a, b) => (a === b ? `${a}% tvog maksimuma` : `${a}–${b}% tvog maksimuma`),
    pctDown: (a, b) => `${a}% → ${b}% tvog maksimuma, svaka serija malo niže`,
    max: 'Što više strogih ponavljanja', band: (r) => `Odaberi traku s kojom je ${r} ponavljanja izazovno`,
    emom: 'Na početku svake minute; odmaraš do kraja minute', bandEmom: 'S trakom iz 1. treninga',
    every: (m, t) => `Svake ${String(m).replace('.', ',')} min · ${t} min`, everyNote: (m) => `Nova serija kreće svake ${String(m).replace('.', ',')} min; odmaraš do kraja tog vremena`,
    bandIfNeeded: 'Ako treba, koristi elastičnu traku da ostaneš u rasponu ponavljanja', lightBand: 'Koristi traku s kojom u prvoj seriji ne možeš napraviti više od 3 ponavljanja', hold: 'Zadrži položaj',
    climb: 'Ljestve 1 → max', climbNote: (s) => `1 ponavljanje, pa 2, 3… svaki krug jedno više. Novi krug kreće svakih ${s}; staneš kad ga ne možeš završiti`,
    muBand: 'Dodaj laganu elastičnu traku ako ti treba da ostaneš u rasponu od 3–5 ponavljanja',
    attempts: 'Pokušaji', attemptsNote: (r) => `Koristi traku s kojom možeš napraviti ${r} muscle-upa`,
    weightOk: 'Vlastitom težinom ili s teretom koji ti dopušta 6–8 ponavljanja svake minute',
    superset: 'Superset: druga vježba odmah nakon prve', interval: 'Rad 20 s, odmor 20 s, 10 krugova; pronađi svoj tempo',
    abs: (w, r) => `${w} s rada, ${r} s odmora`, absDose: (n, w) => `${n} × ${w} s`, holdDose: 'Max izdržaj', holdNote: 'Drži što dulje možeš uz dobru formu', absTitle: 'Trbušnjaci HIIT', absNote: 'Vježbe radiš jednu za drugom, bez pauze osim odmora koji piše.', rm: (r) => `Dodaj teret tako da ne možeš više od ${r} ponavljanja`, vest: 'Dodaj prsluk s utegom ako je prelagano', addWeight: 'Možeš dodati teret da bude izazovnije',
    circuit: 'Kružni trening', circuitTitle: (r) => `Kružni trening · ${r} kruga`, circuitSub: 'Jedan krug = sve vježbe redom, jedna za drugom',
    circuitFoot: (r, a, b) => `Između vježbi odmori ${a}. Nakon zadnje vježbe odmori ${b} i kreni opet od prve. Ponovi ${r} kruga.`,
    missing: 'Serije i ponavljanja uskoro', pctTip: 'Brojke dolaze iz tvog testa. Kod vježbi koje nisu u testu, postotak se odnosi na najviše ponavljanja koje možeš u toj vježbi.'
  } : {
    reps: 'reps', leg: '/ leg', each: 'each round', rounds: (n) => `${n} rounds`,
    pctOf: (a, b) => (a === b ? `${a}% of your max` : `${a}–${b}% of your max`),
    pctDown: (a, b) => `${a}% → ${b}% of your max, a little lower each set`,
    max: 'As many strict reps as you can', band: (r) => `Pick a band that makes ${r} reps challenging`,
    emom: "Start every minute on the minute; rest for what's left of the minute", bandEmom: 'With the band from workout 1',
    every: (m, t) => `Every ${m} min · ${t} min`, everyNote: (m) => `Start a new set every ${m} min; rest for what's left of that time`,
    bandIfNeeded: 'If needed, use a resistance band to stay in the rep range', lightBand: 'Use a band that lets you do no more than 3 reps in the first set', hold: 'Hold the position',
    climb: 'Ladder 1 → max', climbNote: (s) => `1 rep, then 2, 3… one more each round. Start a new round every ${s}; stop when you can't finish one`,
    muBand: 'Add a light resistance band if you need it to stay in the 3–5 rep range',
    attempts: 'Attempts', attemptsNote: (r) => `Use a band that lets you do ${r} muscle-ups`,
    weightOk: 'Bodyweight, or with added weight that still lets you do 6–8 reps every minute',
    superset: 'Superset: the second exercise right after the first', interval: '20 s work, 20 s rest, 10 rounds; find your tempo',
    abs: (w, r) => `${w} s work, ${r} s rest`, absDose: (n, w) => `${n} × ${w} s`, holdDose: 'Max hold', holdNote: 'Hold as long as you can with good form', absTitle: 'Abs HIIT', absNote: 'Do the exercises one after another, with no breaks except the rest shown.', rm: (r) => `Add weight so you can't do more than ${r} reps`, vest: "Add a weight vest if it's too easy", addWeight: 'You can add weight to make it more challenging',
    circuit: 'Circuit', circuitTitle: (r) => `Circuit · ${r} rounds`, circuitSub: 'One round = every exercise below, one after another',
    circuitFoot: (r, a, b) => `Rest ${a} between exercises. After the last one, rest ${b} and start again from the top. ${r} rounds in total.`,
    missing: 'Sets and reps coming soon', pctTip: "The numbers come from your test. For exercises that aren't in the test, the percentage means: of the most reps you can do in that exercise."
  };
  const nm = (n) => (HR ? NAMES[n] || n : n);
  const leg = (s) => s.replace('/ leg', W.leg);
  const maxOf = (n) => (S.test && MAXKEY[n] && S.test[MAXKEY[n]] > 0 ? S.test[MAXKEY[n]] : null);
  const pc = (max, p) => Math.max(1, Math.round((max * p) / 100));
  const range = (lo, hi) => (lo === hi ? String(lo) : `${lo}–${hi}`);
  // One number per set, going from a% down to b%. curve: biggest drop after the first sets, smaller in the later ones (submax sets)
  // With curve, every set is also at least 1 rep lower than the one before (while above 1), so small maxes still show a drop
  const ladder = (max, sets, a, b, curve) => {
    const reps = Array.from({ length: sets }, (_, i) => { const t = sets > 1 ? i / (sets - 1) : 0; return pc(max, a - (a - b) * (curve ? 1 - (1 - t) * (1 - t) : t)); });
    if (curve) for (let i = 1; i < sets; i++) reps[i] = Math.max(1, Math.min(reps[i], reps[i - 1] - 1));
    return reps.join(' · ');
  };

  function view(e) {
    const name = Array.isArray(e.n) ? e.n.map(nm).join(' + ') : nm(e.n);
    const max = Array.isArray(e.n) ? null : maxOf(e.n);
    const notes = [];
    let dose = '', line = '';
    if (e.k === 'maxout') { dose = `${e.sets} × max`; notes.push(W.max); }
    else if (e.k === 'band') { dose = `${e.sets} × ${e.reps}`; notes.push(e.lightBand ? W.lightBand : W.band(e.reps)); }
    else if (e.k === 'submax') { const [a, b] = e.pct || [90, 65]; dose = max ? ladder(max, e.sets, a, b, true) : `${e.sets} × ${a}→${b}%`; if (!max) notes.push(W.pctDown(a, b)); }
    else if (e.k === 'climb') { dose = W.climb; notes.push(W.climbNote(e.every)); }
    else if (e.k === 'emom') {
      const reps = e.reps || (max ? range(pc(max, e.pct[0]), pc(max, e.pct[1])) : null);
      const what = reps ? `${reps} ${W.reps}` : W.pctOf(e.pct[0], e.pct[1]);
      dose = e.every ? `${W.every(e.every, e.mins)} · ${what}` : `EMOM ${e.mins} min · ${what}`;
      notes.push(e.every ? W.everyNote(e.every) : W.emom); if (e.bandIfNeeded) notes.push(W.bandIfNeeded); if (e.band) notes.push(W.bandEmom); if (e.muBand) notes.push(W.muBand); if (e.weightOk) notes.push(W.weightOk);
    }
    else if (e.k === 'superset') {
      if (!e.sets) { dose = '–'; notes.push(W.missing); }
      else {
        dose = e.emom ? `EMOM · ${W.rounds(e.sets)}` : W.rounds(e.sets);
        // Reps per round for each exercise: fixed, or from the test (null if that exercise has no test result yet)
        const per = e.n.map((x, i) => {
          if (e.reps) return Array(e.sets).fill(leg(e.reps[i]));
          const m = maxOf(x); const [a, b] = e.pct;
          return m ? ladder(m, e.sets, a, b).split(' · ') : null;
        });
        if (per.every(Boolean)) {
          // Both exercises together: "20 + 18 · 20 + 17 · …", or "15 + 15 each round" when every round is the same
          const rounds = per[0].map((_, r) => per.map((p) => p[r]).join(' + '));
          line = rounds.every((x) => x === rounds[0]) ? `${rounds[0]} ${W.each}` : rounds.join(' · ');
        } else {
          e.n.forEach((x) => { const [a, b] = e.pct; notes.push(`${nm(x)}: ${a === b ? W.pctOf(a, b) : W.pctDown(a, b).replace(/,.*$/, '')}`); });
        }
        notes.push(W.superset);
        if (e.addWeight) notes.push(W.addWeight);
      }
    }
    else if (e.k === 'reps') { dose = `${e.sets} × ${leg(e.reps)}`; if (e.hold) notes.push(W.hold); if (e.vest) notes.push(W.vest); }
    else if (e.k === 'attempts') { dose = `${e.sets} × ${e.reps}`; notes.push(W.attemptsNote(e.reps)); }
    else if (e.k === 'rm') { dose = `${e.sets} × ${e.reps}`; notes.push(W.rm(e.reps)); }
    else if (e.k === 'interval') { dose = '10 × 20 s'; notes.push(W.interval); }
    else if (e.k === 'abs') { dose = W.absDose(e.sets, e.work); notes.push(W.abs(e.work, e.rest)); }
    else if (e.k === 'hold') { dose = W.holdDose; notes.push(W.holdNote); }
    return { name, dose, line, rest: e.k === 'abs' ? '' : e.rest || '', notes };
  }
  const CPCT = { 'Pull-ups': 30, 'Chin-ups': 30, 'Push-ups': 40, 'Dips': 40 };
  // Reps for one round of the circuit
  function circuitReps(n, c) {
    const P = c && c.pct === 'L2' ? CPCT2 : c && c.pct ? c.pct : CPCT;
    if (n === 'Squats') return `30 ${W.reps}`;
    const max = maxOf(n === 'Chin-ups' ? 'Pull-ups' : n);
    return max ? `${pc(max, P[n])} ${W.reps}` : W.pctOf(P[n], P[n]);
  }
  function exHtml(v) {
    const meta = [v.rest ? `${T.rest}: ${v.rest}` : '', ...v.notes].filter(Boolean).map(esc).join(' · ');
    return `<div class="hc-ex"><span class="hc-ex-name">${esc(v.name)}</span><span class="hc-ex-dose">${esc(v.dose)}</span>${v.line ? `<span class="hc-ex-line">${esc(v.line)}</span>` : ''}${meta ? `<span class="hc-ex-meta">${meta}</span>` : ''}</div>`;
  }
  function workoutBody(w) {
    if (w.circuit) {
      const c = w.circuit;
      return `<div class="hc-circuit">
        <div class="hc-circuit-head"><span class="hc-circuit-badge" aria-hidden="true">↻</span>
          <div><b>${esc(W.circuitTitle(c.rounds))}</b><small>${esc(W.circuitSub)}</small></div></div>
        <ol class="hc-circuit-list">${w.ex.map((n, i) => `<li><span class="hc-circuit-no">${i + 1}</span><span class="hc-circuit-name">${esc(nm(n))}</span><span class="hc-circuit-reps">${esc(circuitReps(n, c))}</span></li>`).join('')}</ol>
        <div class="hc-circuit-foot">↻ ${esc(W.circuitFoot(c.rounds, c.rest, c.roundRest))}</div>
      </div>`;
    }
    // A small "Abs HIIT" divider before the first ab exercise
    const firstAb = w.ex.findIndex((e) => e.k === 'abs' || e.k === 'hold');
    return w.ex.map((e, i) => (i === firstAb ? `<div class="hc-ex-group">${esc(W.absTitle)}<small>${esc(W.absNote)}</small></div>` : '') + exHtml(view(e))).join('');
  }
  function workoutTitle(w) {
    if (w.circuit) return W.circuit;
    const names = w.ex.slice(0, 2).map((e) => (Array.isArray(e.n) ? e.n.map(nm).join(' + ') : nm(e.n)));
    return names.join(' · ') + (w.ex.length > 2 ? ' …' : '');
  }

  /* ---------- Opening the plan ---------- */
  const params = new URLSearchParams(location.search);
  // The plan opens only after the email is confirmed: Brevo's confirmation link sends people to this page
  // with ?plan (and so do all the challenge emails). A sign-up on its own only shows "check your inbox".
  const freshUnlock = params.has('plan') && !S.unlocked;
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

  // Brevo lists: English sign-ups go to #8 "Holiday challenge", Croatian ones to #9 "Holiday challenge HR" (Croatian emails)
  const list = document.querySelector("[data-hc-list]");
  if (list) list.value = HR ? "9" : "8";
  // Holiday sign-ups use their own Brevo forms, whose confirmation link redirects to the plan
  // (brunozgela.com/holiday.html?plan, or the hr/ page). Until these are filled in, the general
  // "Website sign-up" form is used and the plan opens from the button in Email 1.
  const HOLIDAY_FORM = {
    en: 'https://8d60ce78.sibforms.com/serve/MUIFAKm4ekI9nGej3UzfZyV8Viol3D8jKh36fTCzTRscwd93woMX8I4UF0FQMgZqIfntSxSbhl5cbdWXYX7HQ3TDfO60bbCRUB8t0pUU52ZWbDmSsIkGlRKEtVHuYUIZEMwyFvj7gwPcHEE81Pyw1yHovKe8P3rYofivrz5HnUYf2s07zji2wwNmrfWIz1GdPojaSC0jwZtKLq4yQg==',   // "Holiday challenge EN" -> list #8
    hr: 'https://8d60ce78.sibforms.com/serve/MUIFANmQZoLt8Wstg4r7eXd9EOigE01C5V3H7Ae6sUJ7mUutSEQFMItUh5bjjLzzECYcxdOZQRtltYWV2QPCDWmSYEBmjSBMe8hFG2EhG6P0A8NegPkLleMH9M5c_0HBTJ5z0ZzF-QiVPLWz-KLyfXwT4HWMNzZiTbdKXRNO7X4mnTfUqiW-5uV0lIs2TH35la2OFrasznWskmRlTg==',   // "Holiday challenge HR" -> list #9
  };
  if (form && HOLIDAY_FORM[HR ? 'hr' : 'en']) form.dataset.signupForm = HOLIDAY_FORM[HR ? 'hr' : 'en'];

  if (form) {
    let typedEmail = '';
    form.addEventListener('submit', () => {
      const n = form.querySelector('[name="FIRSTNAME"]'); if (n) S.name = n.value.trim();
      const e = form.querySelector('[name="EMAIL"]'); if (e) typedEmail = e.value.trim();
    });
    // "Check your inbox" shows the address that was typed, so a typo is easy to spot; "Sign up again" reloads the empty form
    form.addEventListener('signup:done', () => {
      track('holiday-signup');
      form.innerHTML = `
        <div class="hc-unlocked">
          <h3>${esc(T.pendingTitle)}</h3>
          <p>${esc(T.pendingText)}</p>
          ${typedEmail ? `<p class="hc-sent-to">${esc(T.sentTo)} <b>${esc(typedEmail)}</b></p>
          <p class="hc-sent-to">${esc(T.wrongEmail)} <button type="button" class="hc-link" data-hc-again>${esc(T.signUpAgain)}</button></p>` : ''}
        </div>`;
      form.querySelector('[data-hc-again]')?.addEventListener('click', () => {
        track('holiday-signup-again');
        try { sessionStorage.setItem('hc-again', '1'); } catch (e) { /* private mode */ }
        history.replaceState(null, '', location.pathname);
        location.reload();
      });
    });
    // After "Sign up again": straight back to the empty form
    let again = false;
    try { again = sessionStorage.getItem('hc-again') === '1'; sessionStorage.removeItem('hc-again'); } catch (e) { /* private mode */ }
    if (again && !S.unlocked) setTimeout(() => form.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300);
    if (S.unlocked) showUnlocked(form, freshUnlock);
  }

  // Sign-ups close on 6 January (same day the home page band goes away). People who already signed up
  // (saved in this browser, or arriving from an email link with ?plan) keep their plan.
  // Preview: ?holiday=closed shows the closed page early, ?holiday=on keeps sign-ups open after the date.
  const SIGNUP_END = '2027-01-06T00:00:00+01:00';
  const closed = !/[?&]holiday=on/.test(location.search) &&
    (Date.now() >= Date.parse(SIGNUP_END) || /[?&]holiday=closed/.test(location.search));
  if (closed && !S.unlocked && form) {
    form.innerHTML = `
      <div class="hc-unlocked">
        <h3>${esc(T.closedTitle)}</h3>
        <p>${esc(T.closedText)}</p>
        <a href="apply.html" class="btn-primary px-7 py-4 rounded-xl font-semibold text-center" data-goatcounter-click="holiday-closed-apply">${esc(T.closedBtn)}</a>
        <a href="index.html#plans" class="hc-btn ghost" style="text-decoration:none" data-goatcounter-click="holiday-closed-programs">${esc(T.closedMore)}</a>
      </div>`;
    form.closest('.hc-signup')?.classList.add('hc-closed');
    document.querySelectorAll('[data-hc-get]').forEach((a) => { a.textContent = T.closedHero; a.setAttribute('href', 'index.html#plans'); });
  }

  /* ---------- Drawing the plan ---------- */
  const total = 8;   // test + 6 workouts + retest
  function stepsDone() { return (S.test ? 1 : 0) + Object.keys(S.done).filter((k) => S.done[k] && k.startsWith((S.level || '') + ':')).length + (S.retest ? 1 : 0); }
  function workoutsDone() { return Object.keys(S.done).filter((k) => S.done[k] && k.startsWith((S.level || '') + ':')).length; }

  function testInputs(prefix, values) {
    const one = (key, label, hint, opt) => `
      <div class="hc-test"${opt ? ` data-mu-field${muShown(values) ? '' : ' hidden'}` : ''}>
        <label for="${prefix}-${key}">${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ''}</label>
        <input id="${prefix}-${key}" type="number" inputmode="numeric" min="0" max="300" value="${values && values[key] != null ? values[key] : ''}" data-key="${key}"${opt ? ' data-opt' : ''}>
      </div>`;
    return `<div class="hc-tests">${one('pull', T.pull, T.pullHint)}${one('aus', T.aus, T.ausHint)}${one('dip', T.dip, T.dipHint)}${one('push', T.push, T.pushHint)}${one('mu', T.mu, T.muHint, true)}</div>`;
  }
  function readInputs(card) {
    const out = {}; let ok = true;
    card.querySelectorAll('input[data-key]').forEach((inp) => {
      if (inp.hasAttribute('data-opt') && (inp.closest('[data-mu-field]').hidden || inp.value.trim() === '')) return;   // muscle-ups: optional
      const v = parseInt(inp.value, 10);
      if (!Number.isFinite(v) || v < 0) { ok = false; inp.classList.add('invalid'); } else { inp.classList.remove('invalid'); out[inp.dataset.key] = v; }
    });
    return ok ? out : null;
  }
  const resultsLine = (r) => `${T.pull} ${r.pull}${r.aus != null ? ` · ${T.aus} ${r.aus}` : ''} · ${T.dip} ${r.dip} · ${T.push} ${r.push}${r.mu != null ? ` · ${T.mu} ${r.mu}` : ''}`;
  // Muscle-up field: only for Level 3 (16+ pull-ups, Advanced picked, or already filled in)
  const muShown = (values) => (values && values.mu != null) || S.level === 'advanced' || (S.test && S.test.pull >= 16);
  // A workout with muscle-ups becomes its replacement when the test has fewer than its minimum
  const pick = (w) => { if (w.byPull) return { ex: w.byPull[S.test && S.test.pull >= 3 ? 'normal' : 'low'] }; if (!w.byMu) return w; const m = (S.test && S.test.mu) || 0; return { ex: w.byMu[m >= 3 ? 'many' : m > 0 ? 'few' : 'none'] }; };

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
    // Only the plan for the level the test points to (no switching between levels)
    html += `<div class="hc-card"><h3>${level ? esc(T.levelIs(LEVELS[level])) : esc(T.noTest)}</h3>`;
    if (level) {
      let n = 0;
      html += `<p class="hc-ex-meta" style="margin-top:14px">${esc(W.pctTip)}</p>`;
      PLAN[level].forEach((week, wi) => {
        html += `<div class="hc-week-title">${esc(T.week(wi + 1))}</div>`;
        week.forEach((w, di) => {
          n++;
          const id = `${level}:${wi}:${di}`;
          const isDone = Boolean(S.done[id]);
          const next = !isDone && !html.includes('data-next');
          html += `<details class="hc-workout${isDone ? ' done' : ''}"${next ? ' open data-next' : ''}>
            <summary><span class="hc-workout-no">${isDone ? '✓' : n}</span>
              <span class="hc-workout-name">${esc(T.workout(n))}<small>${esc(workoutTitle(pick(w)))}</small></span>
              <svg class="hc-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
            <div class="hc-workout-body">
              ${workoutBody(pick(w))}
              <button type="button" class="hc-btn ${isDone ? 'ghost' : 'btn-primary'} hc-done-btn" data-done="${id}">${esc(isDone ? T.doneLabel : T.markDone)}</button>
            </div></details>`;
        });
      });
      html += `<div class="hc-soft">${esc(T.soft(level))} <a href="index.html#new-year" data-goatcounter-click="holiday-soft-coaching">${esc(T.softLink)}</a></div>`;
    }
    html += `</div>`;

    // Last step: the retest
    const left = 6 - workoutsDone();
    html += `<div class="hc-card" data-card="retest"><h3>${esc(T.retestTitle)}</h3>`;
    if (S.retest && S.test && !S.editRetest) {
      let gain = 0;
      html += `<div class="hc-results">${['pull', 'aus', 'dip', 'push', 'mu'].filter((k) => S.test[k] != null && S.retest[k] != null).map((k) => {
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

  /* ---------- Typing ---------- */
  // Show the muscle-up field as soon as the pull-ups typed reach the Advanced level
  root.addEventListener('input', (e) => {
    if (e.target.dataset.key !== 'pull') return;
    const f = e.target.closest('[data-card]').querySelector('[data-mu-field]');
    if (f) f.hidden = !(parseInt(e.target.value, 10) >= 16 || S.level === 'advanced' || f.querySelector('input').value !== '');
  });

  /* ---------- Taps ---------- */
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const card = b.closest('[data-card]');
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
        // The test result always sets the level
        S.test = r; S.editTest = false;
        S.level = levelFor(r.pull);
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
  if (freshUnlock) { track('holiday-confirmed'); setTimeout(() => section.scrollIntoView({ behavior: 'smooth', block: 'start' }), 600); }
})();
