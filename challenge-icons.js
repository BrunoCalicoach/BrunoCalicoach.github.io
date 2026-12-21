// Line icons for the challenge app, drawn on a 24 x 24 grid. Loaded first, before the other app scripts.
const ICON_SHAPES = {
  // Exercises
  pull: '<path d="M2 22V3h20v19"/><circle class="head" cx="12" cy="6.800" r="1.900"/><path d="M6.500 3L9 11h6l2.500-8M12 11v5.500M9.800 21.500l2.200-5 2.200 5"/>',
  dip: '<path d="M2 12.5h5M17 12.5h5M4 12.5V22M20 12.5V22"/><circle class="head" cx="12" cy="4.2" r="2"/><path d="M6 12.5l1.5-4L12 8l4.5.5 1.5 4M12 8v7l-2 4M12 15l2.5 3.5"/>',
  push: '<path d="M2 20h20"/><circle class="head" cx="20" cy="8.5" r="2"/><path d="M17 11L3 19M16 11.6V20"/>',
  row: '<path d="M2 21h20M10 4h12M15 4v8"/><circle class="head" cx="19.500" cy="9.500" r="1.900"/><path d="M17 11L3 18.500"/>',
  squat: '<path d="M4 21.500h16"/><circle class="head" cx="12.500" cy="4" r="2"/><path d="M11.500 7L8 13.500h7L13 21M11 8.500l7.500 1.500"/>',
  abs: '<path d="M3 3h18M9.500 3v13H20"/><circle class="head" cx="13.500" cy="7.800" r="1.900"/>',
  // Everything else
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  plan: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.500h6V4M8.500 12.500l2.200 2.200 4.500-4.500"/>',
  progress: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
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

function icon(name, size = 24) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICON_SHAPES[name]}</svg>`;
}

// The icon on its coloured square, used at the start of a line
function iconTile(name, size = 28) {
  return `<span class="icon-tile">${icon(name, size)}</span>`;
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
