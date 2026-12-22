// Guided workout: one set per screen with rest timers, then a short check-in.
// It writes into the same week draft as the manual log, so the adaptive rules see the same data.
// Loaded before challenge-test.js, whose globals (draft, testState, render...) it uses at run time.

let player = null;
let playerTick = null;
let playerAudio = null;
let playerWakeLock = null;

// '180 - 300 sec', 'under 60 sec', '45 seconds', 'every 60 sec', 'every 2 minutes'
function restWindow(text) {
  if (!text) return { min: 0, max: 0 };
  const unit = /minute/.test(text) ? 60 : 1;
  const every = text.match(/every (\d+)/);
  if (every) return { every: Number(every[1]) * unit };
  const range = text.match(/(\d+)\s*-\s*(\d+)/);
  if (range) return { min: Number(range[1]) * unit, max: Number(range[2]) * unit };
  const under = text.match(/under (\d+)/);
  if (under) return { min: 0, max: Number(under[1]) * unit };
  const single = text.match(/(\d+)/);
  return single ? { min: Number(single[1]) * unit, max: Number(single[1]) * unit } : { min: 0, max: 0 };
}

function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
}

function restText(rest) {
  if (rest.every) return rest.every >= 120 ? `every ${rest.every / 60} min` : `every ${rest.every} sec`;
  const show = (s) => (s >= 120 && s % 60 === 0 ? `${s / 60} min` : `${s} sec`);
  if (!rest.max) return 'no rest';
  if (rest.min === rest.max) return show(rest.max);
  if (!rest.min) return `up to ${show(rest.max)}`;
  return rest.min >= 120 && rest.max % 60 === 0 && rest.min % 60 === 0
    ? `${rest.min / 60}–${rest.max / 60} min`
    : `${rest.min}–${rest.max} sec`;
}

function workoutSetCount(exercise, target, week) {
  if (exercise.kind === 'fixed') return week === 1 ? exercise.firstWeekSets : exercise.sets;
  if (exercise.kind === 'superset') return target.reps.length / 2;
  return target.reps.length;
}

// Every set of the day in the order it is done. A circuit goes round by round instead of exercise by exercise.
function workoutSteps(plan, day, targets, week) {
  const list = dayExercises(plan, day, week);
  const steps = [];
  if (list.every((exercise) => exercise.kind === 'circuit')) {
    const rounds = targets[list[0].id].reps.length;
    const between = restWindow(targets[list[0].id].rest);
    for (let round = 0; round < rounds; round += 1) {
      list.forEach((exercise, position) => {
        const endOfRound = position === list.length - 1;
        let after = Object.assign({ label: 'Rest, then the next exercise' }, between);
        if (endOfRound) after = round === rounds - 1 ? null : { min: 90, max: 90, label: 'Rest between rounds' };
        steps.push({ exercise, set: round, sets: rounds, circuit: true, position, count: list.length, after });
      });
    }
    return steps;
  }
  list.forEach((exercise, position) => {
    const sets = workoutSetCount(exercise, targets[exercise.id], week);
    const own = restWindow(exercise.rest);
    for (let set = 0; set < sets; set += 1) {
      let after = null;
      if (set < sets - 1) after = Object.assign({ label: 'Rest' }, own);
      // An EMOM has no rest of its own after the last round, so the next exercise gets a normal rest
      else if (position < list.length - 1 && exercise.restAfter) after = Object.assign({ label: 'Get ready for the next exercise' }, exercise.restAfter);
      else if (position < list.length - 1) after = own.every ? { min: 60, max: 180, label: 'Rest before the next exercise' } : Object.assign({}, own, { label: 'Rest before the next exercise' });
      steps.push({ exercise, set, sets, position, count: list.length, after });
    }
  });
  return steps;
}

function stepTarget(step, target) {
  const { exercise, set } = step;
  // Abs and legs have no adaptive target
  const reps = target ? target.reps : [];
  if (exercise.kind === 'fixed') {
    // Abs sets change from set to set; legs keep the same two parts every set
    const parts = (exercise.setParts && exercise.setParts[set]) || exercise.parts || [exercise.stepText, ''];
    return { main: parts[0], sub: parts[1] };
  }
  if (exercise.kind === 'superset') {
    return { main: `${reps[set * 2]} ${exercise.sides[0].toLowerCase()}`, sub: `then ${reps[set * 2 + 1]} ${exercise.sides[1].toLowerCase()}` };
  }
  if (exercise.kind === 'maxsets') return { main: 'Max reps', sub: target.open ? '' : `Goal: ${repsTotal(reps)} in total` };
  if (exercise.kind === 'climb') return { main: '1 rep, then 2, 3...', sub: target.open ? 'As many rounds as you can' : `Goal: ${reps[0]} ${reps[0] === 1 ? 'round' : 'rounds'}` };
  if (exercise.kind === 'range') return { main: `${target.low || reps[set]} to ${target.high} reps${exercise.unit || ''}`, sub: target.low ? target.load : '' };
  if (exercise.kind === 'band') return { main: '1 to 3 reps', sub: target.load };
  return { main: `${reps[set]} ${reps[set] === 1 ? 'rep' : 'reps'}`, sub: '' };
}

