// Testing week: the 11 tests spread over 3 days, guided one test at a time like the workouts.
// Loaded after challenge-workout.js (beeps, clock, video) and before challenge-test.js (testState, render...).

// Edit the tests, their order and their explanations here. `fields` are the TEST_FIELDS keys a test fills in.
// `steps` are the short version on the test screen, `how` is what the Full rules button opens.
const TESTING_DAYS = CHALLENGE.testingDays || [
  {
    day: 1,
    tests: [
      {
        type: 'max', name: 'Max pull-ups', icon: 'pull', line: 'As many as you can',
        steps: ['Go to your max without stopping', 'Rest on the bar and add more reps', 'Enter both numbers below'], fields: ['pullNo', 'pull'],
        how: [
          'Do as many pull-ups as you can without stopping, and remember that number.',
          'Then keep going: rest while still hanging on the bar, and add reps until you cannot do another one.',
          'Enter both numbers: your reps without stopping, and your total reps including the ones after the breaks.'
        ]
      },
      {
        type: 'beep', name: 'Dip beep test', icon: 'dip', line: '+1 rep every 45 seconds',
        steps: ['Round 1 is 1 rep, every round adds 1', 'A new round starts every 45 seconds', 'Can\'t finish in time? Tap End test'], fields: ['beepDip'], every: 45,
        how: [
          'A new round starts every 45 seconds. Round 1 is 1 dip, round 2 is 2 dips, and every round adds 1 rep.',
          'Do the round\'s reps, then rest for what is left of the 45 seconds.',
          'When you cannot finish a round in time, tap End test. Your score is the last round you completed.'
        ]
      },
      {
        type: 'single', name: 'Max bodyweight rows', icon: 'row', line: 'As many as you can',
        steps: ['Go to your max without stopping', 'Enter your reps below'], fields: ['rows'],
        how: ['Do as many bodyweight rows as you can without stopping.', 'Enter the number of reps you did in a row.']
      }
    ]
  },
  {
    day: 2,
    tests: [
      {
        type: 'max', name: 'Max push-ups', icon: 'push', line: 'As many as you can',
        steps: ['Go to your max without stopping', 'Rest up to 3 sec at the top, add more reps', 'Enter both numbers below'], fields: ['pushNo', 'push'],
        how: [
          'Do as many push-ups as you can without stopping, and remember that number.',
          'Then keep going: you may rest in the top position, for no more than 3 seconds at a time, until you cannot do another one.',
          'Enter both numbers: your reps without stopping, and your total reps including the ones after the breaks.'
        ]
      },
      {
        type: 'beep', name: 'Pull-up beep test', icon: 'pull', line: '+1 rep every 60 seconds',
        steps: ['Round 1 is 1 rep, every round adds 1', 'A new round starts every 60 seconds', 'Can\'t finish in time? Tap End test'], fields: ['beepPull'], every: 60,
        how: [
          'A new round starts every 60 seconds. Round 1 is 1 pull-up, round 2 is 2 pull-ups, and every round adds 1 rep.',
          'Do the round\'s reps, then rest for what is left of the 60 seconds.',
          'When you cannot finish a round in time, tap End test. Your score is the last round you completed.'
        ]
      }
    ]
  },
  {
    day: 3,
    tests: [
      {
        type: 'max', name: 'Max dips', icon: 'dip', line: 'As many as you can',
        steps: ['Go to your max without stopping', 'Rest up to 3 sec at the top, add more reps', 'Enter both numbers below'], fields: ['dipNo', 'dip'],
        how: [
          'Do as many dips as you can without stopping, and remember that number.',
          'Then keep going: you may rest in the top position, for no more than 3 seconds at a time, until you cannot do another one.',
          'Enter both numbers: your reps without stopping, and your total reps including the ones after the breaks.'
        ]
      },
      {
        type: 'single', name: 'Max neutral grip pull-ups', icon: 'pull', line: 'As many as you can',
        steps: ['Go to your max without stopping', 'Enter your reps below'], fields: ['neutral'],
        how: ['Do as many neutral grip pull-ups as you can without stopping.', 'Enter the number of reps you did in a row.']
      },
      {
        type: 'beep', name: 'Push-up beep test', icon: 'push', line: '+1 rep every 30 seconds',
        steps: ['Round 1 is 1 rep, every round adds 1', 'A new round starts every 30 seconds', 'Can\'t finish in time? Tap End test'], fields: ['beepPush'], every: 30,
        how: [
          'A new round starts every 30 seconds. Round 1 is 1 push-up, round 2 is 2 push-ups, and every round adds 1 rep.',
          'Do the round\'s reps, then rest for what is left of the 30 seconds.',
          'When you cannot finish a round in time, tap End test. Your score is the last round you completed.'
        ]
      }
    ]
  }
];

