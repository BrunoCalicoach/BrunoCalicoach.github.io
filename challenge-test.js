const testApp = document.getElementById('test-app');
const TEST_STORAGE_KEY = CHALLENGE.storageKey;
// Set by challenge-account.js on the member page. The test page has no account and saves only in this browser.
const member = window.challengeMember || null;

let testState = loadTestState();
// The week being logged is saved too, so a reload in the middle of a week keeps finished workouts
let draft = testState.draft || null;
let lastMessage = '';
// On a rest day, Let's Workout shows a notice first; this is true once the athlete chooses to train anyway
let trainAnyway = false;

function loadTestState() {
  if (member) {
    return Object.assign({ results: null, logs: {}, planVersion: PLAN_VERSION }, member.state, { athlete: 'custom', tab: 'home', editing: false, manual: false });
  }
  try {
    const saved = JSON.parse(localStorage.getItem(TEST_STORAGE_KEY));
    // Weeks logged on an older plan cannot be replayed on this one, and old results miss the new tests
    if (saved && saved.planVersion !== PLAN_VERSION) {
      return { athlete: TEST_PLANS[saved.athlete] ? saved.athlete : 'custom', results: null, logs: {}, tab: 'home', planVersion: PLAN_VERSION, planChanged: true };
    }
    if (saved && (TEST_PLANS[saved.athlete] || saved.athlete === 'custom')) return Object.assign({ tab: 'home', logs: {} }, saved);
  } catch (error) { /* Storage can be blocked. The page still works until it is closed. */ }
  return { athlete: 'custom', results: null, logs: {}, tab: 'home', planVersion: PLAN_VERSION };
}

// The coach's test tools show after opening the page once with #tools; this device then keeps showing them
function coachDevice() {
  if (member) return false;
  try {
    if (location.hash === '#tools') localStorage.setItem('challengeCoach', 'yes');
    return localStorage.getItem('challengeCoach') === 'yes' || location.hash === '#tools';
  } catch (error) {
    return location.hash === '#tools';
  }
}

function needsResults() {
  return testState.athlete === 'custom' && (!testState.results || testState.editing);
}