function stepCounter(step) {
  if (step.circuit) return `Round ${step.set + 1} of ${step.sets}`;
  const word = step.exercise.kind === 'emom' || step.exercise.roundLabel ? 'Round' : 'Set';
  return `${word} ${step.set + 1} of ${step.sets}`;
}

// Which numbers in the draft belong to a step: supersets keep two per set
function stepSlots(step) {
  const { exercise, set } = step;
  if (exercise.kind === 'fixed') return [];
  if (exercise.kind === 'superset') return [{ index: set * 2, label: exercise.sides[0] }, { index: set * 2 + 1, label: exercise.sides[1] }];
  return [{ index: set, label: exercise.kind === 'climb' ? 'Rounds finished' : 'Reps done' }];
}

function workoutContext() {
  const plan = activePlan();
  const week = currentWeek();
  const targets = runPlan(plan, testState.logs)[week - 1].targets;
  return { plan, week, targets, steps: workoutSteps(plan, player.day, targets, week) };
}

// One looping repetition, shown for every exercise until each has its own: add `video` and `poster` to it in the plan
const DEFAULT_EXERCISE_VIDEO = { video: 'media/pull-up.mp4', poster: 'media/pull-up.jpg' };

function playerMedia(exercise) {
  const video = exercise.video || DEFAULT_EXERCISE_VIDEO.video;
  const poster = exercise.video ? exercise.poster || '' : DEFAULT_EXERCISE_VIDEO.poster;
  // Muted and playsinline let phones start it by themselves and keep it inside the page
  return `<video src="${esc(video)}"${poster ? ` poster="${esc(poster)}"` : ''} autoplay muted loop playsinline preload="auto" aria-label="${esc(exercise.name)} demonstration"></video>`;
}

// The exercise name, with Abs or Legs above it so those blocks read apart from the main workout
function playerName(exercise) {
  return `${exercise.block ? `<div class="player-block">${esc(exercise.block)}</div>` : ''}<div class="player-name">${esc(exercise.name)}</div>`;
}

function topBar(step) {
  return `<div class="player-top">
    <span class="player-where">Day ${player.day} · Exercise ${step.position + 1} of ${step.count}</span>
    <span class="total-clock" id="total-clock" aria-label="Total workout time">0:00</span>
    <button type="button" class="player-exit" data-workout="exit">Exit</button>
  </div>`;
}

function adjustBlock(step, title = 'Reps you did') {
  const slots = stepSlots(step);
  if (!slots.length) return '';
  const entry = draft.ex[step.exercise.id];
  return `<div class="player-adjust">
    <div class="adjust-title">${esc(step.exercise.kind === 'climb' ? 'Rounds you finished' : title)}</div>
    <div class="adjust-row">${slots.map((slot) => `<div class="adjust-slot">
      ${slots.length > 1 ? `<div class="adjust-label">${esc(slot.label)}</div>` : ''}
      <div class="stepper">
        <button type="button" class="step" data-workout="adjust" data-ex="${step.exercise.id}" data-set="${slot.index}" data-change="-1" aria-label="One rep less">&minus;</button>
        <output class="set-input adjust-value" id="adjust-${step.exercise.id}-${slot.index}">${entry.actual[slot.index]}</output>
        <button type="button" class="step" data-workout="adjust" data-ex="${step.exercise.id}" data-set="${slot.index}" data-change="1" aria-label="One rep more">+</button>
      </div>
    </div>`).join('')}</div>
    <div class="adjust-hint">${{ maxsets: 'Set it to the reps you really did.', range: 'Set it to the reps you really did.', climb: 'Change it if it is not right.' }[step.exercise.kind] || 'Leave it if you hit the target.'}</div>
  </div>`;
}

// Any exercise whose rest is written as "every N sec" or "every N minutes" runs on a clock: an EMOM, or
// muscle ups every 2 minutes. Rounds then change by themselves, so the plan decides this, not the exercise name.
// "Skip manually" leaves this many seconds before the next round, so there is time to get ready
const SKIP_LEAVES = 3;
// Seconds between pressing Start and round 1, to get into position
const GET_READY = 3;

function intervalSeconds(step) {
  return step.circuit || step.exercise.kind === 'climb' ? 0 : restWindow(step.exercise.rest).every || 0;
}