// Labels on the two numbers of a "without + with stopping" test
const MAX_LABELS = ['Without stopping', 'Total with breaks'];

let tester = null;
let testerTick = null;

function testingState() {
  if (!testState.testing) testState.testing = { results: {}, activeDay: 1 };
  return testState.testing;
}

function fieldInfo(key) {
  return TEST_FIELDS.find((field) => field.key === key);
}

// The B-Low minimum: below it, the plan is built from the minimum instead of the result
function minimumOf(key) {
  const { anchors } = fieldInfo(key);
  return anchors ? anchors[0] : 0;
}

// A test with `from` only shows when an earlier result is high enough, like muscle-ups for strong pull-ups
function testsOf(day) {
  return TESTING_DAYS[day - 1].tests.filter((test) => !test.from || (testingState().results[test.from.key] || 0) >= test.from.reps);
}

function testDone(test) {
  return test.fields.every((key) => testingState().results[key] !== undefined);
}

function testingDayDone(day) {
  return testsOf(day).every(testDone);
}

function testingComplete() {
  return TESTING_DAYS.every((item) => testingDayDone(item.day));
}

// In a retest, the number to beat replaces the minimum
function previousResult(test) {
  if (!testState.retesting || test.fields.some((key) => testState.results[key] === undefined)) return '';
  return `Last time: ${test.fields.map((key) => (test.type === 'beep' ? 'round ' : '') + testState.results[key]).join(' / ')}`;
}

// The number to know during the test, short enough for a small label
function goalText(test) {
  if (!test.fields.some(minimumOf)) return previousResult(test) || 'Strict reps only';
  return previousResult(test) || `Minimum ${test.type === 'beep' ? 'round ' : ''}${test.fields.map(minimumOf).join(' / ')}`;
}

function minimumNote(test) {
  if (!test.fields.some(minimumOf)) return 'There is no minimum. Your result decides which level you train at.';
  const parts = test.fields.map((key) => (test.type === 'beep' ? `round ${minimumOf(key)}` : `${minimumOf(key)} reps${test.fields.length > 1 ? ` ${fieldInfo(key).label.includes('without') ? 'without stopping' : 'with stopping'}` : ''}`));
  return `Minimum for this plan: ${parts.join(' and ')}. If you can't reach it yet, use a resistance band that makes it possible.`;
}

/* ---------- Retest after the last week ---------- */

const RETEST_REST_DAYS = 2;

function cycleNumber() {
  return (testState.cycles || []).length + 1;
}

function planFinished() {
  return Boolean(testState.results) && currentWeek() > PLAN_WEEKS;
}

// When the rest days after the last workout are over, or an empty text when they already are
function retestRestText() {
  const dates = workoutDays().map((day) => day.date).filter(Boolean).sort();
  if (!dates.length) return '';
  const [year, month, day] = dates[dates.length - 1].split('-').map(Number);
  const ready = new Date(year, month - 1, day + RETEST_REST_DAYS + 1);
  const today = appNow();
  today.setHours(0, 0, 0, 0);
  const left = Math.round((ready - today) / 86400000);
  if (left <= 0) return '';
  return `Rest first, so your results show what you can really do. Best day to start: ${left === 1 ? 'tomorrow' : WEEKDAY_NAMES[ready.getDay()]}.`;
}

function startRetest() {
  if (!testState.retesting) {
    testState.retesting = true;
    testState.testing = { results: {}, activeDay: 1 };
  }
  testState.tab = 'test';
  testState.manual = false;
  lastMessage = '';
  saveTestState();
  render();
  window.scrollTo({ top: 0 });
}

