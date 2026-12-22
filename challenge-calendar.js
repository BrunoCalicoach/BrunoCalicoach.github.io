// Workout Calendar: one week at a time, with its four days to open.
// Loaded before challenge-test.js, whose globals (testState, draft, render...) it uses at run time.

// The week on screen. Empty means the week the member is training now.
let calendarWeek = null;

// True for members, and on the test page when "Preview as an athlete" is on.
// Everything that differs between Bruno's testing version and what athletes get checks this one flag.
let memberView = Boolean(window.challengeMember);

// Members see one week ahead only: later weeks still change with how they train, so showing them would confuse.

function lastShownWeek() {
  return memberView ? Math.min(PLAN_WEEKS, currentWeek() + 1) : PLAN_WEEKS;
}

const RESULT_LABELS = { close: 'Close', big: 'Missed', low: 'Low energy' };

function shortDate(text) {
  const [, month, day] = text.split('-').map(Number);
  return `${day} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]}`;
}

function supersetText(reps) {
  const flat = reps.every((n, i) => n === reps[i % 2]);
  return flat ? `${reps[0]} + ${reps[1]} each set` : `${reps[0]} + ${reps[1]} down to ${reps[reps.length - 2]} + ${reps[reps.length - 1]}`;
}

// Target or result in the short form. The circuit's rest time has its own line above the list.
function repsText(exercise, target) {
  const reps = target.reps;
  if (exercise.kind === 'circuit') return reps.join(', ');
  if (exercise.kind === 'superset' && reps.length > 4) return `${supersetText(reps)} (${reps.length / 2} sets)`;
  return shortTarget(exercise, target);
}

function calendarRow(exercise, target, planned, logged, status) {
  const total = (reps) => reps.reduce((sum, n) => sum + (Number(n) || 0), 0);
  const goal = repsText(exercise, target);
  // A superset can change in the middle only, so the full rep lists are compared
  const changed = !exercise.noPlan && shortTarget(exercise, target) !== shortTarget(exercise, planned);
  const before = repsText(exercise, planned) === goal ? shortTarget(exercise, planned) : repsText(exercise, planned);
  const more = total(target.reps) >= total(planned.reps);
  const change = !changed ? '' : `<div class="plan-row-meta plan-change">${icon(more ? 'up' : 'down', 16)}Original plan: ${esc(before)}</div>`;
  let did = '';
  if (logged && !['band', 'range'].includes(exercise.kind)) {
    const reps = total(logged.actual);
    if (exercise.kind === 'climb') did = `<div class="plan-row-meta">Did <strong>${reps}</strong> ${reps === 1 ? 'round' : 'rounds'}</div>`;
    else if (exercise.kind === 'maxsets') did = `<div class="plan-row-meta">Did <strong>${reps}</strong> reps: ${logged.actual.join(', ')}</div>`;
    else if (reps !== total(target.reps)) did = `<div class="plan-row-meta">Did <strong>${reps}</strong> of ${total(target.reps)}</div>`;
  }
  let mark = '';
  if (status) mark = status === 'hit' ? `<span class="test-row-check" role="img" aria-label="Target reached">${icon('check', 20)}</span>` : `<span class="result-tag status-${status}">${RESULT_LABELS[status]}</span>`;
  return `<li class="plan-row">
    ${iconTile(exerciseIcon(exercise), 26)}
    <div class="plan-row-words">
      <div class="plan-row-name">${esc(exercise.name)}</div>
      <div class="plan-row-target">${esc(goal)}</div>
      ${did}${change}
    </div>
    ${mark}
  </li>`;
}