// Seconds of hold or timed work in a set. `holds` gives every set its own time.
function holdSeconds(exercise, set) {
  return (exercise.holds ? exercise.holds[set] : exercise.hold) || 0;
}

// The first and last step of the clock-driven block the current step belongs to
function intervalBlock(steps, index) {
  let first = index;
  let last = index;
  while (first > 0 && steps[first - 1].exercise === steps[index].exercise) first -= 1;
  while (last < steps.length - 1 && steps[last + 1].exercise === steps[index].exercise) last += 1;
  return { first, last, every: intervalSeconds(steps[index]) };
}

function intervalScreen(context, step) {
  const target = context.targets[step.exercise.id];
  const block = intervalBlock(context.steps, player.index);
  const rounds = block.last - block.first + 1;
  const goal = stepTarget(step, target);
  if (!player.interval) {
    return `${topBar(step)}
      ${playerName(step.exercise)}
      <div class="player-media">${playerMedia(step.exercise)}</div>
      <div class="player-main">
        <div class="player-count">${rounds} rounds, a new round every ${esc(clock(block.every))}</div>
        <div class="player-target">${esc(goal.main)}</div>
        ${goal.sub ? `<div class="player-sub">${esc(goal.sub)}</div>` : ''}
        <div class="player-meta">The clock runs by itself. ${step.exercise.timedWork ? 'Work until the timer ends, rest' : step.exercise.hold ? 'Hold until the hold timer ends, rest' : 'Do your reps, rest'} for what is left of the round.</div>
      </div>
      <button type="button" class="btn-primary player-button" data-workout="interval-start">Start ${step.exercise.kind === 'emom' ? 'EMOM' : 'the clock'}</button>`;
  }
  const round = player.index - block.first;
  const next = round < rounds - 1 ? stepTarget(context.steps[player.index + 1], target).main : '';
  return `${topBar(step)}
    ${playerName(step.exercise)}
    <div class="player-media player-media-small">${playerMedia(step.exercise)}</div>
    <div class="player-main">
      <div class="player-count">Round ${round + 1} of ${rounds}</div>
      <div class="player-target">${esc(goal.main)}</div>
      ${goal.sub ? `<div class="player-sub">${esc(goal.sub)}</div>` : ''}
      ${holdSeconds(step.exercise, round) ? '<div class="hold-clock" id="interval-hold" role="timer"></div>' : ''}
      <div class="player-meta">${next ? `Next round: ${esc(next)}` : 'Last round'}</div>
    </div>
    <div class="interval-clock-block">
      <div class="rest-label" id="interval-label">${next ? 'Next round in' : 'Finished in'}</div>
      <div class="rest-clock" id="interval-clock">${clock(block.every)}</div>
      <div class="interval-bar" aria-hidden="true"><span id="interval-fill"></span></div>
      <button type="button" class="btn-outline skip-button" id="interval-skip" data-workout="skip">Skip manually</button>
    </div>
    ${round > 0 ? adjustBlock(context.steps[player.index - 1], 'Reps you did last round') : ''}`;
}

// Ladder: 1 rep, then 2, 3... A new round starts by itself until the athlete can't finish one and taps End
function climbScreen(step, target) {
  const every = restWindow(step.exercise.rest).every;
  const goal = stepTarget(step, target);
  if (!player.climb) {
    return `${topBar(step)}
      ${playerName(step.exercise)}
      <div class="player-media">${playerMedia(step.exercise)}</div>
      <div class="player-main">
        <div class="player-count">A new round every ${esc(clock(every))}</div>
        <div class="player-target">${esc(goal.main)}</div>
        <div class="player-sub">${esc(goal.sub)}</div>
        <div class="player-meta">Every round adds 1 rep. When you can't finish a round in time, tap End ladder.</div>
      </div>
      <button type="button" class="btn-primary player-button" data-workout="climb-start">Start ladder</button>`;
  }
  return `${topBar(step)}
    ${playerName(step.exercise)}
    <div class="player-media player-media-small">${playerMedia(step.exercise)}</div>
    <div class="player-main">
      <div class="player-count" id="climb-round">Round 1</div>
      <div class="player-target" id="climb-reps">1 rep</div>
      <div class="player-sub">${esc(goal.sub)}</div>
    </div>
    <div class="interval-clock-block">
      <div class="rest-label" id="climb-label">Get into position. Starts in</div>
      <div class="rest-clock" id="climb-clock">${GET_READY}</div>
      <div class="interval-bar" aria-hidden="true"><span id="climb-fill"></span></div>
    </div>
    <button type="button" class="btn-outline player-button" data-workout="climb-end" id="climb-end" disabled>End ladder</button>`;
}