// Starts a plan from new results. After a retest, the finished weeks are kept as a cycle to compare with.
function startPlan(results, message) {
  const retested = testState.retesting && planFinished();
  if (retested) {
    const entries = doneEntries(activePlan());
    testState.cycles = (testState.cycles || []).concat({
      results: testState.results,
      plan: activePlan(),
      logs: testState.logs,
      workouts: workoutDays().length,
      reps: entries.reduce((sum, entry) => sum + repsTotal(entry.actual), 0),
      finishedOn: todayText()
    });
  }
  testState.results = results;
  testState.retesting = false;
  keepMemberPlan();
  testState.editing = false;
  testState.planChanged = false;
  testState.logs = {};
  testState.tab = retested ? 'compare' : 'home';
  draft = null;
  player = null;
  lastMessage = retested || planLock() ? '' : message;
  saveTestState();
  window.scrollTo({ top: 0 });
  render();
}

// Before and after: the results the last plan was built from, against the retest
function comparePanel() {
  const cycles = testState.cycles || [];
  const last = cycles[cycles.length - 1];
  const rows = TEST_FIELDS.filter((field) => !field.optional || last.results[field.key] || testState.results[field.key]).map((field) => ({
    label: field.label.replace(/^Max /, '').replace(/ score$/, '').replace(/^./, (c) => c.toUpperCase()),
    before: last.results[field.key] || 0,
    after: testState.results[field.key] || 0
  }));
  const better = rows.filter((row) => row.after > row.before).length;
  const title = better ? `You improved in ${better} of ${rows.length} tests` : 'Your retest is done';
  const text = better
    ? `${last.workouts} workouts and ${last.reps.toLocaleString('en')} reps got you here. Great work!`
    : 'Test results go up and down with sleep, stress and recovery. Your next plan starts from where you are today.';
  const list = rows.map(({ label, before, after }) => {
    const change = after - before;
    const tag = change > 0 ? `<span class="compare-up">+${change}</span>` : change < 0 ? `<span class="compare-down">&minus;${-change}</span>` : '<span class="compare-same">same</span>';
    return `<li class="record-row"><span>${esc(label)}</span><span class="compare-numbers">${before} → <strong>${after}</strong> ${tag}</span></li>`;
  }).join('');
  const started = Object.keys(testState.logs).length || (draft && Object.keys(draft.daysDone || {}).length);
  return `<div class="grid gap-4">
    <section class="card text-center">
      <span class="icon-tile icon-tile-big mx-auto mb-3">${icon(better ? 'trophy' : 'check', 40)}</span>
      <h3 class="text-2xl font-bold">${esc(title)}</h3>
      <p class="mt-1 text-gray-600">${esc(text)}</p>
    </section>
    <section class="card">
      <h3 class="font-bold">Before and after</h3>
      <ul class="record-list mt-2">${list}</ul>
    </section>
    ${started ? '' : `<section class="card text-center grid gap-3">
      <p class="text-gray-600">Your next ${PLAN_WEEKS} weeks are built from these new results. Week 1 is lighter again, so your body can recover before you push on.</p>
      <button type="button" class="btn-primary player-button" data-tab="home">Go to my new plan</button>
    </section>`}
  </div>`;
}

/* ---------- Testing overview: day tabs, test list, Start testing ---------- */

