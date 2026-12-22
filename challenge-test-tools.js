// Bruno's testing panel on challenge-test.html: jump through time, log weeks quickly, redo days and testing,
// and save points to compare how different numbers change the plan. Never loaded on the member page.
// Loaded last, after challenge-test.js, whose globals (testState, draft, player, tester, render...) it uses.
(function () {
  if (member) return;

  const SHIFT_KEY = 'challengeTestShift';
  const POINTS_KEY = CHALLENGE.pointsKey;
  const MAX_POINTS = 10;
  // How the quick log fills in a week: which result every exercise gets, and how the athlete felt
  const MODES = {
    hit: { label: 'Hit every target', pick: 'hit' },
    close: { label: 'Close misses', pick: 'close' },
    big: { label: 'Big misses', pick: 'big' },
    low: { label: 'Misses, low energy and sleep', pick: 'big', day: { energy: 2, sleep: 2, effort: 9 } },
    easy: { label: 'Too easy', pick: 'easy' },
    first: { label: 'Beats first sets by 2', pick: 'first' }
  };

  let open = false;
  let mode = 'hit';
  let compared = null;
  let notice = '';

  const VIEW_KEY = 'challengeAthleteView';
  try {
    testDayShift = Number(localStorage.getItem(SHIFT_KEY)) || 0;
    memberView = localStorage.getItem(VIEW_KEY) === 'yes';
  } catch (error) { /* Starts on the real date, in the testing version */ }

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const readPoints = () => { try { return JSON.parse(localStorage.getItem(POINTS_KEY)) || []; } catch (error) { return []; } };
  const writePoints = (points) => { try { localStorage.setItem(POINTS_KEY, JSON.stringify(points)); } catch (error) { notice = 'The browser storage is full. Delete a saved point.'; } };

  /* ---------- Where the athlete is ---------- */

  function whereText() {
    if (needsResults()) return testState.testing && Object.keys(testState.testing.results || {}).length ? 'Testing in progress' : 'Before testing';
    const week = currentWeek();
    const cycle = cycleNumber() > 1 ? `Cycle ${cycleNumber()}, ` : '';
    if (week > PLAN_WEEKS) return `${cycle}all ${PLAN_WEEKS} weeks done${testState.retesting ? ', retest started' : ''}`;
    const done = draft ? Object.keys(draft.daysDone || {}).filter((day) => draft.daysDone[day]).length : 0;
    return `${cycle}week ${week}, ${done} of ${CHALLENGE.days.length} workouts done`;
  }

  function dateText() {
    const date = appNow();
    const text = `${WEEKDAY_NAMES[date.getDay()]} ${date.getDate()}.${date.getMonth() + 1}.`;
    return testDayShift ? `${text} (${testDayShift > 0 ? '+' : ''}${testDayShift} ${Math.abs(testDayShift) === 1 ? 'day' : 'days'})` : `${text} (real date)`;
  }

  /* ---------- Saved points and comparing ---------- */

  function snapshot() {
    saveTestState();
    return clone(testState);
  }

  function savePoint(name) {
    const points = readPoints();
    points.unshift({ name, at: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), state: snapshot() });
    writePoints(points.slice(0, MAX_POINTS));
  }

  function loadState(state) {
    testState = clone(state);
    draft = testState.draft || null;
    player = null;
    if (tester) closeTester();
    if (typeof closePlayer === 'function') closePlayer();
    trainAnyway = false;
    calendarWeek = null;
    lastMessage = '';
  }

  // Targets of every week, for a state that may not be the one on screen
  function weeksOf(state) {
    const keep = testState;
    testState = state;
    try {
      if (state.athlete === 'custom' && !state.results) return null;
      const plan = activePlan();
      return { plan, weeks: runPlan(plan, state.logs || {}) };
    } finally {
      testState = keep;
    }
  }

  function compare(point) {
    const before = weeksOf(point.state);
    const now = weeksOf(testState);
    if (!before || !now) return { name: point.name, text: 'One of the two has no plan yet, so there is nothing to compare.' };
    if (before.plan.label !== now.plan.label || JSON.stringify(point.state.results) !== JSON.stringify(testState.results)) {
      return { name: point.name, text: 'The test results are different, so the whole plan is different. Compare points with the same results.' };
    }
    const lines = [];
    now.weeks.forEach((item, i) => {
      const changes = now.plan.exercises.filter((exercise) => exercise.kind !== 'fixed' && inWeek(exercise, item.week)).map((exercise) => {
        const a = shortTarget(exercise, before.weeks[i].targets[exercise.id]);
        const b = shortTarget(exercise, item.targets[exercise.id]);
        return a === b ? '' : `<li><strong>${esc(exercise.name)}</strong><br>${esc(a)} → ${esc(b)}</li>`;
      }).filter(Boolean);
      if (changes.length) lines.push(`<h4>Week ${item.week}</h4><ul>${changes.join('')}</ul>`);
    });
    return { name: point.name, text: lines.length ? '' : 'Every target is the same.', html: lines.join('') };
  }

  /* ---------- Logging quickly ---------- */

  // Fills in the workouts of this week that aren't done yet, then finishes the week
  function logWeek() {
    if (needsResults() || currentWeek() > PLAN_WEEKS) return false;
    if (!draft) render();
    const plan = activePlan();
    const week = currentWeek();
    const targets = runPlan(plan, testState.logs)[week - 1].targets;
    const how = MODES[mode];
    CHALLENGE.days.forEach((day) => {
      if (draft.daysDone[day]) return;
      draft.days[day] = Object.assign({}, how.day || defaultDay(), { date: todayText(), minutes: 45 });
      draft.daysDone[day] = true;
      dayExercises(plan, day, week).filter((exercise) => exercise.kind !== 'fixed').forEach((exercise) => {
        draft.ex[exercise.id] = { actual: fillActual(exercise, targets[exercise.id], week, how.pick), tooEasy: how.pick === 'easy' };
      });
    });
    finishWeek();
    return true;
  }

  function redoDay(day) {
    const plan = activePlan();
    const week = currentWeek();
    const targets = runPlan(plan, testState.logs)[week - 1].targets;
    delete draft.daysDone[day];
    draft.days[day] = defaultDay();
    dayExercises(plan, day, week).filter((exercise) => exercise.kind !== 'fixed').forEach((exercise) => {
      draft.ex[exercise.id] = { actual: fillActual(exercise, targets[exercise.id], week, 'hit'), tooEasy: false };
    });
    draft.activeDay = day;
    player = null;
    testState.manual = false;
    lastMessage = "";
    testState.tab = 'week';
    trainAnyway = true;
  }

  // Moves every running clock 30 seconds on: rests, holds, round timers and beep tests
  function skipAhead() {
    const step = 30000;
    if (player) {
      ['startedAt', 'phaseAt', 'roundAt', 'holdAt'].forEach((key) => { if (player[key]) player[key] -= step; });
      if (player.interval) player.interval.startedAt -= step;
      if (player.climb) player.climb.startedAt -= step;
      updatePlayerClock();
    }
    if (tester && tester.startedAt) {
      tester.startedAt -= step;
      updateTester();
    }
  }

  /* ---------- The panel ---------- */

  const root = document.createElement('div');
  root.className = 'tools-root';
  document.body.append(root);

  const button = (action, text, extra = '') => `<button type="button" class="btn-outline tools-button" data-tool="${action}" ${extra}>${text}</button>`;

  function panel() {
    const planned = !needsResults();
    const week = currentWeek();
    const training = planned && week <= PLAN_WEEKS && draft;
    const points = readPoints();
    const days = training ? CHALLENGE.days.map((day) => (draft.daysDone[day]
      ? button('redo-day', `Redo Day ${day}`, `data-day="${day}"`)
      : `<span class="tools-day">Day ${day} open</span>`)).join('') : '';
    const athletes = [['custom', 'Real testing']].concat(Object.keys(TEST_PLANS).map((key) => [key, TEST_PLANS[key].label]));
    return `<div class="tools-sheet" role="dialog" aria-label="Testing panel">
      <div class="tools-head">
        <div><strong>Testing panel</strong><div class="tools-small">${esc(whereText())}</div></div>
        <button type="button" class="player-exit icon-button" data-tool="close" aria-label="Close">${icon('close', 20)}</button>
      </div>
      <section>
        <h3>${icon('plan', 18)}Challenge</h3>
        <div class="tools-modes" role="group" aria-label="Challenge">${CHALLENGE_LIST.map((item) => `<button type="button" class="tools-mode${item.id === CHALLENGE.id ? ' active' : ''}" aria-pressed="${item.id === CHALLENGE.id}" data-tool="challenge" data-challenge="${item.id}">${esc(item.name)}</button>`).join('')}</div>
        <p class="tools-small">Each one keeps its own results, workouts and saved points.</p>
      </section>
      <section class="tools-view">
        <div class="tools-modes" role="group" aria-label="Version">
          <button type="button" class="tools-mode${memberView ? '' : ' active'}" aria-pressed="${!memberView}" data-tool="view" data-member="">Testing version</button>
          <button type="button" class="tools-mode${memberView ? ' active' : ''}" aria-pressed="${memberView}" data-tool="view" data-member="yes">Preview as an athlete</button>
        </div>
        <p class="tools-small">${memberView ? 'You see the app the way athletes will: for now, the plan shows one week ahead only. The controls below still work.' : 'All 9 weeks are visible. Switch to the athlete preview to see what athletes get.'}</p>
      </section>
      ${notice ? `<div class="message">${esc(notice)}</div>` : ''}

      <section>
        <h3>${icon('calendar', 18)}Pretend date</h3>
        <p class="tools-small">Today in the app: <strong>${esc(dateText())}</strong>. Rest days, "done today" and the retest wait follow this date.</p>
        <div class="tools-row">${button('day', '− 1 day', 'data-change="-1"')}${button('day', '+ 1 day', 'data-change="1"')}${button('day-real', 'Real date')}</div>
      </section>

      <section>
        <h3>${icon('pull', 18)}Log workouts quickly</h3>
        <p class="tools-small">Fills in every open workout the same way:</p>
        <div class="tools-modes">${Object.keys(MODES).map((key) => `<button type="button" class="tools-mode${key === mode ? ' active' : ''}" aria-pressed="${key === mode}" data-tool="mode" data-mode="${key}">${MODES[key].label}</button>`).join('')}</div>
        <div class="tools-row">${button('log-week', 'Log this week', training ? '' : 'disabled')}${button('log-all', 'Log all weeks to the end', training ? '' : 'disabled')}</div>
        ${training ? `<p class="tools-small">Redo a finished workout of this week with other numbers:</p><div class="tools-row">${days}</div>` : ''}
        <div class="tools-row">${button('undo-week', 'Undo last week', planned && Object.keys(testState.logs).length ? '' : 'disabled')}</div>
      </section>

      <section>
        <h3>${icon('target', 18)}Testing and retest</h3>
        <div class="tools-row">
          ${button('redo-testing', 'Redo testing from the start')}
          ${button('retest', 'Jump to the retest', planned ? '' : 'disabled')}
          ${button('results', 'Type in test results')}
        </div>
      </section>

      <section>
        <h3>${icon('progress', 18)}Save and compare</h3>
        <p class="tools-small">Save a point, try other numbers, then compare the plan with that point or go back to it.</p>
        <div class="tools-row">${button('save-point', 'Save this point')}</div>
        ${points.length ? `<ul class="tools-points">${points.map((point, i) => `<li>
          <span><strong>${esc(point.name)}</strong><span class="tools-small"> · ${esc(point.at)}</span></span>
          <span class="tools-row">${button('compare', 'Compare', `data-i="${i}"`)}${button('load', 'Go back', `data-i="${i}"`)}${button('delete', 'Delete', `data-i="${i}"`)}</span>
        </li>`).join('')}</ul>` : ''}
        ${compared ? `<div class="tools-compare"><strong>Now compared with "${esc(compared.name)}"</strong>${compared.text ? `<p class="tools-small">${esc(compared.text)}</p>` : ''}${compared.html || ''}</div>` : ''}
      </section>

      <section>
        <h3>${icon('clock', 18)}Timers</h3>
        <div class="tools-row">${button('skip', 'Skip 30 seconds', player || tester ? '' : 'disabled')}</div>
        <p class="tools-small">Works during a workout or a beep test.</p>
      </section>

      <section>
        <h3>${icon('info', 18)}Test athlete</h3>
        <p class="tools-small">Real testing uses your own results. The others are ready-made plans for each level.</p>
        <div class="tools-modes">${athletes.map(([key, label]) => `<button type="button" class="tools-mode${key === testState.athlete ? ' active' : ''}" data-tool="athlete" data-athlete="${key}">${esc(label)}</button>`).join('')}</div>
        ${planned ? `<p class="tools-small">Fill all ${PLAN_WEEKS} weeks with a story:</p><div class="tools-modes">${TEST_SCENARIOS.map((scenario) => `<button type="button" class="tools-mode" data-tool="scenario" data-scenario="${scenario.id}" title="${esc(scenario.description)}">${esc(scenario.label)}</button>`).join('')}</div>` : ''}
        <div class="tools-row">${button('fresh', 'Start completely fresh')}</div>
        <p class="tools-small">Big changes save a point first, so you can always go back.</p>
      </section>
    </div>`;
  }

  function draw() {
    root.innerHTML = `<button type="button" class="tools-toggle" data-tool="open" aria-expanded="${open}">${icon('info', 18)}${memberView ? 'Athlete preview' : 'Test'}</button>
      ${open ? `<div class="tools-backdrop" data-tool="close"></div>${panel()}` : ''}`;
  }

  // Everything else on the page redraws through render(), so the panel follows it
  const renderApp = render;
  render = function () {
    renderApp();
    // The panel replaces the old test tools box
    const old = document.getElementById('test-tools');
    if (old) old.hidden = true;
    if (open) draw();
  };

  // Saves a point, does the change, then shows the app behind the panel
  function change(name, action) {
    if (name) savePoint(`Before: ${name}`);
    action();
    saveTestState();
    render();
    window.scrollTo({ top: 0 });
  }

  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-tool]');
    if (!target || target.disabled) return;
    const tool = target.dataset.tool;
    notice = '';
    if (tool === 'open') open = !open;
    else if (tool === 'close') open = false;
    else if (tool === 'challenge') {
      if (target.dataset.challenge === CHALLENGE.id) return;
      saveTestState();
      // The page starts again with the other challenge's plan and its own saved training
      try { localStorage.setItem(CHALLENGE_KEY, target.dataset.challenge); location.reload(); return; } catch (error) { notice = 'This browser blocks saving, so the challenge can\'t be switched.'; }
    }
    else if (tool === 'day' || tool === 'day-real') {
      testDayShift = tool === 'day-real' ? 0 : testDayShift + Number(target.dataset.change);
      try { localStorage.setItem(SHIFT_KEY, String(testDayShift)); } catch (error) { /* Stays for this visit */ }
      trainAnyway = false;
      render();
    } else if (tool === 'mode') mode = target.dataset.mode;
    else if (tool === 'log-week') change('', () => { logWeek(); notice = lastMessage; });
    else if (tool === 'log-all') change('log all weeks', () => { while (logWeek()); notice = `All weeks logged as "${MODES[mode].label}".`; });
    else if (tool === 'redo-day') change(`redo Day ${target.dataset.day}`, () => { redoDay(Number(target.dataset.day)); notice = `Day ${target.dataset.day} is open again. Start it from Let's Workout.`; });
    else if (tool === 'undo-week') change('undo week', () => {
      delete testState.logs[Math.max(...Object.keys(testState.logs).map(Number))];
      draft = null;
      testState.tab = 'week';
      notice = 'Last week removed. You can log it again.';
    });
    else if (tool === 'redo-testing') change('redo testing', () => {
      Object.assign(testState, { athlete: 'custom', results: null, testing: { results: {}, activeDay: 1 }, logs: {}, retesting: false, editing: false, tab: 'test' });
      draft = null;
      player = null;
      notice = 'Testing starts again from Day 1.';
    });
    else if (tool === 'retest') change('jump to retest', () => { while (logWeek()); startRetest(); notice = 'All weeks are logged and the retest is open.'; });
    else if (tool === 'results') change('', () => { testState.athlete = 'custom'; testState.editing = true; open = false; });
    else if (tool === 'save-point') { savePoint(whereText().replace(/^./, (c) => c.toUpperCase())); notice = 'Point saved.'; }
    else if (tool === 'compare') compared = compare(readPoints()[Number(target.dataset.i)]);
    else if (tool === 'load') {
      const point = readPoints()[Number(target.dataset.i)];
      change('', () => { loadState(point.state); notice = `Back at "${point.name}".`; });
    } else if (tool === 'delete') {
      const points = readPoints();
      points.splice(Number(target.dataset.i), 1);
      writePoints(points);
      compared = null;
    } else if (tool === 'view') {
      memberView = Boolean(target.dataset.member);
      try { localStorage.setItem(VIEW_KEY, memberView ? 'yes' : ''); } catch (error) { /* Stays for this visit */ }
      calendarWeek = null;
      render();
    } else if (tool === 'skip') skipAhead();
    else if (tool === 'athlete') change('change athlete', () => {
      Object.assign(testState, { athlete: target.dataset.athlete, testing: null, results: null, editing: false, logs: {}, retesting: false, cycles: [], tab: 'home' });
      draft = null;
      player = null;
    });
    else if (tool === 'scenario') change('fill weeks', () => {
      const scenario = TEST_SCENARIOS.find((item) => item.id === target.dataset.scenario);
      testState.logs = scenarioLogs(activePlan(), scenario);
      draft = null;
      testState.tab = 'plan';
      notice = `${scenario.label}: all ${PLAN_WEEKS} weeks are filled in. ${scenario.description}`;
    });
    else if (tool === 'fresh') change('start fresh', () => {
      testState = { athlete: 'custom', results: null, logs: {}, tab: 'home', planVersion: PLAN_VERSION };
      draft = null;
      player = null;
      if (tester) closeTester();
    });
    draw();
  });

  draw();
  render();
}());