function updateClimbClock(now) {
  const climb = player.climb;
  const big = document.getElementById('climb-clock');
  if (!big) return;
  const fill = document.getElementById('climb-fill');
  if (now < climb.startedAt) {
    const wait = Math.ceil((climb.startedAt - now) / 1000);
    if (climb.lastTick !== `ready-${wait}`) { climb.lastTick = `ready-${wait}`; countdownBeep(); }
    big.textContent = String(wait);
    return;
  }
  const seconds = (now - climb.startedAt) / 1000;
  const round = Math.floor(seconds / climb.every) + 1;
  const left = climb.every - (seconds % climb.every);
  if (climb.round !== round) {
    climb.round = round;
    roundStartBeep();
    saveTestState();
  }
  document.getElementById('climb-round').textContent = `Round ${round}`;
  document.getElementById('climb-reps').textContent = `${round} ${round === 1 ? 'rep' : 'reps'}`;
  document.getElementById('climb-label').textContent = 'Next round in';
  document.getElementById('climb-end').disabled = false;
  const tick = Math.ceil(left);
  if (tick <= 3 && climb.lastTick !== `${round}-${tick}`) { climb.lastTick = `${round}-${tick}`; countdownBeep(); }
  big.textContent = clock(left);
  fill.style.width = `${(1 - left / climb.every) * 100}%`;
}

function workScreen(step, target) {
  const goal = stepTarget(step, target);
  const meta = [step.exercise.tempo && 'Tempo ' + step.exercise.tempo, !['band', 'range'].includes(step.exercise.kind) && target && target.load].filter(Boolean).join(' · ');
  const label = step.after ? (step.circuit || step.exercise.kind === 'emom' || step.exercise.roundLabel ? 'Round done' : 'Set done') : 'Last set done';
  // A hold gets a timer instead of reps: it counts down and moves on by itself
  const hold = step.exercise.hold;
  let action = `<button type="button" class="btn-primary player-button" data-workout="done">${label}</button>`;
  if (hold && !player.holdAt) action = `<button type="button" class="btn-primary player-button" data-workout="hold">Start ${hold} sec ${step.exercise.timedWork ? 'work' : 'hold'}</button>`;
  return `${topBar(step)}
    ${playerName(step.exercise)}
    <div class="player-media">${playerMedia(step.exercise)}</div>
    <div class="player-main">
      <div class="player-count">${esc(stepCounter(step))}</div>
      <div class="player-target">${esc(goal.main)}</div>
      ${goal.sub ? `<div class="player-sub">${esc(goal.sub)}</div>` : ''}
      ${hold && player.holdAt ? `<div class="hold-clock" id="hold-clock" role="timer">${clock(hold)}</div>` : ''}
      ${meta ? `<div class="player-meta">${esc(meta)}</div>` : ''}
    </div>
    ${action}`;
}

function nextLine(next, targets) {
  const goal = stepTarget(next, targets[next.exercise.id]);
  const change = next.position !== player.lastPosition && !next.circuit ? 'Next exercise: ' : 'Next: ';
  return `${change}${next.exercise.name} · ${stepCounter(next)} · ${goal.main}${goal.sub ? ' ' + goal.sub : ''}`;
}

function restScreen(step, next, targets) {
  const rest = player.rest;
  const restRule = rest.every
    ? `Rounds start every ${restText(rest).replace('every ', '')}`
    : `Rest ${restText(rest)}`;
  return `${topBar(step)}
    <div class="player-rest">
      <div class="rest-label" id="rest-label">${esc(rest.label || 'Rest')}</div>
      <div class="rest-clock" id="rest-clock">0:00</div>
      <div class="rest-status" id="rest-status"></div>
      <div class="rest-window">${esc(restRule)}</div>
    </div>
    ${adjustBlock(step)}
    <div class="player-next">${esc(nextLine(next, targets))}</div>
    <div class="rest-warning" id="rest-warning" role="status"></div>
    <button type="button" class="player-button go-button" id="rest-go" data-workout="next">
      ${!rest.every && rest.max > rest.min ? `<span class="go-zone" style="left:${(rest.min / rest.max) * 100}%" aria-hidden="true"></span>` : ''}
      <span class="go-fill" id="go-fill"></span>
      ${!rest.every && rest.min && rest.max > rest.min ? `<span class="go-mark" style="left:${(rest.min / rest.max) * 100}%" aria-hidden="true"></span>` : ''}
      <span class="go-label" id="go-label">Start</span>
    </button>`;
}

function lastSetScreen(step) {
  return `${topBar(step)}
    <div class="player-rest">
      <div class="rest-label">Last set done</div>
      <div class="rest-clock">${clock((Date.now() - player.startedAt) / 1000)}</div>
      <div class="rest-status">Total workout time</div>
    </div>
    ${adjustBlock(step)}
    <button type="button" class="btn-primary player-button" data-workout="finish">Finish workout</button>`;
}