function testingPanel() {
  const state = testingState();
  const day = state.activeDay || 1;
  const single = TESTING_DAYS.length === 1;
  const results = state.results;
  const rows = testsOf(day).map((test) => {
    const done = testDone(test);
    const line = done ? test.fields.map((key) => results[key]).join(' / ') : previousResult(test) || test.line;
    return `<li class="test-row">
      ${iconTile(test.icon, 32)}
      <div class="test-row-text">
        <div class="test-row-name">${esc(test.name)}</div>
        <div class="test-row-line">${done ? `<span class="test-done">${esc(line)}</span>` : esc(line)}</div>
      </div>
      ${done ? `<span class="test-row-check" role="img" aria-label="Done">${icon('check', 22)}</span>` : ''}
    </li>`;
  }).join('');
  const dayDone = testingDayDone(day);
  const action = dayDone
    ? `<button type="button" class="btn-outline player-button" data-testing="start" data-day="${day}">${single ? 'Do the test again' : `Test Day ${day} again`}</button>`
    : `<button type="button" class="btn-primary player-button" data-testing="start" data-day="${day}">${single ? (Object.keys(results).length ? 'Continue the test' : 'Start the test') : `Start Day ${day}`}</button>`;
  return `<div class="grid gap-3">
    ${testState.retesting && retestRestText() ? `<div class="message">${esc(retestRestText())}</div>` : ''}
    ${single ? '' : `<div class="day-tabs day-tabs-3" role="group" aria-label="Choose a testing day">
      ${TESTING_DAYS.map((item) => `<button type="button" class="day-tab${item.day === day ? ' active' : ''}" aria-pressed="${item.day === day}" data-testing="day" data-day="${item.day}">Day ${item.day}${testingDayDone(item.day) ? ' ✓' : ''}</button>`).join('')}
    </div>`}
    <section class="card test-card">
      <ol class="test-list">${rows}</ol>
    </section>
    <p class="tip">${icon('calendar', 20)}<span>${testState.retesting ? `Do the tests the same way as last time${single ? '' : ', each day on a separate day'}.` : single ? 'Rest 3 to 5 minutes between the tests.' : 'Do each testing day on a separate day.'}</span></p>
    ${action}
    ${testingComplete() ? `<button type="button" class="btn-primary player-button" data-testing="finish-all">${testState.retesting ? 'See how much I improved' : planLock() ? 'See my level' : 'Create my plan'}</button>` : ''}
    <div class="small-actions">
      <button type="button" class="link-button" data-action="enter-all">Enter all results at once</button>
    </div>
  </div>`;
}

/* ---------- Guided testing ---------- */

function currentTest() {
  return testsOf(tester.day)[tester.index];
}

function testerTop() {
  const count = testsOf(tester.day).length;
  const parts = Array.from({ length: count }, (_, i) => `<i${i <= tester.index ? ' class="on"' : ''}></i>`).join('');
  return `<div class="player-top">
    <span class="test-progress" aria-hidden="true">${parts}</span>
    <span class="player-where test-where" aria-label="Test ${tester.index + 1} of ${count}">${tester.index + 1} of ${count}</span>
    <button type="button" class="player-exit icon-button" data-testing="exit" aria-label="Exit">${icon('close', 20)}</button>
  </div>`;
}

// Everything the short steps leave out, on top of the test screen
function rulesCard(test) {
  return `<div class="player-confirm" role="dialog" aria-modal="true" aria-label="Full rules">
    <div class="card grid gap-3">
      <h3 class="text-xl font-bold">${esc(test.name)}</h3>
      <ul class="test-how">${test.how.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>
      <p class="test-minimum">${esc(minimumNote(test))}</p>
      <button type="button" class="btn-primary" data-testing="rules">Got it</button>
    </div>
  </div>`;
}

function testStepper(key, label) {
  return `<div class="adjust-slot">
    ${label ? `<div class="adjust-label">${esc(label)}</div>` : ''}
    <div class="stepper">
      <button type="button" class="step" data-testing="adjust" data-key="${key}" data-change="-1" aria-label="One less">&minus;</button>
      <output class="set-input adjust-value" id="test-value-${key}">${tester.values[key] || 0}</output>
      <button type="button" class="step" data-testing="adjust" data-key="${key}" data-change="1" aria-label="One more">+</button>
    </div>
  </div>`;
}

// Below the minimum, the first Save shows why and asks again
function lowWarning(test) {
  const low = test.fields.filter((key) => (tester.values[key] || 0) < minimumOf(key));
  if (!low.length || !tester.warned) return '';
  return `<div class="test-warning" role="alert">
    Below the minimum of ${low.map((key) => minimumOf(key)).join(' and ')}. Your plan will use the minimum, so train with a resistance band until you reach it.
  </div>`;
}

