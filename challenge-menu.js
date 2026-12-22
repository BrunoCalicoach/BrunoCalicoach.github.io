// Start menu, today's workout and the progress screen.
// Kept apart from the test tools so it can move to the member area later as it is.
// Loaded before challenge-test.js, whose globals (testState, draft, render...) it uses at run time.

const TRAINING_DAYS = CHALLENGE.trainingDays;
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Rough height the body rises in one pull-up, for the "you climbed" fact
const PULL_UP_METRES = 0.6;

// Days the testing panel moves the app's date by. Always 0 for members.
let testDayShift = 0;

function appNow() {
  const now = new Date();
  now.setDate(now.getDate() + testDayShift);
  return now;
}

function todayText() {
  const now = appNow();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function scheduleText() {
  return Object.keys(TRAINING_DAYS).map((weekday) => WEEKDAY_NAMES[weekday].slice(0, 3)).join(', ');
}

// The next workout not done yet this week
function nextWorkoutDay() {
  const done = (draft && draft.daysDone) || {};
  return CHALLENGE.days.find((day) => !done[day]) || CHALLENGE.days.length;
}

function trainedToday() {
  const today = todayText();
  const lastLog = testState.logs[currentWeek() - 1];
  return [draft && draft.days, lastLog && lastLog.days].some((days) => days && Object.values(days).some((day) => day && day.date === today));
}

// What "Let's Workout" shows first: train now, or a rest day with the choice to train anyway
function todayStatus() {
  const weekday = appNow().getDay();
  const next = nextWorkoutDay();
  if (trainedToday()) return { rest: true, title: 'Today\'s workout is done', text: 'Recovery is part of the plan. Rest up and come back tomorrow.', next };
  if (!TRAINING_DAYS[weekday]) {
    let ahead = 1;
    while (!TRAINING_DAYS[(weekday + ahead) % 7]) ahead += 1;
    const when = ahead === 1 ? 'tomorrow' : WEEKDAY_NAMES[(weekday + ahead) % 7];
    return { rest: true, title: 'Rest day today', text: `Your next workout is ${when}. Resting lets your muscles adapt, but you can train today if your schedule needs it.`, next };
  }
  return { rest: false, next };
}

/* ---------- Start menu ---------- */

function testingProgressText() {
  if (testingComplete()) return planLock() ? 'All tests done: see your level' : 'All tests done: create your plan';
  const next = TESTING_DAYS.find((item) => !testingDayDone(item.day)).day;
  return next === 1 ? CHALLENGE.testIntro : `Continue with testing Day ${next}`;
}

// The menu icons move the first time each menu is seen after opening the app, not on every way back to it
const menusSeen = {};
function firstLook(menu) {
  const first = !menusSeen[menu];
  menusSeen[menu] = true;
  return first;
}

// Monday to Sunday, with the training days filled in
function weekLetters(moving) {
  return `<span class="week-letters${moving ? ' is-moving' : ''}" role="img" aria-label="${scheduleText()}">${[1, 2, 3, 4, 5, 6, 0].map((weekday, i) => `<span class="${TRAINING_DAYS[weekday] ? 'on' : ''}" style="--i:${i}">${WEEKDAY_NAMES[weekday][0]}</span>`).join('')}</span>`;
}

// One line of the menu: big icon, title and a few words
function menuLine(name, title, text, moving) {
  return `${iconTile(name, 46, moving)}
    <span class="menu-words"><span class="menu-title">${esc(title)}</span><span class="menu-text">${text}</span></span>`;
}

// First visit: testing is the only way in, everything else waits for the plan it creates
function firstTimeMenu() {
  const step = (name, title, text) => `<div>${iconTile(name, 34)}<div>${title}</div><div class="path-text">${text}</div></div>`;
  const arrow = `<div class="path-arrow">${icon('next', 20)}</div>`;
  const moving = firstLook('locked');
  const locked = (name, title, text) => `<div class="menu-option is-locked">${menuLine(name, title, text, moving)}${icon('lock', 20)}</div>`;
  const testing = Object.keys(testingState().results).length;
  return `<div class="grid gap-4">
    <div>
      <div class="menu-kicker">9-WEEK CHALLENGE</div>
      <h1 class="menu-welcome">Welcome!</h1>
    </div>
    <section class="card">
      <h2 class="text-lg font-bold text-center">How it works</h2>
      <div class="path">
        ${step('target', 'Test', CHALLENGE.testLength)}${arrow}${step('plan', 'Get your plan', 'made for you')}${arrow}${step('pull', 'Train', `${PLAN_WEEKS} weeks`)}
      </div>
    </section>
    <button type="button" class="btn-primary player-button button-icon" data-tab="test">${icon('target')}${testing ? 'Continue testing' : 'Start testing'}</button>
    ${testing ? `<p class="text-sm text-gray-600 text-center">${testingProgressText()}</p>` : ''}
    <p class="tip mt-2">${icon('lock', 18)}<span>${planLock() ? `The test and your level are free. The full plan is ${euro(planLock().price)}, paid once.` : 'Opens after testing'}</span></p>
    <div class="menu-grid">${locked('pull', 'Workout', `${CHALLENGE.days.length} workouts a week`)}${locked('calendarCheck', 'Calendar', weekLetters(moving))}${locked('progress', 'Progress', 'Reps, records and stats')}${locked('play', 'Exercises', 'See how every exercise is done')}</div>
  </div>`;
}

function homePanel(plan, weeks) {
  if (needsResults()) return firstTimeMenu();
  const week = currentWeek();
  const finished = week > PLAN_WEEKS;
  const status = finished ? null : todayStatus();
  const line = finished
    ? `All ${PLAN_WEEKS} weeks are done, amazing work! ${testState.retesting ? 'Finish your retest to see how much you improved.' : retestRestText() || 'Time to see how much you improved.'}`
    : status.rest ? `${status.title}.` : `Today: Day ${status.next}.`;
  const moving = firstLook('open');
  const option = (target, name, title, text) => `<button type="button" class="menu-option" ${target}>${menuLine(name, title, text, moving)}</button>`;
  return `<div class="grid gap-4">
    <section class="card text-center">
      <div class="menu-week">${finished ? 'Plan complete' : `${cycleNumber() > 1 ? `Cycle ${cycleNumber()} · ` : ''}Week ${week} of ${PLAN_WEEKS}`}</div>
      <p class="mt-1 text-gray-600">${esc(line)}</p>
    </section>
    <div class="menu-grid">
      ${finished
    ? option('data-action="start-retest"', 'target', testState.retesting ? 'Continue your retest' : 'Start your retest', testState.retesting ? TESTING_DAYS.length > 1 ? `${TESTING_DAYS.filter((item) => testingDayDone(item.day)).length} of ${TESTING_DAYS.length} testing days done` : 'Pick up where you left off' : 'The same tests again, then your next plan')
    : option('data-tab="week"', 'pull', 'Let\'s Workout', status.rest ? `Next up: Day ${status.next}` : 'Start today\'s workout')}
      ${option('data-tab="plan"', 'calendarCheck', 'Workout Calendar', weekLetters(moving))}
      ${option('data-tab="progress"', 'progress', 'Your Progress', 'Reps, records and stats')}
      ${option('data-tab="showcase"', 'play', 'Exercise Showcase', 'See how every exercise is done')}
    </div>
  </div>`;
}

// Shown above the day's workout when today is a rest day, until the athlete chooses to train anyway
function restNotice(status) {
  return `<section class="card text-center grid gap-3">
    <span class="icon-tile icon-tile-big mx-auto">${icon('moon', 40)}</span>
    <h3 class="text-xl font-bold">${esc(status.title)}</h3>
    <p class="text-gray-600">${esc(status.text)}</p>
    <button type="button" class="btn-primary player-button" data-action="train-anyway">Train anyway: Day ${status.next}</button>
  </section>`;
}

/* ---------- Progress ---------- */

// Every exercise logged on a day that was actually done: finished weeks, plus finished days of this week
function doneEntries(plan) {
  const entries = [];
  const add = (week, log, days) => plan.exercises.forEach((exercise) => {
    if (exercise.kind === 'fixed' || !log.ex[exercise.id] || !days.includes(exercise.day)) return;
    let actual = log.ex[exercise.id].actual.map((n) => Number(n) || 0);
    // A ladder saves its last finished round: 4 rounds were 1 + 2 + 3 + 4 reps
    if (exercise.kind === 'climb') actual = Array.from({ length: actual[0] }, (_, i) => i + 1);
    entries.push({ week, day: exercise.day, exercise, actual });
  });
  Object.keys(testState.logs).forEach((key) => {
    const log = testState.logs[key];
    add(Number(key), log, log.daysDone ? CHALLENGE.days.filter((day) => log.daysDone[day]) : CHALLENGE.days);
  });
  if (draft && draft.daysDone) add(draft.week, draft, CHALLENGE.days.filter((day) => draft.daysDone[day]));
  return entries;
}

const MOVEMENT_NAMES = { pull: 'Pull-ups', dip: 'Dips', push: 'Push-ups', chin: 'Chin-ups' };

// Reps by movement: a superset counts each side apart, so rows and neutral pull-ups get their own line
function movementTotals(entries) {
  const totals = {};
  const add = (name, n) => { totals[name] = (totals[name] || 0) + n; };
  entries.forEach(({ exercise, actual }) => {
    if (exercise.kind === 'superset') actual.forEach((n, i) => add(exercise.sides[i % 2], n));
    else add(exercise.movement || MOVEMENT_NAMES[exercise.family] || exercise.name, repsTotal(actual));
  });
  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
}

function workoutDays() {
  const list = [];
  const add = (week, days, done) => CHALLENGE.days.forEach((day) => {
    if (days && days[day] && (!done || done[day])) list.push(Object.assign({ week, day }, days[day]));
  });
  Object.keys(testState.logs).forEach((key) => add(Number(key), testState.logs[key].days, testState.logs[key].daysDone));
  if (draft) add(draft.week, draft.days, draft.daysDone || {});
  return list;
}

function statTile(name, value, label) {
  return `<div class="stat"><div class="stat-icon">${icon(name, 22)}</div><div class="stat-value">${esc(value)}</div><div class="stat-label">${esc(label)}</div></div>`;
}

function progressPanel(plan) {
  const entries = doneEntries(plan);
  const compare = (testState.cycles || []).length
    ? '<button type="button" class="btn-outline player-button" data-tab="compare">See your retest results</button>'
    : '';
  if (!entries.length) {
    return `<div class="grid gap-4">${compare}<section class="card text-center grid gap-3">
      <h3 class="text-xl font-bold">Your progress starts with the first workout${cycleNumber() > 1 ? ' of this plan' : ''}</h3>
      <p class="text-gray-600">Finish a workout and your reps, records and stats show up here.</p>
      <button type="button" class="btn-primary player-button" data-tab="week">Let's Workout</button>
    </section></div>`;
  }
  const days = workoutDays();
  const total = entries.reduce((sum, entry) => sum + repsTotal(entry.actual), 0);
  const minutes = days.reduce((sum, day) => sum + (day.minutes || 0), 0);
  const movements = movementTotals(entries);
  const climbing = movements.filter(([name]) => /pull-ups|chin-ups/i.test(name) && !/australian/i.test(name)).reduce((sum, [, n]) => sum + n, 0);

  // Reps per week, as bars
  const byWeek = {};
  entries.forEach((entry) => { byWeek[entry.week] = (byWeek[entry.week] || 0) + repsTotal(entry.actual); });
  const most = Math.max(...Object.values(byWeek));
  const bars = Object.keys(byWeek).map((week) => `<div class="bar-row">
    <span class="bar-name">Week ${week}</span>
    <span class="bar-track"><span class="bar-fill" style="width:${(byWeek[week] / most) * 100}%"></span></span>
    <span class="bar-value">${byWeek[week]}</span>
  </div>`).join('');

  // Best first set on every submax exercise, against where it started
  let firstSetGain = 0;
  const records = plan.exercises.filter((exercise) => exercise.kind === 'straight').map((exercise) => {
    const best = Math.max(0, ...entries.filter((entry) => entry.exercise === exercise).map((entry) => entry.actual[0] || 0));
    const start = exercise.seq[0].reps[0];
    if (best > start) firstSetGain += best - start;
    return best ? `<li class="record-row"><span>${esc(exercise.name)}</span><span><strong>${best}</strong> <span class="plan-row-meta">started at ${start}</span></span></li>` : '';
  }).join('');

  // Most reps in one workout
  const perWorkout = {};
  entries.forEach((entry) => { const key = `Week ${entry.week}, Day ${entry.day}`; perWorkout[key] = (perWorkout[key] || 0) + repsTotal(entry.actual); });
  const [bestDay, bestDayReps] = Object.entries(perWorkout).sort((a, b) => b[1] - a[1])[0];

  const facts = [
    climbing ? `Your pull-ups lifted you about ${Math.round(climbing * PULL_UP_METRES)} metres, roughly ${Math.max(1, Math.round((climbing * PULL_UP_METRES) / 3))} floors of a building.` : '',
    `Your biggest workout so far: ${bestDayReps} reps in ${bestDay}.`,
    firstSetGain ? `Your first sets have grown by ${firstSetGain} reps in total since week 1.` : ''
  ].filter(Boolean);

  const recent = days.filter((day) => day.date).slice(-6).reverse().map((day) => {
    const reps = entries.filter((entry) => entry.week === day.week && entry.day === day.day).reduce((sum, entry) => sum + repsTotal(entry.actual), 0);
    return `<li class="record-row"><span>Week ${day.week}, Day ${day.day} <span class="plan-row-meta">· ${esc(day.date)}</span></span><span><strong>${reps}</strong> reps${day.effort ? ` · effort ${day.effort}/10` : ''}</span></li>`;
  }).join('');

  return `<div class="grid gap-4">
    ${compare}
    <div class="stat-grid">
      ${statTile('check', String(days.length), days.length === 1 ? 'workout done' : 'workouts done')}
      ${statTile('pull', total.toLocaleString('en'), 'total reps')}
      ${statTile('clock', minutes ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : '–', 'training time')}
      ${statTile('calendar', `${Math.min(currentWeek(), PLAN_WEEKS)}/${PLAN_WEEKS}`, 'current week')}
    </div>
    <section class="card">
      <h3 class="font-bold title-icon">${icon('pull', 20)}Reps by exercise</h3>
      <ul class="record-list mt-2">${movements.map(([name, n]) => `<li class="record-row"><span>${esc(name)}</span><strong>${n.toLocaleString('en')}</strong></li>`).join('')}</ul>
    </section>
    <section class="card">
      <h3 class="font-bold title-icon">${icon('progress', 20)}Reps per week</h3>
      <div class="grid gap-2 mt-3">${bars}</div>
    </section>
    ${records ? `<section class="card"><h3 class="font-bold title-icon">${icon('trophy', 20)}Best first sets</h3><ul class="record-list mt-2">${records}</ul></section>` : ''}
    <section class="card">
      <h3 class="font-bold title-icon">${icon('info', 20)}Did you know?</h3>
      <ul class="fact-list mt-2">${facts.map((fact) => `<li>${esc(fact)}</li>`).join('')}</ul>
    </section>
    ${recent ? `<section class="card"><h3 class="font-bold title-icon">${icon('calendar', 20)}Recent workouts</h3><ul class="record-list mt-2">${recent}</ul></section>` : ''}
  </div>`;
}