function checkRow(key, name, question, max, low, high) {
  const value = player.check[key];
  let buttons = '';
  for (let n = 1; n <= max; n += 1) {
    buttons += `<button type="button" class="checkin-button${n === value ? ' active' : ''}" aria-pressed="${n === value}" data-workout="check" data-key="${key}" data-value="${n}">${n}</button>`;
  }
  return `<div role="group" aria-label="${esc(question)} 1 is ${low}, ${max} is ${high}"><div class="checkin-label title-icon">${icon(name, 20)}${esc(question)}</div><div class="checkin-row">${buttons}</div><div class="checkin-ends" aria-hidden="true"><span>${low}</span><span>${high}</span></div></div>`;
}

function reviewScreen(context) {
  const done = player.check.effort && player.check.energy && player.check.sleep;
  const adaptive = context.plan.exercises.filter((exercise) => exercise.day === player.day && exercise.kind !== 'fixed' && !exercise.noEasy && inWeek(exercise, context.week));
  return `<div class="player-review">
    <div>
      <h2 class="text-2xl font-bold">Workout complete</h2>
      <p class="player-count mt-1">Total time ${clock((player.finishedAt - player.startedAt) / 1000)}</p>
    </div>
    ${checkRow('effort', 'flame', 'How hard was it?', 10, 'very easy', 'maximum')}
    ${checkRow('energy', 'bolt', 'Your energy today', 5, 'very low', 'very high')}
    ${checkRow('sleep', 'moon', 'Sleep last night', 5, 'very bad', 'very good')}
    <div${adaptive.length ? '' : ' hidden'}>
      <div class="checkin-label title-icon">${icon('check', 20)}Anything too easy? Tap it</div>
      <div class="easy-chips">${adaptive.map((exercise) => `<button type="button" class="easy-chip${draft.ex[exercise.id].tooEasy ? ' active' : ''}" aria-pressed="${!!draft.ex[exercise.id].tooEasy}" data-workout="easy" data-ex="${exercise.id}">${esc(exercise.name)}</button>`).join('')}</div>
    </div>
    <button type="button" class="btn-primary player-button" data-workout="save"${done ? '' : ' disabled'}>${done ? 'Save workout' : 'Rate all 3 to save'}</button>
  </div>`;
}

function exitPrompt() {
  return `<div class="player-confirm" role="dialog" aria-label="Leave the workout?">
    <div class="card grid gap-3">
      <h2 class="text-xl font-bold">Leave the workout?</h2>
      <p class="text-gray-600">Your progress is kept. You can resume from Day ${player.day}.</p>
      <button type="button" class="btn-primary" data-workout="stay">Keep going</button>
      <button type="button" class="btn-outline" data-workout="leave">Leave for now</button>
    </div>
  </div>`;
}

function playerScreen() {
  const context = workoutContext();
  const step = context.steps[player.index];
  let body;
  if (player.phase === 'review') body = reviewScreen(context);
  else if (player.phase === 'last') body = lastSetScreen(step);
  else if (player.phase === 'rest') body = restScreen(step, context.steps[player.index + 1], context.targets);
  else if (step.exercise.kind === 'climb') body = climbScreen(step, context.targets[step.exercise.id]);
  else if (intervalSeconds(step)) body = intervalScreen(context, step);
  else body = workScreen(step, context.targets[step.exercise.id]);
  return `<div class="player${player.phase === 'review' ? ' player-scroll' : ''}">${body}${player.confirmExit ? exitPrompt() : ''}</div>`;
}

function beep(frequency = 880, seconds = 0.3, vibrate = 250) {
  try {
    if (playerAudio) {
      if (playerAudio.state !== 'running') playerAudio.resume();
      const tone = playerAudio.createOscillator();
      const volume = playerAudio.createGain();
      const now = playerAudio.currentTime;
      // Louder than before, with a quick fade out so it does not click
      tone.type = 'square';
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.35, now);
      volume.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      tone.connect(volume);
      volume.connect(playerAudio.destination);
      tone.start(now);
      tone.stop(now + seconds);
    }
    if (navigator.vibrate) navigator.vibrate(vibrate);
  } catch (error) { /* Sound and vibration are extras */ }
}

// Round clocks: a short low tick for each of the last 3 seconds, then a longer, higher tone when the round starts
function countdownBeep() { beep(660, 0.12, 80); }
function roundStartBeep() { beep(1320, 0.5, 400); }

async function keepScreenOn() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') playerWakeLock = await navigator.wakeLock.request('screen');
  } catch (error) { /* Not every browser allows it */ }
}