function entryBlock(test, title) {
  const labels = test.type === 'max' ? MAX_LABELS : [''];
  return `<div class="player-adjust">
    ${title ? `<div class="adjust-title">${esc(title)}</div>` : ''}
    <div class="adjust-row">${test.fields.map((key, i) => testStepper(key, labels[i])).join('')}</div>
  </div>
  ${lowWarning(test)}
  <button type="button" class="btn-primary player-button" data-testing="save">${tester.warned ? 'Save anyway' : 'Save result'}</button>`;
}

function testerScreen() {
  const test = currentTest();
  const info = `<ol class="test-steps">${test.steps.map((line, i) => `<li><span class="test-step-number">${i + 1}</span>${esc(line)}</li>`).join('')}</ol>
    <div class="test-chips">
      <span class="test-chip">${icon('target', 18)}${esc(goalText(test))}</span>
      <button type="button" class="test-chip" data-testing="rules">${icon('info', 18)}Full rules</button>
    </div>`;
  const name = `<div class="player-name">${esc(test.name)}</div>`;

  if (tester.phase === 'rest') {
    const next = testsOf(tester.day)[tester.index + 1];
    const last = !next;
    return `${testerTop()}
      <div class="player-rest">
        <span class="icon-tile icon-tile-big">${icon(last ? 'trophy' : 'check', 44)}</span>
        <div class="rest-label">Result saved</div>
        <div class="rest-status">${last ? `${TESTING_DAYS.length > 1 ? `Testing Day ${tester.day}` : 'The test'} is done. Great work!` : 'Rest at least 3 to 5 minutes before the next test.'}</div>
      </div>
      ${last ? '' : `<div class="player-next">Next test: ${esc(next.name)}</div>`}
      <button type="button" class="btn-primary player-button" data-testing="${last ? 'exit' : 'next'}">${last ? (testingComplete() ? 'See my results' : 'Back to testing') : 'Start next test'}</button>`;
  }
  if (test.type !== 'beep') {
    return `${testerTop()}${name}
      <div class="player-media">${playerMedia(test)}</div>
      ${tester.warned ? '' : info}
      ${entryBlock(test, test.type === 'max' ? '' : 'Reps without stopping')}
      ${tester.rules ? rulesCard(test) : ''}`;
  }
  if (tester.phase === 'intro') {
    return `${testerTop()}${name}
      <div class="player-media">${playerMedia(test)}</div>
      ${info}
      <button type="button" class="btn-primary player-button" data-testing="beep-start">Start test</button>
      ${tester.rules ? rulesCard(test) : ''}`;
  }
  if (tester.phase === 'running') {
    return `${testerTop()}${name}
      <div class="player-media player-media-small">${playerMedia(test)}</div>
      <div class="player-main">
        <div class="player-count" id="beep-round">Round 1</div>
        <div class="player-target" id="beep-reps">1 rep</div>
      </div>
      <div class="interval-clock-block">
        <div class="rest-label" id="beep-label">Get into position. Starts in</div>
        <div class="rest-clock" id="beep-clock">${GET_READY}</div>
        <div class="interval-bar" aria-hidden="true"><span id="beep-fill"></span></div>
      </div>
      <button type="button" class="btn-outline player-button" data-testing="beep-end">End test</button>`;
  }
  return `${testerTop()}${name}
    <div class="player-rest">
      <div class="rest-label">Test finished</div>
      <div class="rest-clock">Round ${tester.values[test.fields[0]] || 0}</div>
      <div class="rest-status">Your last completed round. Change it if it's not right.</div>
    </div>
    ${entryBlock(test, 'Last round completed')}`;
}

function renderTester() {
  document.documentElement.classList.add('workout-open');
  testApp.innerHTML = `<div class="player">${testerScreen()}</div>`;
  updateTester();
  if (!testerTick) testerTick = setInterval(updateTester, 250);
}

function closeTester() {
  tester = null;
  document.documentElement.classList.remove('workout-open');
  clearInterval(testerTick);
  testerTick = null;
  letScreenSleep();
}