function saveTestState() {
  testState.draft = draft;
  testState.player = player;
  if (member) {
    member.save(testState);
    return;
  }
  try {
    localStorage.setItem(TEST_STORAGE_KEY, JSON.stringify(testState));
  } catch (error) { /* See loadTestState */ }
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// A member keeps the plan they started with, so later changes to the rules never move a plan in progress
function keepMemberPlan() {
  if (member) testState.plan = buildPersonalPlan(testState.results);
}

function activePlan() {
  if (member && testState.results) {
    if (!testState.plan) keepMemberPlan();
    return testState.plan;
  }
  if (testState.athlete !== 'custom') return preparePlan(testState.athlete);
  return testState.results ? buildPersonalPlan(testState.results) : preparePlan('medium');
}

function resultsForm() {
  const retest = testState.retesting;
  const saved = (retest ? testingState().results : testState.results) || {};
  const fields = TEST_FIELDS.map((field) => {
    const id = 'result-' + field.key;
    const value = saved[field.key] === undefined ? '' : saved[field.key];
    return `<div>
      <label class="exercise-title block" for="${id}">${esc(field.label)}</label>
      <div class="stepper mt-2">
        <button type="button" class="step" data-result="${field.key}" data-change="-1" aria-label="One less, ${esc(field.label)}">&minus;</button>
        <input id="${id}" class="set-input" type="number" min="0" inputmode="numeric" value="${value}">
        <button type="button" class="step" data-result="${field.key}" data-change="1" aria-label="One more, ${esc(field.label)}">+</button>
      </div>
    </div>`;
  }).join('');
  return `<section class="card grid gap-5">
    <div>
      <h2 class="text-2xl font-bold">Enter test results</h2>
      <p class="text-gray-600 mt-2">Your ${PLAN_WEEKS}-week plan is built from these ${TEST_FIELDS.length} results.</p>
      ${testState.planChanged ? '<p class="target mt-2">The plan has changed, with new exercises and tests, so earlier results and logged weeks were cleared.</p>' : ''}
    </div>
    <div class="result-grid">${fields}</div>
    <p id="results-error" class="target" role="alert" hidden></p>
    <button type="button" class="btn-primary" data-action="create">${retest ? 'See how much I improved' : planLock() ? 'See my level' : testState.results ? 'Update my plan' : 'Create my plan'}</button>
    ${testState.results && !retest ? `${planLock() ? '' : '<p class="text-sm text-gray-600">Updating your results starts the plan again from week 1.</p>'}<button type="button" class="btn-outline" data-action="cancel-edit">${planLock() ? 'Keep my results' : 'Keep my current plan'}</button>` : ''}
  </section>`;
}

function createPlanFromForm() {
  const results = {};
  const missing = TEST_FIELDS.some((field) => {
    const raw = document.getElementById('result-' + field.key).value;
    results[field.key] = Number(raw);
    return (raw === '' && !field.optional) || !Number.isFinite(results[field.key]) || results[field.key] < 0;
  });
  if (missing) {
    const error = document.getElementById('results-error');
    error.textContent = `Enter a number for ${TEST_FIELDS.some((field) => field.optional) ? 'every test' : `all ${TEST_FIELDS.length} results`}.`;
    error.hidden = false;
    return;
  }
  startPlan(results, 'Your plan is ready. Start with week 1, Day 1.');
}

function currentWeek() {
  return Object.keys(testState.logs).length + 1;
}

function makeDraft(plan, weeks) {
  const week = currentWeek();
  if (week > PLAN_WEEKS) return null;
  const targets = weeks[week - 1].targets;
  const next = { week, activeDay: 1, days: {}, daysDone: {}, ex: {} };
  CHALLENGE.days.forEach((day) => { next.days[day] = defaultDay(); });
  plan.exercises.forEach((exercise) => {
    if (exercise.kind === 'fixed' || !inWeek(exercise, week)) return;
    next.ex[exercise.id] = { actual: fillActual(exercise, targets[exercise.id], week, 'hit'), tooEasy: false };
  });
  return next;
}

function checkinButtons(day, key, label, max) {
  const value = draft.days[day][key];
  let buttons = '';
  for (let n = 1; n <= max; n += 1) {
    buttons += `<button type="button" class="checkin-button${n === value ? ' active' : ''}" aria-pressed="${n === value}" data-checkin="${key}" data-day="${day}" data-value="${n}">${n}</button>`;
  }
  return `<div role="group" aria-label="${label}">
    <div class="checkin-label">${label}</div>
    <div class="checkin-row">${buttons}</div>
  </div>`;
}

function setLabel(exercise, i) {
  if (exercise.kind === 'climb') return 'Rounds finished';
  if (exercise.kind === 'superset') return `${exercise.sides[i % 2]} ${Math.floor(i / 2) + 1}`;
  return `${exercise.kind === 'emom' || exercise.kind === 'circuit' || exercise.roundLabel ? 'Round' : 'Set'} ${i + 1}`;
}

function setInputs(exercise) {
  return draft.ex[exercise.id].actual.map((value, i) => {
    const label = setLabel(exercise, i);
    const data = `data-ex="${exercise.id}" data-set="${i}"`;
    return `<div>
      <label class="set-label" for="${exercise.id}-${i}">${label}</label>
      <div class="stepper">
        <button type="button" class="step" data-step="-1" ${data} aria-label="One rep less, ${label}">&minus;</button>
        <input id="${exercise.id}-${i}" class="set-input" type="number" min="0" inputmode="numeric" value="${value}" ${data}>
        <button type="button" class="step" data-step="1" ${data} aria-label="One rep more, ${label}">+</button>
      </div>
    </div>`;
  }).join('');
}

function exerciseCard(exercise, target) {
  const rest = target && target.rest ? target.rest + ' between exercises' : exercise.rest;
  const meta = [rest && 'Rest: ' + rest, exercise.tempo && 'Tempo: ' + exercise.tempo, target && exercise.kind !== 'band' ? target.load : exercise.load].filter(Boolean).join(' · ');
  if (exercise.kind === 'fixed') {
    return `<div class="exercise exercise-unchanged text-center">
      <div class="exercise-title">${esc(exercise.name)}</div>
      <div class="target mt-1">${esc(exercise.text)}</div>
      <div class="exercise-info mt-1">${esc(meta)}</div>
      <div class="text-sm text-gray-700 mt-1">Stays the same each week</div>
    </div>`;
  }
  const entry = draft.ex[exercise.id];
  const tag = target.lighter ? '<span class="tag tag-lighter">Lighter</span>' : target.rebuilt ? '<span class="tag tag-rebuilt">Rebuilt</span>' : '';
  const hint = exercise.kind === 'band' ? '3 sets of 3 reps moves you to the next band.'
    : exercise.noEasy || exercise.kind === 'range' ? exercise.kind === 'climb' ? 'Set it to the last round you finished.' : 'Set it to the reps you really did.'
    : exercise.kind === 'straight' && currentWeek() > 1 ? 'Go past the first-set target if you feel strong.'
    : '';
  return `<div class="exercise">
    <div class="exercise-head">
      <div class="flex flex-wrap items-center justify-center gap-2"><span class="exercise-title">${esc(exercise.name)}</span>${tag}</div>
      <div class="target mt-1">Target: ${esc(shortTarget(exercise, target))}</div>
      <div class="exercise-info mt-1">${esc(meta)}</div>
      ${hint ? `<div class="text-sm text-gray-700 mt-1">${esc(hint)}</div>` : ''}
    </div>
    <div class="set-grid mt-3">${setInputs(exercise)}</div>
    <label class="easy-row mt-3"${exercise.noEasy ? ' hidden' : ''}>
      <input id="${exercise.id}-easy" type="checkbox" class="easy-box" data-ex="${exercise.id}"${entry.tooEasy ? ' checked' : ''}> This was too easy
    </label>
  </div>`;
}

// The exercises of one workout with their goals, as list rows
function workoutRows(plan, targets, day, week) {
  const list = dayExercises(plan, day, week);
  const circuit = list.every((exercise) => exercise.kind === 'circuit');
  const rows = list.map((exercise, i) => {
    const target = targets[exercise.id];
    // Abs and legs get their own heading, apart from the main workout
    const heading = exercise.block && exercise.block !== (list[i - 1] || {}).block
      ? `<li class="plan-block">${esc(exercise.block)} · stays the same each week</li>`
      : '';
    let goal = exercise.kind === 'fixed' ? exercise.stepText : shortTarget(exercise, target);
    if (exercise.kind === 'band') goal = `1 to 3 reps, ${target.load}`;
    if (exercise.kind === 'superset') {
      const reps = target.reps;
      goal = supersetText(reps);
    }
    if (exercise.kind === 'circuit') goal = target.reps.join(', ');
    const sets = workoutSetCount(exercise, target, week);
    const rest = restWindow(exercise.rest);
    const word = circuit || rest.every || exercise.kind === 'emom' || exercise.roundLabel ? 'rounds' : 'sets';
    const restPart = rest.every ? `one round ${restText(rest)}` : `rest ${restText(rest)}`;
    let meta = circuit ? `${sets} rounds` : `${sets} ${word} · ${restPart}`;
    if (exercise.kind === 'climb') meta = `1 rep, then 2, 3... · new round ${restText(rest)}`;
    else if (sets === 1) meta = '1 set';
    if (exercise.kind === 'range' && target.load) meta += ` · ${target.load.toLowerCase()}`;
    if (exercise.note) meta += ` · ${exercise.note}`;
    return `${heading}<li class="plan-row">
      ${iconTile(exerciseIcon(exercise), 26)}
      <div class="plan-row-words">
        <div class="plan-row-name">${esc(exercise.name)}</div>
        <div class="plan-row-target">${esc(goal)}</div>
        <div class="plan-row-meta">${esc(meta)}${exercise.tempo ? ' · tempo 0-1-3' : ''}</div>
      </div>
    </li>`;
  }).join('');
  const note = circuit
    ? `<p class="plan-row-meta">Circuit: 1 set of each exercise in order, then 90 sec rest. Rest between exercises: ${esc(restText(restWindow(targets[list[0].id].rest)))}.</p>`
    : '';
  return { rows, note };
}

// The day's whole workout at a glance, before starting the guided workout
function weekPanel(plan, weeks) {
  const week = currentWeek();
  if (week > PLAN_WEEKS || testState.manual) return manualPanel(plan, weeks);
  const targets = weeks[week - 1].targets;
  const day = draft.activeDay;
  const done = draft.daysDone || {};
  const paused = player && player.paused && player.day === day && player.week === week;
  const { rows, note: circuitNote } = workoutRows(plan, targets, day, week);
  let action = `<button type="button" class="btn-primary player-button" data-workout="start" data-day="${day}">Start workout</button>`;
  if (paused) {
    action = `<div class="resume-row">
      <button type="button" class="btn-primary player-button" data-workout="resume">Resume workout</button>
      <button type="button" class="btn-outline player-button" data-workout="restart" data-day="${day}">Restart</button>
    </div>`;
  }
  else if (done[day]) action = `<p class="done-note">Day ${day} is done.</p>`;
  const someDone = CHALLENGE.days.some((n) => done[n]);
  return `<div class="grid gap-3">
    <div class="day-tabs${CHALLENGE.days.length === 3 ? ' day-tabs-3' : ''}" role="group" aria-label="Choose a workout">
      ${CHALLENGE.days.map((n) => `<button type="button" class="day-tab${n === day ? ' active' : ''}" aria-pressed="${n === day}" data-day-tab="${n}">Day ${n}${done[n] ? ' ✓' : ''}</button>`).join('')}
    </div>
    <section class="card grid gap-3">
      <h3 class="text-xl font-bold">Week ${week}, Day ${day}${week === 1 ? ' · adaptation week' : ''}</h3>
      ${circuitNote}
      <ol class="plan-list">${rows}</ol>
      ${action}
    </section>
    <div class="small-actions">
      <button type="button" class="link-button" data-action="manual">Change reps without the timer</button>
      ${someDone ? `<button type="button" class="link-button" data-action="finish">Finish week ${week} now</button>` : ''}
      ${week > 1 ? '<button type="button" class="link-button" data-action="undo">Undo last week</button>' : ''}
    </div>
  </div>`;
}

// The full form with every set on one page, for corrections or logging after training
function manualPanel(plan, weeks) {
  const week = currentWeek();
  if (week > PLAN_WEEKS) {
    return `<div class="card text-center">
      <h2 class="text-2xl font-bold">All ${PLAN_WEEKS} weeks are done</h2>
      <p class="text-gray-600 mt-2">Rest for 2 to 3 days, then take the same tests again to see how much you improved.</p>
      <button type="button" class="btn-primary player-button mt-4" data-action="start-retest">${testState.retesting ? 'Continue my retest' : 'Start my retest'}</button>
      ${testState.retesting ? '' : '<div class="small-actions mt-2"><button type="button" class="link-button" data-action="undo">Undo last week</button></div>'}
    </div>`;
  }
  const targets = weeks[week - 1].targets;
  const day = draft.activeDay;
  const lastDay = CHALLENGE.days.length;
  const list = dayExercises(plan, day, week);
  return `<div class="grid gap-4">
    <button type="button" class="btn-outline" data-action="overview">Back to the workout view</button>
    <p class="text-sm text-gray-600">${week > 1 ? '' : 'Week 1 is the adaptation week. '}Reps start filled in with the target. Change any set where you did something different.</p>
    <div class="day-tabs${CHALLENGE.days.length === 3 ? ' day-tabs-3' : ''}" role="group" aria-label="Choose a workout">
      ${CHALLENGE.days.map((n) => `<button type="button" class="day-tab${n === day ? ' active' : ''}" aria-pressed="${n === day}" data-day-tab="${n}">Day ${n}</button>`).join('')}
    </div>
    <section class="card grid gap-4">
      <h3 class="text-xl font-bold">Week ${week}, Day ${day}</h3>
      ${checkinButtons(day, 'energy', 'Energy today: 1 very low, 5 very high', 5)}
      ${checkinButtons(day, 'sleep', 'Sleep last night: 1 very badly, 5 very well', 5)}
      ${list.every((exercise) => exercise.kind === 'circuit') ? '<p class="exercise-info">Circuit: do 1 set of each exercise from first to last, then rest 90 seconds. Repeat for every round. Each round number below is one trip through the circuit.</p>' : ''}
      <div class="exercise-list">
        ${list.map((exercise) => exerciseCard(exercise, targets[exercise.id])).join('')}
      </div>
      ${checkinButtons(day, 'effort', 'How hard was this session? 1 very easy, 10 maximum', 10)}
    </section>
    <div class="action-row">
      ${day < lastDay ? `<button type="button" class="btn-primary" data-day-tab="${day + 1}">Next: Day ${day + 1}</button>` : ''}
      <button type="button" class="${day === lastDay ? 'btn-primary' : 'btn-outline'}" data-action="finish">Finish week ${week}</button>
      ${week > 1 ? '<button type="button" class="btn-outline" data-action="undo">Undo last week</button>' : ''}
    </div>
  </div>`;
}

// Weeks after lastShownWeek() keep their column, empty, so the table keeps its shape and fills in as the athlete trains
function planPanel(plan, weeks, baseline) {
  const last = lastShownWeek();
  const later = (item) => item.week > last;
  const empty = '<td class="cell cell-later" aria-label="Not open yet"></td>';
  const header = weeks.map((item) => later(item)
    ? `<th class="later-week" aria-label="Week ${item.week}, opens later">${icon('lock', 14)}W${item.week}</th>`
    : `<th class="${item.done ? 'done-week' : ''}">W${item.week}</th>`).join('');
  let lastDay = 0;
  const rows = plan.exercises.filter((exercise) => exercise.kind !== 'fixed').map((exercise) => {
    let dayRow = '';
    if (exercise.day !== lastDay) {
      lastDay = exercise.day;
      dayRow = `<tr class="day-row"><th colspan="${PLAN_WEEKS + 1}"><span class="day-label">Day ${exercise.day}</span></th></tr>`;
    }
    const cells = weeks.map((item, i) => {
      if (later(item)) return empty;
      if (!inWeek(exercise, item.week)) return '<td class="cell" aria-label="Not this week">–</td>';
      const adapted = shortTarget(exercise, item.targets[exercise.id]);
      const planned = shortTarget(exercise, baseline[i].targets[exercise.id]);
      const status = item.done ? item.results[exercise.id].status : '';
      const changed = !exercise.noPlan && adapted !== planned;
      return `<td class="cell ${status ? 'status-' + status : ''} ${changed ? 'changed' : ''}">
        <div>${esc(adapted)}</div>${changed ? `<div class="planned">Plan: ${esc(planned)}</div>` : ''}
      </td>`;
    }).join('');
    return `${dayRow}<tr><th class="exercise-name">${esc(exercise.name)}</th>${cells}</tr>`;
  }).join('');

  const totalRow = (label, key) => {
    const cells = weeks.map((item, i) => {
      if (later(item)) return empty;
      const value = item.totals[key];
      const planned = CHALLENGE.estimatedTotals ? value : baseline[i].totals[key];
      return `<td class="cell ${value !== planned ? 'changed' : ''}"><div>${value}</div>${value !== planned ? `<div class="planned">Plan: ${planned}</div>` : ''}</td>`;
    }).join('');
    return `<tr><th class="exercise-name">${label}</th>${cells}</tr>`;
  };

  return `<div class="grid gap-5">
    ${last < PLAN_WEEKS ? `<p class="tip">${icon('lock', 18)}<span>Updates as you complete the current week. Each new week appears one week ahead.</span></p>` : ''}
    <div class="legend text-sm">
      <span><i class="swatch status-hit"></i>Hit</span>
      <span><i class="swatch status-close"></i>Close miss</span>
      <span><i class="swatch status-big"></i>Big miss</span>
      <span><i class="swatch status-low"></i>Low energy or sleep</span>
      <span><i class="swatch changed"></i>Different from the original plan</span>
    </div>
    <div class="card card-flush">
      <h3 class="text-xl font-bold px-5 pt-5">Weekly reps</h3>
      <div class="table-wrap"><table class="plan-table"><thead><tr><th class="exercise-name">Total</th>${header}</tr></thead>
        <tbody>${CHALLENGE.totals.filter(([, key]) => weeks.some((item) => item.totals[key] !== undefined)).map(([label, key]) => totalRow(label, key)).join('')}</tbody></table></div>
    </div>
    <div class="card card-flush">
      <h3 class="text-xl font-bold px-5 pt-5">Targets by week</h3>
      <div class="table-wrap"><table class="plan-table"><thead><tr><th class="exercise-name">Exercise</th>${header}</tr></thead><tbody>${rows}</tbody></table></div>
    </div>
    <p class="text-sm text-gray-600">Swipe the tables sideways to see every week. Weeks not logged yet assume every target is hit. Abs and legs stay the same, so they are left out.</p>
  </div>`;
}

function weekChanges(plan, item) {
  return plan.exercises.filter((exercise) => exercise.kind !== 'fixed' && inWeek(exercise, item.week) && item.results[exercise.id].notable);
}

function whyPanel(plan, weeks) {
  const done = weeks.filter((item) => item.done).reverse();
  const groups = done.map((item) => {
    const changes = weekChanges(plan, item);
    if (!changes.length) return '';
    return `<section class="card">
      <h3 class="text-xl font-bold">After week ${item.week}</h3>
      <div class="grid gap-3 mt-3">
        ${changes.map((exercise) => {
          const result = item.results[exercise.id];
          const turn = nextTurn(exercise, item.week);
          const next = weeks[turn - 1];
          return `<div class="why status-border-${result.status}">
            <div class="font-semibold">${esc(exercise.name)}</div>
            <div class="text-sm text-gray-600">${esc(result.text)}</div>
            ${next ? `<div class="text-sm mt-1">${turn === item.week + 1 ? 'Next week' : `In week ${turn}`}: <strong>${esc(shortTarget(exercise, next.targets[exercise.id]))}</strong></div>` : ''}
          </div>`;
        }).join('')}
      </div>
    </section>`;
  }).join('');
  return groups
    ? `<div class="grid gap-5">${groups}</div>`
    : '<div class="card text-gray-600">Nothing has changed from your original plan yet. When you miss a target or mark an exercise as too easy, the change shows up here.</div>';
}

function render() {
  if (tester) {
    renderTester();
    return;
  }
  if (player && !player.paused) {
    if (player.week === currentWeek() && draft && draft.week === player.week) {
      renderPlayer();
      return;
    }
    player = null;
  }
  const plan = activePlan();
  const showForm = needsResults();
  document.documentElement.classList.add('has-plan');
  const weeks = runPlan(plan, testState.logs);
  const baseline = runPlan(plan, {});
  const week = currentWeek();
  if (!showForm && (!draft || draft.week !== week)) {
    draft = makeDraft(plan, weeks);
    // Saved together with the change that started this week, so just looking around never counts as training
    if (member && draft) saveTestState();
  }
  // Screens: the start menu, then each option. Before testing, only the menu and the test form open.
  let tab = testState.tab || 'home';
  if (showForm && !testState.editing && tab !== 'test') tab = 'home';
  if (testState.editing) tab = 'test';
  if (tab === 'results' && !testState.results) tab = 'plan';
  if (tab === 'compare' && !(testState.cycles || []).length) tab = 'home';
  // Before the payment there is only the test, then the level with a preview and the invoice request
  const preview = Boolean(planLock()) && !showForm;
  if (preview && tab !== 'order') tab = 'home';
  if (tab === 'order' && !(preview && (planLock().open || openOrder()))) tab = 'home';
  const titles = { week: 'Let\'s Workout', plan: 'Workout Calendar', progress: 'Your Progress', why: 'What changed and why', table: 'All weeks', results: 'My test results', test: testState.editing ? 'Your test results' : testState.retesting ? 'Retest' : 'Testing', compare: 'Your retest results', showcase: 'Exercise Showcase', order: 'Get my full plan' };
  const fromCalendar = ['why', 'table', 'results'].includes(tab);
  let panel;
  if (tab === 'home') panel = preview ? previewPanel(plan, weeks) : homePanel(plan, weeks);
  else if (tab === 'order') panel = orderPanel();
  else if (tab === 'test') panel = testState.editing ? resultsForm() : testingPanel();
  else if (tab === 'plan') panel = calendarPanel(plan, weeks, baseline);
  else if (tab === 'table') panel = planPanel(plan, weeks, baseline);
  else if (tab === 'results') panel = resultsPanel();
  else if (tab === 'progress') panel = progressPanel(plan);
  else if (tab === 'compare') panel = comparePanel();
  else if (tab === 'showcase') panel = showcasePanel();
  else if (tab === 'why') panel = whyPanel(plan, weeks);
  else {
    const status = week > PLAN_WEEKS || testState.manual ? null : todayStatus();
    panel = status && status.rest && !trainAnyway ? restNotice(status) : weekPanel(plan, weeks);
  }
  const athletes = [['custom', 'Enter test results', `Build a plan from ${TEST_FIELDS.length} test results`]]
    .concat(Object.keys(TEST_PLANS).map((key) => [key, TEST_PLANS[key].label, TEST_PLANS[key].description]));

  testApp.innerHTML = `<div class="grid gap-5">
    <details id="test-tools" class="card"${testState.toolsOpen ? ' open' : ''}${coachDevice() ? '' : ' hidden'}>
      <summary class="tools-summary">Test tools${showForm ? '' : ': ' + esc(plan.label)}</summary>
      <div class="grid gap-3 mt-3">
        <h2 class="font-semibold">Test athlete</h2>
        <div class="scenario-grid">
          ${athletes.map(([key, label, description]) => `<button type="button" class="scenario${key === testState.athlete ? ' active' : ''}" aria-pressed="${key === testState.athlete}" data-athlete="${key}">
            <span class="font-semibold block">${esc(label)}</span>
            <span class="text-sm text-gray-600 block mt-1">${esc(description)}</span>
          </button>`).join('')}
        </div>
        ${showForm ? '' : `<h2 class="font-semibold mt-2">Run all ${PLAN_WEEKS} weeks as</h2>
        <div class="scenario-grid">
          ${TEST_SCENARIOS.map((scenario) => `<button type="button" class="scenario" data-scenario="${scenario.id}">
            <span class="font-semibold block">${esc(scenario.label)}</span>
            <span class="text-sm text-gray-600 block mt-1">${esc(scenario.description)}</span>
          </button>`).join('')}
        </div>
        <button type="button" class="btn-outline mt-2" data-action="reset">Start over</button>`}
      </div>
    </details>
    ${lastMessage ? `<div class="message" role="status">${esc(lastMessage)}</div>` : ''}
    ${tab === 'home' ? '' : `<div class="screen-bar">
      <button type="button" class="back-button icon-button" data-tab="${fromCalendar ? 'plan' : 'home'}" ${testState.editing ? 'data-action="cancel-edit"' : ''} aria-label="Back to ${fromCalendar ? 'the calendar' : 'the menu'}">${icon('back', 22)}</button>
      <h2 class="screen-title">${esc(titles[tab])}</h2>
    </div>`}
    ${panel}
  </div>`;
  watchShowcase();
}

function finishWeek() {
  const plan = activePlan();
  const week = currentWeek();
  // daysDone tells the progress screen which days were really trained, not just prefilled with targets
  const log = { days: draft.days, daysDone: draft.daysDone || {}, ex: {} };
  Object.keys(draft.ex).forEach((id) => {
    log.ex[id] = { actual: draft.ex[id].actual.map((n) => Number(n) || 0), tooEasy: draft.ex[id].tooEasy };
  });
  testState.logs[week] = log;
  testState.manual = false;
  player = null;
  saveTestState();
  const item = runPlan(plan, testState.logs)[week - 1];
  const count = weekChanges(plan, item).length;
  lastMessage = count
    ? `Week ${week} logged. ${count} ${count === 1 ? 'exercise changes' : 'exercises change'} because of it. Open Workout Calendar to see what changed and why.`
    : `Week ${week} logged. Everything stays on plan.`;
  window.scrollTo({ top: 0 });
  render();
}

testApp.addEventListener('click', (event) => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.video) {
    openShowcaseVideo(target.dataset.video);
    return;
  }
  if (handleTestingClick(target)) return;
  if (handleWorkoutClick(target)) return;
  const plan = activePlan();
  if (target.dataset.action === 'enter-all') {
    // The one-page form, for entering results tested elsewhere
    testState.editing = true;
    render();
    window.scrollTo({ top: 0 });
    return;
  }

  if (target.dataset.action === 'manual' || target.dataset.action === 'overview') {
    testState.manual = target.dataset.action === 'manual';
    lastMessage = '';
    saveTestState();
    render();
    window.scrollTo({ top: 0 });
  } else if (target.dataset.result) {
    const field = document.getElementById('result-' + target.dataset.result);
    field.value = Math.max(0, (Number(field.value) || 0) + Number(target.dataset.change));
  } else if (target.dataset.action === 'create') {
    createPlanFromForm();
  } else if (target.dataset.action === 'edit-results') {
    testState.editing = true;
    lastMessage = '';
    render();
    window.scrollTo({ top: 0 });
  } else if (target.dataset.action === 'cancel-edit') {
    testState.editing = false;
    testState.tab = 'home';
    render();
  } else if (target.dataset.action === 'start-retest') {
    startRetest();
  } else if (target.dataset.action === 'train-anyway') {
    trainAnyway = true;
    render();
  } else if (target.dataset.calendarWeek) {
    calendarWeek = Number(target.dataset.calendarWeek);
    render();
  } else if (target.dataset.tab) {
    // Opened from the menu, the calendar starts at this week. Coming back from its own pages keeps the week.
    if (target.dataset.tab === 'home') calendarWeek = null;
    testState.tab = target.dataset.tab;
    // Let's Workout always opens on the next workout not done yet
    if (testState.tab === 'week' && draft) {
      draft.activeDay = nextWorkoutDay();
      testState.manual = false;
      trainAnyway = false;
    }
    lastMessage = '';
    saveTestState();
    render();
    window.scrollTo({ top: 0 });
  } else if (target.dataset.dayTab) {
    draft.activeDay = Number(target.dataset.dayTab);
    lastMessage = '';
    saveTestState();
    render();
    document.querySelector('.day-tabs').scrollIntoView({ block: 'start' });
  } else if (target.dataset.step) {
    const entry = draft.ex[target.dataset.ex];
    const set = Number(target.dataset.set);
    entry.actual[set] = Math.max(0, (Number(entry.actual[set]) || 0) + Number(target.dataset.step));
    document.getElementById(`${target.dataset.ex}-${set}`).value = entry.actual[set];
    saveTestState();
  } else if (target.dataset.checkin) {
    draft.days[target.dataset.day][target.dataset.checkin] = Number(target.dataset.value);
    target.parentElement.querySelectorAll('button').forEach((button) => {
      button.classList.toggle('active', button === target);
      button.setAttribute('aria-pressed', button === target);
    });
    saveTestState();
  } else if (target.dataset.athlete) {
    testState.athlete = target.dataset.athlete;
    testState.testing = null;
    testState.results = null;
    testState.editing = false;
    testState.logs = {};
    testState.retesting = false;
    testState.cycles = [];
    testState.tab = 'home';
    draft = null;
    player = null;
    lastMessage = '';
    saveTestState();
    render();
  } else if (target.dataset.scenario) {
    const scenario = TEST_SCENARIOS.find((item) => item.id === target.dataset.scenario);
    testState.logs = scenarioLogs(plan, scenario);
    testState.tab = 'plan';
    testState.toolsOpen = false;
    lastMessage = `${scenario.label}: all ${PLAN_WEEKS} weeks are filled in. ${scenario.description}`;
    saveTestState();
    render();
  } else if (target.dataset.action === 'finish') {
    finishWeek();
  } else if (target.dataset.action === 'undo') {
    delete testState.logs[currentWeek() - 1];
    testState.tab = 'week';
    lastMessage = 'Last week removed. You can log it again.';
    saveTestState();
    render();
  } else if (target.dataset.action === 'reset') {
    testState.logs = {};
    testState.retesting = false;
    testState.cycles = [];
    testState.tab = 'home';
    lastMessage = '';
    draft = null;
    player = null;
    saveTestState();
    render();
  }
});

testApp.addEventListener('change', (event) => {
  const field = event.target;
  // The test results form has no draft yet; its numbers are read when the plan is created
  if (!field.dataset.ex || !draft) return;
  if (field.classList.contains('set-input')) {
    draft.ex[field.dataset.ex].actual[Number(field.dataset.set)] = Number(field.value) || 0;
  } else if (field.classList.contains('easy-box')) {
    draft.ex[field.dataset.ex].tooEasy = field.checked;
  }
  saveTestState();
});

const themeToggle = document.getElementById('theme-toggle');

function showThemeLabel() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeToggle.innerHTML = icon(dark ? 'sun' : 'moon', 22);
  themeToggle.setAttribute('aria-label', dark ? 'Light mode' : 'Dark mode');
}

themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  showThemeLabel();
  try {
    localStorage.setItem('challengeTheme', theme);
  } catch (error) { /* See loadTestState */ }
});

showThemeLabel();

// The toggle event does not bubble, so it is caught on the way down
testApp.addEventListener('toggle', (event) => {
  if (event.target.id !== 'test-tools') return;
  testState.toolsOpen = event.target.open;
  saveTestState();
}, true);

player = testState.player || null;
render();