function letScreenSleep() {
  try { if (playerWakeLock) playerWakeLock.release(); } catch (error) { /* Already released */ }
  playerWakeLock = null;
}

function updatePlayerClock() {
  if (!player || player.paused) return;
  const now = Date.now();
  const total = document.getElementById('total-clock');
  if (total) total.textContent = clock(((player.finishedAt || now) - player.startedAt) / 1000);
  // The round clock only drives the steps of its own block; anywhere else it is switched off
  const block = player.interval;
  if (block && (player.phase !== 'work' || player.index < block.first || player.index > block.last)) player.interval = null;
  if (player.interval) {
    updateIntervalClock(now);
    return;
  }
  if (player.phase === 'work' && player.climb) {
    updateClimbClock(now);
    return;
  }
  if (player.phase === 'work' && player.holdAt) {
    const steps = workoutContext().steps;
    const hold = steps[player.index].exercise.hold || 0;
    const left = hold - (now - player.holdAt) / 1000;
    if (left <= 0) {
      player.holdAt = null;
      beep();
      stepDone(steps[player.index]);
      return;
    }
    const holdClock = document.getElementById('hold-clock');
    if (holdClock) holdClock.textContent = clock(left);
    return;
  }
  if (player.phase !== 'rest') return;
  const rest = player.rest;
  const label = document.getElementById('rest-label');
  const big = document.getElementById('rest-clock');
  const status = document.getElementById('rest-status');
  const fill = document.getElementById('go-fill');
  const goLabel = document.getElementById('go-label');
  if (!big) return;
  const panel = big.closest('.player-rest');

  if (rest.every) {
    const remaining = rest.every - (now - player.roundAt) / 1000;
    if (remaining <= 0) {
      beep();
      advance();
      return;
    }
    label.textContent = 'Next round starts in';
    big.textContent = clock(remaining);
    status.textContent = 'It starts by itself, or start now';
    fill.style.width = `${Math.min(100, (1 - remaining / rest.every) * 100)}%`;
    fill.classList.add('is-ready');
    goLabel.textContent = 'Start now';
    return;
  }

  // The Start button fills up: red until the minimum rest, green until the maximum, then the next set starts by itself
  const elapsed = (now - player.phaseAt) / 1000;
  if (elapsed >= rest.max) {
    beep();
    advance();
    return;
  }
  const warning = document.getElementById('rest-warning');
  fill.style.width = `${Math.min(100, (elapsed / rest.max) * 100)}%`;
  // Starting early is always allowed; before the minimum the first tap only warns
  if (elapsed < rest.min) {
    big.textContent = clock(rest.min - elapsed);
    status.textContent = 'Keep resting until the minimum';
    panel.dataset.state = 'resting';
    fill.classList.remove('is-ready');
    goLabel.textContent = player.earlyWarned ? 'Start anyway' : 'Start';
    warning.textContent = player.earlyWarned ? `Too soon: ${clock(rest.min - elapsed)} until the minimum rest` : '';
    return;
  }
  if (!player.beeped && rest.min > 0) { player.beeped = true; beep(); }
  fill.classList.add('is-ready');
  goLabel.textContent = 'Start';
  warning.textContent = '';
  big.textContent = clock(rest.max - elapsed);
  status.textContent = 'Ready. Starts by itself when the bar is full';
  panel.dataset.state = 'ready';
}