function calendarDay(plan, item, planned, day) {
  const now = item.week === currentWeek();
  const log = now ? draft : item.done ? item.log : null;
  // Weeks logged without the guided workout have no list of finished days: the whole week counts
  const finished = Boolean(log && (log.daysDone ? log.daysDone[day] : item.done));
  const next = now && !finished && nextWorkoutDay() === day;
  const weekday = WEEKDAY_NAMES[Object.keys(TRAINING_DAYS).find((key) => TRAINING_DAYS[key] === day)];
  const date = finished && log.days && log.days[day] && log.days[day].date;
  const list = dayExercises(plan, day, item.week);
  const main = list.filter((exercise) => exercise.kind !== 'fixed');
  const circuit = main.every((exercise) => exercise.kind === 'circuit');
  const blocks = [...new Set(list.filter((exercise) => exercise.kind === 'fixed').map((exercise) => exercise.block))];
  const rows = main.map((exercise) => calendarRow(
    exercise, item.targets[exercise.id], planned.targets[exercise.id],
    finished && log.ex[exercise.id], finished && item.done ? item.results[exercise.id].status : ''
  )).join('');
  const blockRows = blocks.map((block) => `<li class="plan-row">
    ${iconTile(block === 'Abs' ? 'abs' : 'squat', 26)}
    <div class="plan-row-words"><div class="plan-row-name">${esc(block)}</div><div class="plan-row-meta">Same every week</div></div>
  </li>`).join('');
  const what = circuit ? ['Circuit'] : main.map((exercise) => ({ pull: 'Pull-ups', dip: 'Dips', push: 'Push-ups', squat: 'Legs' }[exerciseIcon(exercise)]))
    .filter((name, i, names) => name && names.indexOf(name) === i).concat(blocks)
  const tag = finished ? `<span class="test-row-check" role="img" aria-label="Done">${icon('check', 22)}</span>` : next ? '<span class="result-tag is-next">Next</span>' : '';
  return `<details class="calendar-day${finished ? ' is-done' : ''}"${next ? ' open' : ''}>
    <summary>
      <span class="calendar-date"><strong>${weekday.slice(0, 3)}</strong>${date ? shortDate(date) : `Day ${day}`}</span>
      <span class="calendar-what">${what.map((name) => `<span class="whitespace-nowrap">${esc(name)}</span>`).join(', ')}</span>
      ${tag}<span class="calendar-open">${icon('chevron', 20)}</span>
    </summary>
    <div class="calendar-list">
      ${circuit ? `<p class="tip">${icon('clock', 18)}<span>1 set of each in order. Rest ${esc(restText(restWindow(item.targets[main[0].id].rest)))} between exercises, 90 sec after each round.</span></p>` : ''}
      <ol class="plan-list">${rows}${blockRows}</ol>
    </div>
  </details>`;
}

function calendarPanel(plan, weeks, baseline) {
  const current = currentWeek();
  const last = lastShownWeek();
  const shown = Math.min(last, calendarWeek || current);
  const item = weeks[shown - 1];
  const state = item.done ? 'Done' : shown === current ? 'This week' : 'Coming up';
  const chips = weeks.map(({ week, done }) => week > last ? `<button type="button" class="week-chip is-locked" disabled aria-label="Week ${week}, opens later">${icon('lock', 16)}</button>` : `<button type="button" class="week-chip${done ? ' is-done' : ''}${week === current ? ' is-now' : ''}${week === shown ? ' active' : ''}" aria-pressed="${week === shown}" aria-label="Week ${week}${done ? ', done' : week === current ? ', this week' : ''}" data-calendar-week="${week}">${week}</button>`).join('');
  const link = (tab, name, title) => `<button type="button" class="calendar-link" data-tab="${tab}">${icon(name, 22)}<span>${title}</span>${icon('next', 18)}</button>`;
  return `<div class="grid gap-4">
    <div class="week-chips" role="group" aria-label="Choose a week">${chips}</div>
    <div class="calendar-head">
      <h3 class="text-2xl font-bold">Week ${shown}</h3>
      <span class="text-gray-600">${state}${shown === 1 ? ' · easier start' : ''}</span>
    </div>
    <div class="grid gap-3">${CHALLENGE.days.map((day) => calendarDay(plan, item, baseline[shown - 1], day)).join('')}</div>
    ${shown === last && last < PLAN_WEEKS && memberView ? `<p class="tip">${icon('lock', 18)}<span>Each week opens one week ahead, as your plan adapts to how you train.</span></p>` : ''}
    ${shown > current ? `<p class="tip">${icon('info', 18)}<span>These numbers can still change with how you train.</span></p>` : ''}
    ${shown === PLAN_WEEKS ? `<p class="tip">${icon('target', 18)}<span>After this week: rest for 2 to 3 days, then retest.</span></p>` : ''}
    <div class="calendar-links">
      ${link('why', 'progress', 'What changed and why')}
      ${link('table', 'calendar', 'All weeks in one table')}
      ${testState.results ? link('results', 'target', 'My test results') : ''}
    </div>
  </div>`;
}

function resultsPanel() {
  const rows = TEST_FIELDS.filter((field) => !field.optional || testState.results[field.key]).map((field) => `<li class="record-row"><span>${esc(field.label.replace(/ score$/, ''))}</span><strong>${testState.results[field.key]}</strong></li>`).join('');
  const notes = resultNotes(testState.results).map((note) => `<p class="tip">${icon('info', 18)}<span>${esc(note)}</span></p>`).join('');
  return `<div class="grid gap-4">
    <section class="card"><ul class="record-list">${rows}</ul></section>
    ${notes}
    <button type="button" class="btn-outline" data-action="edit-results">Change my results</button>
  </div>`;
}
