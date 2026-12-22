// The 3-level challenge: Bruno's free 2-week plan extended to 9 weeks, with 3 workouts a week and one short test.
// Loaded after challenge-test-rules.js. It changes nothing unless this challenge is chosen, then it swaps in its
// own schedule, tests and plan and reuses the miss rules of the original challenge.
// Workouts, percentages and growth come from Bruno's sheet (9-week-plan-from-free-challenge.xlsx, approved 22 Dec 2026).

const CHALLENGE_KEY = 'challengeTestChoice';
const CHALLENGE_LIST = [
  { id: 'original', name: 'Original: 4 workouts a week' },
  { id: 'levels', name: 'New: 3 levels, 3 workouts a week' }
];

(function () {
  // On the member page the account decides (challenge-account.js). The test page remembers the choice of its panel.
  let chosen = window.challengePick || 'original';
  if (!window.challengePick) {
    try { chosen = localStorage.getItem(CHALLENGE_KEY) || chosen; } catch (error) { /* Starts with the original */ }
  }
  if (chosen !== 'levels') return;

  /* ---------- Growth: edit the pace here ---------- */

  // The max behind the reps grows by `rate` in each of these weeks, as measured in the original challenge
  const GROWTH = {
    pull: { rate: 0.045, weeks: [3, 5, 6, 7, 9] },
    dip: { rate: 0.024, weeks: [3, 4, 5, 7, 8, 9] },
    push: { rate: 0.022, weeks: [3, 4, 5, 7, 8, 9] },
    superset: { rate: 0.024, weeks: [4, 6, 8] },
    emom: { rate: 0.04, weeks: [3, 4, 5, 7, 8, 9] }
  };
  const SUBMAX = { first: 0.82, last: 0.55 };
  const EVERY_WEEK = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const ODD_WEEKS = [1, 3, 5, 7, 9];
  const EVEN_WEEKS = [2, 4, 6, 8];

  const growthAt = ({ rate, weeks }, week) => 1 + rate * weeks.filter((n) => n <= week).length;
  const share = (max, percent) => Math.max(1, Math.round(max * percent));

  // The biggest drop comes after the first set, and every set is at least 1 rep below the one before
  function submaxReps(max, sets) {
    const reps = [];
    for (let i = 0; i < sets; i += 1) {
      const t = sets > 1 ? i / (sets - 1) : 0;
      const n = share(max, SUBMAX.first - (SUBMAX.first - SUBMAX.last) * (1 - (1 - t) * (1 - t)));
      reps.push(i ? Math.max(1, Math.min(n, reps[i - 1] - 1)) : n);
    }
    return reps;
  }

  function supersetReps(maxes, percents, sets) {
    return Array.from({ length: sets * 2 }, (_, i) => {
      const [first, last] = percents;
      return share(maxes[i % 2], first - (first - last) * (Math.floor(i / 2) / (sets - 1)));
    });
  }

  // One rep more, where it keeps the sets going down
  function oneMore(kind, reps, step) {
    const next = reps.slice();
    if (kind === 'superset') {
      // The two sides take turns
      const side = step % 2;
      let at = side;
      for (let i = side + 2; i < next.length; i += 2) if (next[i] < next[i - 2]) { at = i; break; }
      next[at] += 1;
      return next;
    }
    let at = 0;
    for (let i = next.length - 1; i > 0; i -= 1) if (next[i] + 1 < next[i - 1]) { at = i; break; }
    next[at] += 1;
    return next;
  }

  // EMOM rounds keep Bruno's patterns, so a step goes to the next pattern with more reps
  function emomAbove(total, before) {
    let n = Math.max(10, Math.round(total));
    const rounds = () => emomRounds(n, 10).map((count) => Math.max(1, count));
    let reps = rounds();
    while (before && repsTotal(reps) <= repsTotal(before)) { n += 1; reps = rounds(); }
    return reps;
  }

  // Targets for every time an exercise comes back. Every step adds at least 1 rep in total.
  // Week 1 has one set fewer, and extra steps follow at the end for athletes who move faster than the plan.
  function withSteps(exercise, growth, repsAt) {
    const fewer = (reps) => reps.slice(0, exercise.kind === 'superset' ? -2 : -1);
    const { on } = exercise;
    const grow = (before, next, step) => {
      if (exercise.kind === 'emom') return emomAbove(repsTotal(next), before);
      const higher = next.map((n, i) => Math.max(n, before[i]));
      return repsTotal(higher) > repsTotal(before) ? higher : oneMore(exercise.kind, before, step);
    };
    let reps = repsAt(growthAt(growth, on[0]));
    const first = on[0] === 1 ? fewer(reps) : reps;
    exercise.seq = [{ reps: first }];
    exercise.floor = fewer(reps);
    exercise.weeks = [];
    on.slice(1).forEach((week, i) => {
      const steps = growth.weeks.some((n) => n > on[i] && n <= week);
      if (steps) reps = grow(reps, repsAt(growthAt(growth, week)), exercise.seq.length);
      if (steps || (i === 0 && on[0] === 1)) {
        exercise.seq.push({ reps });
        exercise.weeks.push(week);
      }
    });
    for (let extra = 1; extra <= 6; extra += 1) {
      reps = grow(reps, repsAt(growthAt(growth, PLAN_WEEKS) + growth.rate * extra), exercise.seq.length);
      exercise.seq.push({ reps });
    }
    return exercise;
  }

  /* ---------- The kinds of exercises ---------- */

  function submax(name, family, max, sets, rest, on, extra) {
    const growth = GROWTH[family === 'dip' || family === 'push' ? family : 'pull'];
    return withSteps(Object.assign({ name, kind: 'straight', family, rest, on }, extra), growth, (g) => submaxReps(max * g, sets));
  }

  function superset(names, families, maxes, percents, sets, rest, on) {
    return withSteps({ name: names.join(' + '), kind: 'superset', families, family: families[0], sides: names, rest, on }, GROWTH.superset,
      (g) => supersetReps(maxes.map((max) => max * g), percents, sets));
  }

  function emom(name, family, max, percent, on) {
    return withSteps({ name, kind: 'emom', family, rest: 'every 60 sec', on }, GROWTH.emom, (g) => emomAbove(max * g * percent * 10));
  }

  // The first time has no target. The numbers are a starting guess for the rep counters.
  function maxSets(name, family, max, sets, rest, on) {
    const guess = [1, 0.75, 0.6].slice(0, sets).map((part) => share(max, part));
    const exercise = { name, kind: 'maxsets', family, rest, on, guess, noEasy: true, noPlan: true };
    if (!max) exercise.note = 'use a band if you can\'t do 1 rep yet';
    return exercise;
  }

  // The kind of help or load that changes when every set reaches the top of the rep range
  const BAND = { load: 'Pick a band that makes these reps hard', same: 'Same band as last time', harder: 'Lighter band than last time', easier: 'Stronger band than last time', word: 'band' };
  const BAND_IF_NEEDED = Object.assign({}, BAND, { load: 'Use a band if you need it' });
  const WEIGHT = { load: 'Pick a weight that makes these reps hard', same: 'Same weight as last time', harder: 'More weight than last time', easier: 'Less weight than last time', word: 'weight' };
  const PISTOL = { load: 'Add a weight vest if it\'s too easy', same: 'Same version as last time', harder: 'Harder version or more weight', easier: 'Easier version than last time', word: 'version' };

  function range(name, family, low, high, sets, rest, on, help, extra) {
    return Object.assign({ name, kind: 'range', family, low, high, sets, rest, on, help, noPlan: true }, extra);
  }

  function climb(name, family, max, every, on) {
    return { name, kind: 'climb', family, rest: `every ${every} sec`, on, guess: [share(max, 0.5)], noEasy: true, noPlan: true };
  }

  function fixed(block, name, rest, sets, on, extra) {
    // Week 1 leaves out one set of the leg work. Abs stay the same.
    return Object.assign({ kind: 'fixed', block, name, rest, sets, firstWeekSets: block === 'Legs' ? sets - 1 : sets, on }, extra);
  }

  // Abs HIIT: one exercise after another, each round lasting a minute
  function absRounds(rounds, on) {
    const names = rounds.map(([name]) => name).filter((name, i, all) => all.indexOf(name) === i);
    return fixed('Abs', 'Abs HIIT', 'every 60 sec', rounds.length, on, {
      timedWork: true,
      holds: rounds.map(([, seconds]) => seconds),
      hold: rounds[0][1],
      setParts: rounds.map(([name, seconds]) => [name, `${seconds} sec work, ${60 - seconds} sec rest`]),
      stepText: names.join(', '),
      text: rounds.map(([name, seconds]) => `${name} ${seconds} sec`).join(', '),
      restAfter: { min: 0, max: 10 }
    });
  }

  const maxHold = (name, on) => fixed('Abs', name, '', 1, on, { parts: ['Max hold', 'As long as you can with good form'], stepText: 'Max hold', text: 'Max hold' });

  const splitSquats = (on) => fixed('Legs', 'Alternating split squats + Squats', '60 - 90 sec', 4, on, {
    parts: ['10 split squats per leg', 'then 20 squats'], stepText: '10 per leg + 20', text: '10 per leg + 20', note: 'you can add weight'
  });

  // One set of each exercise per round. Rest and reps move together for the whole circuit.
  function circuit(day, list, on) {
    return list.map(([name, family, reps]) => ({ day, name, kind: 'circuit', family, on, firstReps: Array(3).fill(reps), baseReps: Array(4).fill(reps) }));
  }

  /* ---------- Bruno's workouts ---------- */

  const onDay = (day, list) => list.map((exercise) => Object.assign({ day }, exercise));

  function levelOne(r) {
    const all = EVERY_WEEK;
    const start = r.pull < 3
      ? [range('Light band pull-ups', 'pull', 1, 3, 3, '180 sec', all, BAND), range('Band-assisted dips', 'dip', 5, 8, 3, '180 sec', all, BAND)]
      : [maxSets('Pull-ups', 'pull', r.pull, 3, '180 sec', all), range('Band-assisted dips', 'dip', 8, 12, 4, '180 sec', all, BAND)];
    return [
      ...onDay(1, start.concat([
        submax('Push-ups', 'push', r.push, 4, '90 - 120 sec', all),
        submax('Australian pull-ups', 'rows', r.aus, 4, '90 - 120 sec', all),
        fixed('Legs', 'Squats', 'every 40 sec', 10, all, { timedWork: true, hold: 20, parts: ['Squats', '20 sec work, 20 sec rest'], stepText: '20 sec work, 20 sec rest', text: '20 sec work, 20 sec rest' }),
        fixed('Legs', 'Wall sit', '60 sec', 3, all, { hold: 30, parts: ['20 to 30 sec hold', 'Stop earlier if you need to'], stepText: '20 to 30 sec hold', text: '20 to 30 sec hold' })
      ])),
      ...onDay(2, [
        maxSets('Dips', 'dip', r.dip, 3, '180 sec', all),
        range('Band-assisted pull-ups', 'pull', 5, 8, 4, '180 sec', all, BAND),
        submax('Australian chin-ups', 'rows', r.aus, 4, '90 - 120 sec', all),
        absRounds([['Oblique knee raises', 20], ['Oblique knee raises', 20], ['Oblique knee raises', 20], ['Knee raises', 20], ['Knee raises', 20]], all),
        maxHold('Tucked L-sit hold', all)
      ]),
      ...onDay(3, [
        range('Band-assisted pull-ups', 'pull', 3, 5, 10, 'every 2 minutes', all, BAND_IF_NEEDED, { roundLabel: 'Round' }),
        range('Band-assisted dips', 'dip', 4, 6, 10, 'every 90 sec', all, BAND_IF_NEEDED, { roundLabel: 'Round' }),
        superset(['Australian pull-ups', 'Push-ups'], ['rows', 'push'], [r.aus, r.push], [0.5, 0.5], 4, '180 sec', all),
        fixed('Legs', 'Alternating split squats + Jump squats', 'every 60 sec', 6, all, { parts: ['10 split squats per leg', 'then 10 jump squats'], stepText: '10 per leg + 10', text: '10 per leg + 10' })
      ])
    ];
  }

  const ABS_LEVEL_TWO = [['Leg raises', 20], ['Leg raises', 20], ['Oblique knee raises', 30], ['Oblique knee raises', 30], ['Knee raises', 30], ['Knee raises', 30]];
  const ABS_LEVEL_THREE = [['Toes to bar', 20], ['L-sit to toes to bar', 20], ['Leg raises', 30], ['Oblique knee raises', 30], ['Knee raises', 30]];

  function levelTwo(r) {
    const pushAndRows = (on) => superset(['Push-ups', 'Australian chin-ups'], ['push', 'rows'], [r.push, r.aus], [0.6, 0.5], 6, '180 - 240 sec', on);
    return [
      ...onDay(1, [
        maxSets('Pull-ups', 'pull', r.pull, 2, '180 - 240 sec', ODD_WEEKS),
        submax('Dips', 'dip', r.dip, 4, '180 - 240 sec', ODD_WEEKS),
        pushAndRows(ODD_WEEKS),
        range('Supported pistol squats', '', 8, 12, 4, '90 sec', ODD_WEEKS, PISTOL, { unit: ' per leg' }),
        maxSets('Pull-ups', 'pull', r.pull, 3, '180 - 240 sec', EVEN_WEEKS),
        superset(['Dips', 'Australian pull-ups'], ['dip', 'rows'], [r.dip, r.aus], [0.5, 0.5], 4, '120 - 180 sec', EVEN_WEEKS),
        climb('Push-ups ladder', 'push', r.push, 30, EVEN_WEEKS),
        splitSquats(EVEN_WEEKS)
      ]),
      ...onDay(2, [
        maxSets('Dips', 'dip', r.dip, 2, '180 - 240 sec', ODD_WEEKS),
        submax('Pull-ups', 'pull', r.pull, 4, '180 - 240 sec', ODD_WEEKS),
        pushAndRows(ODD_WEEKS),
        maxSets('Dips', 'dip', r.dip, 3, '180 - 240 sec', EVEN_WEEKS),
        superset(['Pull-ups', 'Push-ups'], ['pull', 'push'], [r.pull, r.push], [0.5, 0.5], 4, '120 - 180 sec', EVEN_WEEKS),
        climb('Australian pull-ups ladder', 'rows', r.aus, 60, EVEN_WEEKS),
        absRounds(ABS_LEVEL_TWO, EVERY_WEEK),
        maxHold('L-sit hold', EVERY_WEEK)
      ]),
      ...circuit(3, [
        ['Pull-ups', 'pull', share(r.pull, 0.5)], ['Dips', 'dip', share(r.dip, 0.5)], ['Australian chin-ups', 'rows', share(r.aus, 0.5)],
        ['Push-ups', 'push', share(r.push, 0.5)], ['Squats', '', 30]
      ], EVERY_WEEK)
    ];
  }

  function levelThree(r) {
    const muscleUps = (on) => {
      const rest = '180 - 240 sec';
      if (r.mu >= 3) return submax('Muscle-ups', 'mu', r.mu, 3, rest, on);
      if (r.mu >= 1) return maxSets('Muscle-ups', 'mu', r.mu, 3, rest, on);
      return range('Band-assisted muscle-ups', 'mu', 1, 3, 3, rest, on, BAND);
    };
    const pushAndRows = (names, families, maxes, on) => superset(names, families, maxes, [0.6, 0.5], 6, '180 sec', on);
    const round = (pull, push, chin, dip, on) => circuit(3, [
      ['Pull-ups', 'pull', share(r.pull, pull)], ['Push-ups', 'push', share(r.push, push)], ['Chin-ups', 'chin', share(r.pull, chin)],
      ['Dips', 'dip', share(r.dip, dip)], ['Squats', '', 30]
    ], on);
    return [
      ...onDay(1, [
        range('Weighted dips', 'dip', 3, 5, 3, '180 sec', ODD_WEEKS, WEIGHT),
        submax('Pull-ups', 'pull', r.pull, 3, '240 - 300 sec', ODD_WEEKS),
        pushAndRows(['Push-ups', 'Australian pull-ups'], ['push', 'rows'], [r.push, r.aus], ODD_WEEKS),
        range('Pistol squats', '', 8, 12, 4, '90 sec', ODD_WEEKS, PISTOL, { unit: ' per leg' }),
        range('Weighted pull-ups', 'pull', 1, 3, 3, '180 sec', EVEN_WEEKS, WEIGHT),
        submax('Dips', 'dip', r.dip, 4, '180 - 240 sec', EVEN_WEEKS),
        climb('Pull-ups ladder', 'pull', r.pull, 60, EVEN_WEEKS),
        pushAndRows(['Australian pull-ups', 'Push-ups'], ['rows', 'push'], [r.aus, r.push], EVEN_WEEKS),
        splitSquats(EVEN_WEEKS)
      ]),
      ...onDay(2, [
        muscleUps(EVERY_WEEK),
        range('Weighted pull-ups', 'pull', 3, 5, 3, '180 sec', ODD_WEEKS, WEIGHT),
        submax('Dips', 'dip', r.dip, 3, '180 - 240 sec', ODD_WEEKS),
        emom('Push-ups EMOM', 'push', r.push, 0.35, ODD_WEEKS),
        range('Weighted dips', 'dip', 1, 3, 3, '180 sec', EVEN_WEEKS, WEIGHT),
        submax('Push-ups', 'push', r.push, 4, '180 - 240 sec', EVEN_WEEKS),
        climb('Dips ladder', 'dip', r.dip, 45, EVEN_WEEKS),
        absRounds(ABS_LEVEL_THREE, EVERY_WEEK),
        maxHold('L-sit hold', EVERY_WEEK)
      ]),
      ...round(0.35, 0.45, 0.3, 0.4, ODD_WEEKS),
      ...round(0.3, 0.4, 0.3, 0.4, EVEN_WEEKS)
    ];
  }

  const LEVELS = [null, levelOne, levelTwo, levelThree];
  const levelFor = (pull) => (pull <= 6 ? 1 : pull <= 15 ? 2 : 3);

  function buildPlan(results) {
    const level = levelFor(results.pull);
    const exercises = LEVELS[level](Object.assign({ mu: 0 }, results));
    exercises.forEach((exercise, i) => {
      exercise.id = 'ex' + i;
      // In the progress screen every exercise counts under its own name
      exercise.movement = exercise.name.replace(/ (ladder|EMOM)$/, '');
    });
    return { label: `Level ${level}`, level, description: 'Built from these test results', exercises, ready: true };
  }

  /* ---------- Exercises without a fixed target: max sets, ladders and rep ranges ---------- */

  const freeKind = (exercise) => ['maxsets', 'climb', 'range'].includes(exercise.kind);

  function freeTarget(exercise, state, week) {
    if (exercise.kind === 'range') {
      const sets = week === 1 ? exercise.sets - 1 : exercise.sets;
      // The counters start 1 rep above last time, inside the range
      const reps = Array.from({ length: sets }, (_, i) => {
        const before = state.last ? state.last[Math.min(i, state.last.length - 1)] : exercise.low - 1;
        return Math.min(exercise.high, Math.max(exercise.low, before + 1));
      });
      const { help } = exercise;
      const load = state.moved ? help[state.moved] : state.seen ? help.same : help.load;
      return { reps, low: exercise.low, high: exercise.high, load, moved: !!state.moved };
    }
    if (!state.goal) {
      const sets = exercise.kind === 'maxsets' && week === 1 ? exercise.guess.length - 1 : exercise.guess.length;
      return { reps: exercise.guess.slice(0, sets), open: true, load: '' };
    }
    if (!state.lighter) return { reps: state.goal.slice(), load: '' };
    const reps = exercise.kind === 'climb'
      ? [Math.max(1, state.goal[0] - 2)]
      : state.goal.slice(0, -1).map((n) => Math.max(1, n - 1));
    return { reps, load: '', lighter: true };
  }

  // Did it reach the target, and if not, was it close?
  function freeResult(exercise, target, actual) {
    const goal = exercise.kind === 'range' ? exercise.low * target.reps.length : repsTotal(target.reps);
    const done = exercise.kind === 'range' ? repsTotal(actual.map((n) => Math.min(n, exercise.low))) : repsTotal(actual);
    const near = exercise.kind === 'climb' ? 1 : Math.max(goal * TEST_RULES.closePercent, TEST_RULES.closeReps);
    const status = target.open || done >= goal ? 'hit' : goal - done <= near ? 'close' : 'big';
    return { status, done, goal, notable: false, text: '' };
  }

  // Same number of sets as the exercise has from week 2 on, never going up from set to set
  function goalFrom(exercise, actual, more) {
    if (exercise.kind === 'climb') return [Math.max(1, actual[0] + more)];
    const goal = actual.slice();
    while (goal.length < exercise.guess.length) goal.push(Math.max(1, Math.round(goal[goal.length - 1] * 0.85)));
    if (more) {
      let at = 0;
      for (let i = goal.length - 1; i > 0; i -= 1) if (goal[i] < goal[i - 1]) { at = i; break; }
      goal[at] += more;
    }
    return goal.map((n) => Math.max(1, n));
  }

  function advanceFree(exercise, state, target, entry, week, day) {
    const actual = entry.actual.map((n) => Number(n) || 0);
    const result = freeResult(exercise, target, actual);
    const { done, goal } = result;
    const isRange = exercise.kind === 'range';
    const unit = exercise.kind === 'climb' ? 'rounds' : 'reps';
    const detail = isRange ? (exercise.low === 1 ? 'Some sets had no full rep.' : `Some sets were below ${exercise.low} reps.`) : `Did ${done} of ${goal} ${unit}.`;
    const note = (text) => { result.notable = true; result.text = text; };
    const hadMoved = state.moved;
    state.seen = true;

    if (result.status === 'hit') {
      state.misses = 0;
      state.bigMisses = 0;
      if (isRange) {
        state.moved = '';
        if (entry.tooEasy || actual.every((n) => n >= exercise.high)) {
          state.moved = 'harder';
          state.last = null;
          note(`${entry.tooEasy ? 'Marked too easy.' : `Every set reached ${exercise.high} reps.`} Next time: ${exercise.help.harder.toLowerCase()}, starting again from ${exercise.low}.`);
        } else state.last = actual;
        return result;
      }
      if (state.lighter && done < repsTotal(state.goal)) {
        state.lighter = false;
        note('Lighter week done. Returns to the goal from before it.');
        return result;
      }
      state.lighter = false;
      // Week 1 has one set fewer. The set added after it is already a step up.
      const setsAdded = exercise.kind === 'maxsets' && actual.length < exercise.guess.length;
      state.goal = goalFrom(exercise, actual, setsAdded ? 0 : 1);
      return result;
    }

    if (week === 1) {
      state.seen = false;
      note(`${detail} Week 1 is the adaptation week, so a miss here doesn't change the plan.`);
      return result;
    }
    const feeling = readiness(day);
    if (feeling === 'low') {
      result.status = 'low';
      note(`${detail} Low energy and sleep, so the same target repeats. Rested, it should go better.`);
      return result;
    }
    const label = result.status === 'close' ? 'Close miss' : 'Big miss';
    state.misses += 1;
    state.bigMisses = result.status === 'big' ? state.bigMisses + 1 : 0;
    const stuck = state.bigMisses >= TEST_RULES.bigMissesForLighter || state.misses >= TEST_RULES.missesForLighter;
    if (isRange) {
      state.moved = hadMoved;
      if (stuck || (result.status === 'big' && feeling === 'high')) {
        state.moved = 'easier';
        state.last = null;
        state.misses = 0;
        state.bigMisses = 0;
        note(`${label}. ${detail} Next time: ${exercise.help.easier.toLowerCase()}, so every set fits the range.`);
      } else note(`${label}. ${detail} The same ${exercise.help.word} and range repeat.`);
      return result;
    }
    if (state.lighter) {
      note(`${label}. ${detail} Stays on the lighter goal. An athlete stuck here should talk to the coach.`);
      return result;
    }
    if (stuck) {
      state.lighter = true;
      state.misses = 0;
      state.bigMisses = 0;
      note(`${label}. ${detail} That's several misses in a row, so next time is lighter: ${exercise.kind === 'climb' ? '2 rounds fewer' : 'one set fewer and 1 rep less per set'}.`);
      return result;
    }
    if (result.status === 'close') {
      note(`Close miss. ${detail} Only just short, so the same goal repeats.`);
      return result;
    }
    if (feeling === 'high') {
      state.goal = goalFrom(exercise, actual, 1);
      note(`${label}. ${detail} Energy and sleep were high, so the goal was too hard. The new goal is one more than you did.`);
    } else {
      state.goal = target.reps.map((n, i) => Math.max(1, Math.round((n + (actual[i] || 0)) / 2)));
      note(`${label}. ${detail} Energy and sleep were average, so the new goal is halfway between the old one and what you did.`);
    }
    return result;
  }

  /* ---------- Running the 9 weeks ---------- */

  function weekTotals(plan, targets, week) {
    const totals = {};
    const add = (family, n) => { if (family) totals[family] = (totals[family] || 0) + n; };
    plan.exercises.forEach((exercise) => {
      if (exercise.kind === 'fixed') return;
      add(exercise.family, 0);
      if (!inWeek(exercise, week)) return;
      const { reps } = targets[exercise.id];
      if (exercise.kind === 'superset') reps.forEach((n, i) => add(exercise.families[i % 2], n));
      else if (exercise.kind === 'climb') add(exercise.family, (reps[0] * (reps[0] + 1)) / 2);
      else add(exercise.family, repsTotal(reps));
    });
    return totals;
  }

  // Alternating workouts come back after 2 weeks, so "next week" would be wrong for them
  function sayNextTime(exercise, result) {
    if (exercise.on.length === PLAN_WEEKS || !result.text) return;
    result.text = result.text.replace("next week's first set", 'the next first set').replace(/Next week/g, 'Next time').replace(/next week/g, 'next time');
  }

  function runLevelsPlan(plan, logs) {
    const states = {};
    const circuitState = { stage: 0, stall: 0 };
    const adaptive = plan.exercises.filter((exercise) => exercise.kind !== 'fixed');
    adaptive.forEach((exercise) => {
      states[exercise.id] = freeKind(exercise)
        ? { goal: null, last: null, moved: '', seen: false, lighter: false, misses: 0, bigMisses: 0 }
        : { idx: 0, custom: null, lighter: false, misses: 0, bigMisses: 0, owed: 0, rate: 0, band: 0, firstFloor: 0 };
    });
    const targetOf = (exercise, week) => (freeKind(exercise)
      ? freeTarget(exercise, states[exercise.id], week)
      : currentTarget(exercise, states[exercise.id], circuitState));
    const weeks = [];

    for (let week = 1; week <= PLAN_WEEKS; week += 1) {
      const targets = {};
      adaptive.forEach((exercise) => { targets[exercise.id] = targetOf(exercise, week); });
      const list = adaptive.filter((exercise) => inWeek(exercise, week));
      const logged = logs[week];
      const log = logged || hitLog({ exercises: list }, targets, week);
      const members = list.filter((exercise) => exercise.kind === 'circuit');
      const results = members.length ? advanceCircuit({ exercises: members }, circuitState, targets, log) : {};
      list.filter((exercise) => exercise.kind !== 'circuit').forEach((exercise) => {
        const state = states[exercise.id];
        const target = targets[exercise.id];
        const advance = freeKind(exercise) ? advanceFree : advanceExercise;
        const result = advance(exercise, state, target, log.ex[exercise.id], week, log.days[exercise.day]);
        results[exercise.id] = result;
        // Weekly limit, per exercise as the workouts alternate. Two reps are always allowed, so small numbers can move.
        const before = repsTotal(target.reps);
        if (result.extra && week >= 2 && repsTotal(targetOf(exercise, week + 1).reps) > Math.max(before * (1 + TEST_RULES.weeklyLimit), before + 2)) {
          Object.assign(state, { idx: state.beforeExtra, firstFloor: state.floorBefore, owed: state.owedBefore });
          result.extra = false;
          result.text += ' The weekly limit holds this step back for now.';
        }
        sayNextTime(exercise, result);
      });
      weeks.push({ week, targets, totals: weekTotals(plan, targets, week), done: !!logged, log, results });
    }
    return weeks;
  }

  /* ---------- Reps for the test athletes ---------- */

  const originalFill = fillActual;

  function fillLevels(exercise, target, week, type) {
    if (!freeKind(exercise)) return originalFill(exercise, target, week, type);
    const { reps } = target;
    if (exercise.kind === 'climb') {
      const change = { close: -1, big: -Math.max(2, Math.ceil(reps[0] * 0.3)), easy: 2, first: 1 }[type] || 0;
      return [Math.max(0, reps[0] + change)];
    }
    if (exercise.kind === 'range') {
      if (type === 'easy') return reps.map(() => exercise.high);
      if (type === 'close') return reps.map((n, i) => (i === reps.length - 1 ? exercise.low - 1 : n));
      return type === 'big' ? reps.map(() => Math.max(0, exercise.low - 2)) : reps.slice();
    }
    if (type === 'close' || type === 'big') return removeReps(reps, missAmount(repsTotal(reps), type));
    return type === 'easy' || type === 'first' ? reps.map((n, i) => (i ? n : n + 2)) : reps.slice();
  }

  /* ---------- The test: one session of about 20 minutes ---------- */

  const strict = 'Every rep counts only with full range of motion.';
  const maxTest = (name, iconName, key, extra) => Object.assign({
    type: 'single', name, icon: iconName, line: 'As many as you can',
    steps: ['Go to your max without stopping', 'Use strict form on every rep', 'Enter your reps below'], fields: [key],
    how: ['Do as many reps as you can in one set, without stopping.', strict, 'Enter the number of reps you did.']
  }, extra);

  const ATHLETES = {
    beginner: { label: 'Level 1, new to pull-ups', results: { pull: 1, aus: 6, dip: 2, push: 8, mu: 0 } },
    level1: { label: 'Level 1', results: { pull: 5, aus: 10, dip: 8, push: 18, mu: 0 } },
    level2: { label: 'Level 2', results: { pull: 12, aus: 20, dip: 18, push: 30, mu: 0 } },
    level3: { label: 'Level 3, no muscle-ups', results: { pull: 17, aus: 25, dip: 25, push: 40, mu: 0 } },
    level3mu: { label: 'Level 3 with muscle-ups', results: { pull: 22, aus: 32, dip: 32, push: 50, mu: 5 } }
  };
  Object.values(ATHLETES).forEach((athlete) => {
    const { pull, dip, push } = athlete.results;
    athlete.description = `Pull-ups ${pull}, dips ${dip}, push-ups ${push}`;
  });

  const story = (id, label, description, pick, day) => ({ id, label, description, pick, day });
  const isPull = (exercise) => exercise.family === 'pull' && exercise.kind !== 'circuit';

  /* ---------- Switching the app to this challenge ---------- */

  CHALLENGE = {
    id: 'levels',
    storageKey: 'challengeTestLevels',
    pointsKey: 'challengeTestLevelsPoints',
    days: [1, 2, 3],
    trainingDays: { 1: 1, 3: 2, 5: 3 },
    testingDays: [{
      day: 1,
      tests: [
        maxTest('Max pull-ups', 'pull', 'pull'),
        maxTest('Max dips', 'dip', 'dip'),
        maxTest('Max Australian pull-ups', 'row', 'aus', { steps: ['Go to your max without stopping', 'Use the same bar height for the whole plan', 'Enter your reps below'], how: ['Do as many reps as you can in one set, without stopping.', 'Use the same bar height now and for the whole plan, so your numbers stay comparable.', 'Enter the number of reps you did.'] }),
        maxTest('Max push-ups', 'push', 'push'),
        maxTest('Max muscle-ups', 'pull', 'mu', { from: { key: 'pull', reps: 16 }, line: 'Enter 0 if you can\'t do one yet', steps: ['Go to your max without stopping', 'Can\'t do one yet? Enter 0'] })
      ]
    }],
    testLength: '20 minutes',
    // Shown in the Exercise Showcase, by their names in challenge-figures.js
    exercises: ['pullUp', 'bandPullUp', 'weightedPullUp', 'chinUp', 'row', 'chinRow', 'muscleUp', 'bandMuscleUp', 'dip', 'bandDip', 'weightedDip', 'pushUp',
      'squat', 'jumpSquat', 'splitSquat', 'supportedPistol', 'pistol', 'wallSit', 'kneeRaise', 'obliqueRaise', 'legRaise', 'toesToBar', 'lsitToesToBar', 'tuckedLsit', 'lsit'],
    testIntro: `One 20-minute test creates your ${PLAN_WEEKS}-week plan`,
    // Max sets and ladders have no fixed plan to compare the weekly totals with
    estimatedTotals: true,
    totals: [['Pull-ups', 'pull'], ['Chin-ups', 'chin'], ['Muscle-ups', 'mu'], ['Dips', 'dip'], ['Push-ups', 'push'], ['Australian pull-ups', 'rows']]
  };

  TEST_FIELDS = [
    { key: 'pull', label: 'Max pull-ups' },
    { key: 'dip', label: 'Max dips' },
    { key: 'aus', label: 'Max Australian pull-ups' },
    { key: 'push', label: 'Max push-ups' },
    { key: 'mu', label: 'Max muscle-ups', optional: true }
  ];

  TEST_PLANS = ATHLETES;

  TEST_SCENARIOS = [
    story('all', 'Hits every target', 'The plan exactly as drafted.', () => 'hit'),
    story('pull', 'Pull-ups get hard', 'Close misses on every pull-up exercise in weeks 5 to 8.', (exercise, week) => (isPull(exercise) && week >= 5 && week <= 8 ? 'close' : 'hit')),
    story('strong', 'Finds it too easy', 'Everything too easy from week 2.', (exercise, week) => (week >= 2 ? 'easy' : 'hit')),
    story('circuit', 'Circuit gets hard', 'Close misses on the circuit in weeks 5 and 6. Level 1 has no circuit.', (exercise, week) => (exercise.kind === 'circuit' && (week === 5 || week === 6) ? 'close' : 'hit')),
    story('fresh', 'Misses while feeling fresh', 'Week 5: energy and sleep 5, but big misses on pull-ups and dips.', (exercise, week) => (week === 5 && ['pull', 'dip'].includes(exercise.family) && exercise.kind !== 'circuit' ? 'big' : 'hit'), (week) => (week === 5 ? { energy: 5, sleep: 5, effort: 9 } : defaultDay())),
    story('bad', 'One bad week', 'Week 6: poor sleep, low energy, big misses on everything.', (exercise, week) => (week === 6 ? 'big' : 'hit'), (week) => (week === 6 ? { energy: 2, sleep: 2, effort: 9 } : defaultDay())),
    story('stuck', 'Stuck on pull-ups', 'Big misses on every pull-up exercise in weeks 4 to 7.', (exercise, week) => (isPull(exercise) && week >= 4 && week <= 7 ? 'big' : 'hit'))
  ];

  buildPersonalPlan = buildPlan;
  preparePlan = (key) => {
    const athlete = ATHLETES[key] || ATHLETES.level2;
    return Object.assign(buildPlan(athlete.results), { label: athlete.label, description: athlete.description });
  };
  runPlan = runLevelsPlan;
  fillActual = fillLevels;
  resultNotes = (results) => [`You train at Level ${levelFor(results.pull)}. Your pull-up result decides the level.`];
}());