// Moves through clock-driven rounds without any taps, then on to the rest before the next exercise
function updateIntervalClock(now) {
  const block = player.interval;
  const rounds = block.last - block.first + 1;
  const label = document.getElementById('interval-label');
  const big = document.getElementById('interval-clock');
  const fill = document.getElementById('interval-fill');
  const skip = document.getElementById('interval-skip');
  // Get ready: the clock starts 3 seconds after the tap, with a tick each second
  if (now < block.startedAt) {
    const wait = Math.ceil((block.startedAt - now) / 1000);
    if (block.lastTick !== `ready-${wait}`) {
      block.lastTick = `ready-${wait}`;
      countdownBeep();
    }
    if (label) label.textContent = 'Get into position. Starts in';
    if (big) big.textContent = String(wait);
    if (fill) fill.style.width = '0%';
    if (skip) skip.disabled = true;
    return;
  }
  if (!block.started) {
    block.started = true;
    roundStartBeep();
    if (label) label.textContent = rounds > 1 ? 'Next round in' : 'Finished in';
  }
  const seconds = Math.max(0, (now - block.startedAt) / 1000);
  const round = Math.floor(seconds / block.every);
  if (round >= rounds) {
    const steps = workoutContext().steps;
    const last = steps[block.last];
    player.index = block.last;
    player.lastPosition = last.position;
    player.interval = null;
    player.beeped = false;
    player.earlyWarned = false;
    if (last.after) {
      player.phase = 'rest';
      player.rest = last.after;
      player.phaseAt = block.startedAt + rounds * block.every * 1000;
    } else {
      player.phase = 'last';
    }
    beep();
    saveTestState();
    renderPlayer();
    return;
  }
  if (block.first + round !== player.index) {
    player.index = block.first + round;
    roundStartBeep();
    saveTestState();
    renderPlayer();
    return;
  }
  const left = block.every - (seconds % block.every);
  // A hold counts down at the start of each round, then the rest of the round is rest
  const hold = block.holds ? block.holds[round] : block.hold;
  if (hold) {
    const into = seconds % block.every;
    const holdClock = document.getElementById('interval-hold');
    if (holdClock) holdClock.textContent = into < hold ? `${block.timedWork ? 'Work' : 'Hold'} ${clock(hold - into)}` : block.timedWork ? 'Time! Rest' : 'Hold done, rest';
    if (into >= hold && block.holdBeep !== round) {
      block.holdBeep = round;
      beep();
    }
  }
  // Ticks at 3, 2 and 1 seconds left, once each, before every new round and before the end of the last one
  const tick = Math.ceil(left);
  if (tick <= 3 && block.lastTick !== `${round}-${tick}`) {
    block.lastTick = `${round}-${tick}`;
    countdownBeep();
  }
  if (skip) skip.disabled = left <= SKIP_LEAVES + 0.5;
  if (big) big.textContent = clock(left);
  if (fill) fill.style.width = `${(1 - left / block.every) * 100}%`;
}

function renderPlayer() {
  document.documentElement.classList.add('workout-open');
  testApp.innerHTML = playerScreen();
  updatePlayerClock();
  if (!playerTick) playerTick = setInterval(updatePlayerClock, 250);
}

function closePlayer() {
  document.documentElement.classList.remove('workout-open');
  clearInterval(playerTick);
  playerTick = null;
  letScreenSleep();
}

// Phones only allow sound after a tap, and pause it again when the screen locks or the app changes.
// So every tap in the workout switches sound on, including Resume after a reload.
function unlockAudio() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio && !playerAudio) {
      playerAudio = new Audio();
      // A silent blip inside the tap is what lets iPhones play the later beeps
      const blip = playerAudio.createBuffer(1, 1, 22050);
      const source = playerAudio.createBufferSource();
      source.buffer = blip;
      source.connect(playerAudio.destination);
      source.start(0);
    }
    if (playerAudio && playerAudio.state !== 'running') playerAudio.resume();
  } catch (error) { /* No sound */ }
}

function startWorkout(day) {
  unlockAudio();
  const now = Date.now();
  player = { day, week: currentWeek(), index: 0, phase: 'work', startedAt: now, phaseAt: now, roundAt: now, check: {} };
  keepScreenOn();
  saveTestState();
  renderPlayer();
}

function advance() {
  const now = Date.now();
  player.index += 1;
  player.interval = null;
  player.holdAt = null;
  player.phase = 'work';
  player.phaseAt = now;
  player.roundAt = now;
  player.beeped = false;
  player.earlyWarned = false;
  saveTestState();
  renderPlayer();
}

// A set is finished: rest next, or the end of the workout
function stepDone(step) {
  player.lastPosition = step.position;
  if (!step.after) {
    player.phase = 'last';
  } else {
    player.phase = 'rest';
    player.rest = step.after;
    player.roundAt = player.phaseAt;
    player.phaseAt = Date.now();
  }
  saveTestState();
  renderPlayer();
}

