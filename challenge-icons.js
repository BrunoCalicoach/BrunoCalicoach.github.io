// Line icons for the challenge app, drawn on a 24 x 24 grid. Loaded first, before the other app scripts.
// Exercise figures: a solid body with thinner equipment. A limb is a thick line with round ends.
const limb = (d, width) => `<path d="${d}" stroke-width="${width}"/>`;
const head = (x, y) => `<circle class="head" cx="${x}" cy="${y}" r="2.1"/>`;

// Pull-up seen from the front, chin over the bar
const PULL_FRAME = limb('M2.500 5V22M21.500 5V22', 1.7) + limb('M2.500 6.500h19', 1.1);
const PULL_BODY = head(12, 3.7) + limb('M12 9v4.500', 4.4) + limb('M10.700 13v5M13.300 13v5', 1.9);
const PULL_ARMS = ['M10.800 8.600L7.300 9.900L7.300 6.200', 'M13.200 8.600L16.700 9.900L16.700 6.200'];
const PULL_ARMS_HANGING = ['M10.800 12.400L8.600 9.600L7.300 6.200', 'M13.200 12.400L15.400 9.600L16.700 6.200'];

const PROGRESS_LINE = 'M3 17l6-6 4 4 8-8';
const CALENDAR = '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>';
const CALENDAR_CHECK = 'M8.700 14.800l2.300 2.300 4.300-4.300';

const ICON_SHAPES = {
  // Exercises
  pull: PULL_FRAME + PULL_BODY + PULL_ARMS.map((d) => limb(d, 2)).join(''),
  dip: limb('M2 13.500h20M4 13.500V22M20 13.500V22', 1.3) + head(15.6, 3.6) + limb('M14.300 8.300L13.300 14', 3.6) + limb('M13.800 7.800L8.500 8.400L8.800 12.700', 2) + limb('M13.200 14.500L14.200 18.300L9.600 20', 2.1),
  push: limb('M2 21h20', 1.3) + head(20.2, 8.6) + limb('M16.200 12L10 15', 3.4) + limb('M10 15.200L3.500 18.700', 2.2) + limb('M16.300 12.500V19.500', 2),
  row: limb('M2 21.500h20', 1.3) + limb('M10 3.500h12', 1.7) + head(20, 9.4) + limb('M16 11.800L10 14.800', 3.4) + limb('M10 15L3.500 18.600', 2.2) + limb('M15.700 11.500V4', 2),
  squat: limb('M3 21.700h18', 1.3) + head(12.8, 3.9) + limb('M11.500 8.500L8.800 13', 3.4) + limb('M9 13.700L15 14.200L13.300 20', 2.2) + limb('M11.800 8.300L18.500 9.600', 1.9),
  abs: limb('M3 2.800h18', 1.5) + limb('M9.500 9V3', 2) + head(13.4, 7) + limb('M9.700 9.500V14.500', 3.4) + limb('M10 15.500H20.500', 2.3),
  // Everything else
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  plan: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.500h6V4M8.500 12.500l2.200 2.200 4.500-4.500"/>',
  progress: `<path d="${PROGRESS_LINE}M15 7h6v6"/>`,
  calendar: CALENDAR,
  calendarCheck: `${CALENDAR}<path d="${CALENDAR_CHECK}"/>`,
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  moon: '<path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>',
  bolt: '<path d="M13 2.500L5 13.500h6l-1 8 8-11h-6l1-8z"/>',
  flame: '<path d="M12 21a6.500 6.500 0 0 0 6.500-6.500c0-4-3-5.500-4-11.500-3 1.500-4.500 4-4.500 6.500-1-.5-1.500-1.500-1.700-2.500C6.500 9 5.500 11.500 5.500 14.500A6.500 6.500 0 0 0 12 21z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500c0 3 1.500 4.500 3.700 4.800M16 6h3.500c0 3-1.500 4.500-3.700 4.800M12 14v4M8.500 20.500h7"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.800v.1"/>',
  next: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>'
};

function icon(name, size = 24, shapes = ICON_SHAPES[name]) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${shapes}</svg>`;
}

/* ---------- Icons that move once and stop in their normal position ---------- */

// Holds the first value for `wait` seconds, then moves to the last one and stays there.
// Built into the drawing itself (SMIL), so it also works in Safari, where CSS cannot reshape a path.
function motion(tag, attributes, from, to, wait, seconds) {
  const total = wait + seconds;
  return `<${tag} ${attributes} values="${from};${from};${to}" keyTimes="0;${(wait / total).toFixed(3)};1" calcMode="spline" keySplines="0 0 1 1;.45 0 .2 1" dur="${total}s" fill="freeze"/>`;
}

// A line that draws itself
function drawnLine(d, wait, seconds) {
  return `<path d="${d}" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="0">${motion('animate', 'attributeName="stroke-dashoffset"', '1.1', '0', wait, seconds)}</path>`;
}

const MOVING_ICONS = {
  // From a dead hang up to the bar
  pull: () => PULL_FRAME
    + `<g>${PULL_BODY}${motion('animateTransform', 'attributeName="transform" type="translate"', '0 3.800', '0 0', 0.5, 0.9)}</g>`
    + PULL_ARMS.map((d, n) => `<path d="${d}" stroke-width="2">${motion('animate', 'attributeName="d"', PULL_ARMS_HANGING[n], d, 0.5, 0.9)}</path>`).join(''),
  calendarCheck: () => CALENDAR + drawnLine(CALENDAR_CHECK, 1.7, 0.4),
  // The arrow head travels along the line while the line draws behind it
  progress: () => drawnLine(PROGRESS_LINE, 0.9, 1)
    + `<path d="M-4.240 -4.240L0 0L-4.240 4.240" opacity="0"><set attributeName="opacity" to="1" begin="0.95s" fill="freeze"/><animateMotion path="${PROGRESS_LINE}" rotate="auto" keyPoints="0;0;1" keyTimes="0;${(0.9 / 1.9).toFixed(3)};1" calcMode="spline" keySplines="0 0 1 1;.45 0 .2 1" dur="1.9s" fill="freeze"/></path>`
};

function movingIcon(name, size) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return still ? icon(name, size) : icon(name, size, MOVING_ICONS[name]());
}

// The icon on its coloured square, used at the start of a line
function iconTile(name, size = 28, moving = false) {
  return `<span class="icon-tile">${moving && MOVING_ICONS[name] ? movingIcon(name, size) : icon(name, size)}</span>`;
}

// The exercise named first decides, so "Push ups + Rows superset" shows a push-up
function exerciseIcon(exercise) {
  if (exercise.block === 'Abs') return 'abs';
  if (exercise.block === 'Legs') return 'squat';
  const name = exercise.name.toLowerCase();
  const found = [['pull', /pull|chin/], ['dip', /dip/], ['push', /push/], ['row', /row/], ['squat', /squat|lunge|sit/]]
    .map(([key, words]) => [key, name.search(words)])
    .filter(([, at]) => at >= 0)
    .sort((a, b) => a[1] - b[1]);
  return found.length ? found[0][0] : 'target';
}