// The beep test clock: 3 second get ready, then a round every `every` seconds, each with 1 rep more
function updateTester() {
  if (!tester || tester.phase !== 'running') return;
  const test = currentTest();
  const now = Date.now();
  const label = document.getElementById('beep-label');
  const big = document.getElementById('beep-clock');
  const fill = document.getElementById('beep-fill');
  if (!big) return;
  if (now < tester.startedAt) {
    const wait = Math.ceil((tester.startedAt - now) / 1000);
    if (tester.lastTick !== `ready-${wait}`) { tester.lastTick = `ready-${wait}`; countdownBeep(); }
    big.textContent = String(wait);
    fill.style.width = '0%';
    return;
  }
  const elapsed = (now - tester.startedAt) / 1000;
  const round = Math.floor(elapsed / test.every) + 1;
  const left = test.every - (elapsed % test.every);
  if (tester.round !== round) {
    tester.round = round;
    roundStartBeep();
    document.getElementById('beep-round').textContent = `Round ${round}`;
    document.getElementById('beep-reps').textContent = `${round} ${round === 1 ? 'rep' : 'reps'}`;
    label.textContent = 'Next round in';
  }
  const tick = Math.ceil(left);
  if (tick <= 3 && tester.lastTick !== `${round}-${tick}`) { tester.lastTick = `${round}-${tick}`; countdownBeep(); }
  big.textContent = clock(left);
  fill.style.width = `${(1 - left / test.every) * 100}%`;
}

function startTesting(day) {
  unlockAudio();
  keepScreenOn();
  const tests = testsOf(day);
  const first = tests.findIndex((test) => !testDone(test));
  tester = { day, index: first === -1 ? 0 : first, phase: 'intro', values: {} };
  prepareTest();
  renderTester();
}

function prepareTest() {
  const results = testingState().results;
  tester.phase = 'intro';
  tester.warned = false;
  tester.rules = false;
  tester.round = 0;
  tester.values = {};
  currentTest().fields.forEach((key) => { tester.values[key] = results[key] || 0; });
}

function finishTesting() {
  startPlan(Object.assign({}, testingState().results), `Testing complete. Your ${PLAN_WEEKS}-week plan is ready: start with week 1, Day 1.`);
}

// Handles every testing button. Returns true when it used the click.
function handleTestingClick(button) {
  const action = button.dataset.testing;
  if (!action) return false;
  unlockAudio();
  const state = testingState();
  if (action === 'day') {
    state.activeDay = Number(button.dataset.day);
    saveTestState();
    render();
  } else if (action === 'start') {
    startTesting(Number(button.dataset.day));
  } else if (action === 'finish-all') {
    finishTesting();
  } else if (!tester) {
    return true;
  } else if (action === 'exit') {
    // Back to the overview, on the next day still to test
    const nextDay = TESTING_DAYS.find((item) => !testingDayDone(item.day));
    if (nextDay) state.activeDay = nextDay.day;
    closeTester();
    saveTestState();
    render();
  } else if (action === 'adjust') {
    const key = button.dataset.key;
    tester.values[key] = Math.max(0, (tester.values[key] || 0) + Number(button.dataset.change));
    tester.warned = false;
    renderTester();
  } else if (action === 'rules') {
    tester.rules = !tester.rules;
    renderTester();
  } else if (action === 'beep-start') {
    tester.phase = 'running';
    tester.startedAt = Date.now() + GET_READY * 1000;
    renderTester();
  } else if (action === 'beep-end') {
    // The round in progress was not finished, so the score is the one before it
    tester.values[currentTest().fields[0]] = Math.max(0, (tester.round || 1) - 1);
    tester.phase = 'result';
    beep();
    renderTester();
  } else if (action === 'save') {
    const test = currentTest();
    if (test.type === 'max') {
      // The total with breaks can't be lower than the reps without stopping
      const [first, total] = test.fields;
      tester.values[total] = Math.max(tester.values[total] || 0, tester.values[first] || 0);
    }
    const low = test.fields.some((key) => (tester.values[key] || 0) < minimumOf(key));
    if (low && !tester.warned) {
      tester.warned = true;
      renderTester();
      return true;
    }
    test.fields.forEach((key) => { state.results[key] = tester.values[key] || 0; });
    tester.phase = 'rest';
    saveTestState();
    renderTester();
  } else if (action === 'next') {
    tester.index += 1;
    prepareTest();
    renderTester();
  }
  return true;
}