// Handles every button inside the workout. Returns true when it used the click.
function handleWorkoutClick(button) {
  const action = button.dataset.workout;
  if (!action) return false;
  unlockAudio();
  if (action === 'start') {
    startWorkout(Number(button.dataset.day));
    return true;
  }
  if (action === 'resume') {
    player.paused = false;
    // A paused EMOM continues from the same point in its round
    if (player.interval && player.interval.pausedAt) {
      player.interval.startedAt += Date.now() - player.interval.pausedAt;
      player.interval.pausedAt = null;
    }
    if (player.climb && player.climb.pausedAt) {
      player.climb.startedAt += Date.now() - player.climb.pausedAt;
      player.climb.pausedAt = null;
    }
    keepScreenOn();
    saveTestState();
    renderPlayer();
    return true;
  }
  if (action === 'restart') {
    // Starts the day again with every set back on its target
    const day = Number(button.dataset.day);
    const plan = activePlan();
    const week = currentWeek();
    const targets = runPlan(plan, testState.logs)[week - 1].targets;
    plan.exercises.forEach((exercise) => {
      if (exercise.day !== day || exercise.kind === 'fixed' || !inWeek(exercise, week)) return;
      draft.ex[exercise.id] = { actual: fillActual(exercise, targets[exercise.id], week, 'hit'), tooEasy: false };
    });
    startWorkout(day);
    return true;
  }
  if (!player) return true;
  const context = workoutContext();
  const step = context.steps[player.index];

  if (action === 'done') {
    player.holdAt = null;
    stepDone(step);
  } else if (action === 'hold') {
    player.holdAt = Date.now();
    beep();
    saveTestState();
    renderPlayer();
  } else if (action === 'climb-start') {
    player.climb = { every: restWindow(step.exercise.rest).every, startedAt: Date.now() + GET_READY * 1000, round: 0 };
    saveTestState();
    renderPlayer();
  } else if (action === 'climb-end' && player.climb) {
    // The round in progress was not finished
    draft.ex[step.exercise.id].actual[0] = Math.max(0, (player.climb.round || 1) - 1);
    player.climb = null;
    beep();
    stepDone(step);
  } else if (action === 'interval-start') {
    const block = intervalBlock(context.steps, player.index);
    player.index = block.first;
    player.interval = { first: block.first, last: block.last, every: block.every, hold: step.exercise.hold || 0, holds: step.exercise.holds, timedWork: step.exercise.timedWork, startedAt: Date.now() + GET_READY * 1000 };
    saveTestState();
    renderPlayer();
  } else if (action === 'skip' && player.interval) {
    // Moves the round clock forward so only the last 3 seconds of this round's rest are left
    const block = player.interval;
    const seconds = Math.max(0, (Date.now() - block.startedAt) / 1000);
    const left = block.every - (seconds % block.every);
    if (left > SKIP_LEAVES) block.startedAt -= (left - SKIP_LEAVES) * 1000;
    saveTestState();
    updatePlayerClock();
  } else if (action === 'next') {
    const rest = player.rest || {};
    const early = player.phase === 'rest' && !rest.every && (Date.now() - player.phaseAt) / 1000 < rest.min;
    if (early && !player.earlyWarned) {
      player.earlyWarned = true;
      updatePlayerClock();
    } else {
      advance();
    }
  } else if (action === 'adjust') {
    const entry = draft.ex[button.dataset.ex];
    const set = Number(button.dataset.set);
    entry.actual[set] = Math.max(0, (Number(entry.actual[set]) || 0) + Number(button.dataset.change));
    document.getElementById(`adjust-${button.dataset.ex}-${set}`).textContent = entry.actual[set];
    saveTestState();
  } else if (action === 'finish') {
    player.phase = 'review';
    player.finishedAt = Date.now();
    saveTestState();
    renderPlayer();
  } else if (action === 'check') {
    player.check[button.dataset.key] = Number(button.dataset.value);
    renderPlayer();
  } else if (action === 'easy') {
    const entry = draft.ex[button.dataset.ex];
    entry.tooEasy = !entry.tooEasy;
    renderPlayer();
  } else if (action === 'save') {
    const day = player.day;
    // Date and length are kept for the progress screen and to know when today's workout is done
    draft.days[day] = {
      energy: player.check.energy,
      sleep: player.check.sleep,
      effort: player.check.effort,
      date: todayText(),
      minutes: Math.max(1, Math.round((player.finishedAt - player.startedAt) / 60000))
    };
    draft.daysDone = Object.assign({}, draft.daysDone, { [day]: true });
    player = null;
    closePlayer();
    // Back to the start menu after every saved workout
    testState.tab = 'home';
    if (CHALLENGE.days.every((n) => draft.daysDone[n])) {
      finishWeek();
    } else {
      lastMessage = `Day ${day} saved. Great work!`;
      draft.activeDay = CHALLENGE.days.find((n) => !draft.daysDone[n]);
      saveTestState();
      render();
      window.scrollTo({ top: 0 });
    }
  } else if (action === 'exit') {
    player.confirmExit = true;
    renderPlayer();
  } else if (action === 'stay') {
    player.confirmExit = false;
    renderPlayer();
  } else if (action === 'leave') {
    player.confirmExit = false;
    player.paused = true;
    // A hold left halfway starts again from its button
    player.holdAt = null;
    if (player.interval) player.interval.pausedAt = Date.now();
    if (player.climb) player.climb.pausedAt = Date.now();
    closePlayer();
    saveTestState();
    render();
  }
  return true;
}

document.addEventListener('visibilitychange', () => {
  if (player && !player.paused && document.visibilityState === 'visible') {
    keepScreenOn();
    // Back from a locked screen or another app: switch sound on again where the phone allows it
    try { if (playerAudio && playerAudio.state !== 'running') playerAudio.resume(); } catch (error) { /* No sound */ }
    updatePlayerClock();
  }
});
