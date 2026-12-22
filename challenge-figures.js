// Animated stick figures that show each exercise, used in the workouts, the tests and the Exercise Showcase.
// Every figure is one skeleton with fixed limb lengths. An exercise only says where the body is at time t (0 to 1),
// and elbows and knees are worked out from that. The movement is sampled into the drawing (SMIL), as in challenge-icons.js,
// so it also runs in Safari. Loaded after challenge-icons.js.
const FIGURES = (function () {
  const TORSO = 27;
  const BONE = 20;
  const ARM = 15;
  const NECK = 11;
  const FLOOR = 114;

  /* ---------- Movement helpers ---------- */

  const mix = (a, b, k) => (Array.isArray(a) ? a.map((n, i) => n + (b[i] - n) * k) : a + (b - a) * k);

  // Value at time t between [time, value] points, starting and stopping softly
  function at(t, points) {
    const next = points.findIndex(([time]) => time >= t);
    if (next <= 0) return points[next === 0 ? 0 : points.length - 1][1];
    const [t0, a] = points[next - 1];
    const [t1, b] = points[next];
    const k = (t - t0) / (t1 - t0);
    return mix(a, b, k * k * (3 - 2 * k));
  }

  // One repetition: 0 is the start, 1 the end of the movement
  const rep = (t) => at(t, [[0, 0], [0.08, 0], [0.42, 1], [0.55, 1], [0.94, 0], [1, 0]]);
  const breathe = (t) => 0.7 * Math.sin(t * Math.PI * 2);

  // Angle 0 points down, 90 forward (right), 180 up
  const polar = ([x, y], angle, length) => [x + length * Math.sin(angle * Math.PI / 180), y + length * Math.cos(angle * Math.PI / 180)];

  // Elbow or knee between two points. bend 1 or -1 picks the side it points to.
  function joint([ax, ay], [bx, by], bone, bend) {
    const vx = bx - ax;
    const vy = by - ay;
    const far = Math.max(0.01, Math.hypot(vx, vy));
    const out = Math.sqrt(Math.max(0, bone * bone - (far * far) / 4)) * bend;
    return [(ax + bx) / 2 + (vy / far) * out, (ay + by) / 2 - (vx / far) * out];
  }

  /* ---------- Drawing parts ---------- */

  const line = (points, width, look = 'body') => ({ look, width, d: points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') });
  const dot = ([x, y], r, look = 'body') => ({ look, r, x: x.toFixed(1), y: y.toFixed(1) });
  const floor = (from = 8, to = 112) => line([[from, FLOOR], [to, FLOOR]], 2.6, 'gear');
  const headFrom = (shoulder, hip, tilt = 0) => {
    const angle = Math.atan2(shoulder[0] - hip[0], shoulder[1] - hip[1]) * 180 / Math.PI;
    return dot(polar(shoulder, angle + tilt, NECK), 6.6);
  };
  const arm = (shoulder, hand, bend, look) => line([shoulder, joint(shoulder, hand, ARM, bend), hand], 6, look);
  const leg = (hip, foot, look, bend = 1) => line([hip, joint(hip, foot, BONE, bend), foot], 7, look);
  const trunk = (hip, shoulder) => line([hip, shoulder], 11);
  // A weight plate on a chain. `belt` is where the chain is fixed at the hips, `low` where its ends meet.
  const plate = (belt, low, chain) => [...belt.map((point) => line([point, low], 3, 'chain')), line([low, [low[0], low[1] + chain]], 3, 'chain'), dot([low[0], low[1] + chain + 7], 8, 'extra')];

  /* ---------- Standing, seen from the side ---------- */

  // The heel stays down and the knee only moves forward while the hip goes back and down
  function squatLeg(foot, depth, shin, thigh) {
    const knee = polar(foot, 180 - mix(4, shin, depth), BONE);
    return { knee, hip: polar(knee, 180 + mix(2, thigh, depth), BONE) };
  }

  function squatBody(depth, lift = 0, swing = 0) {
    const foot = [54, 109.5 - lift];
    const { knee, hip } = squatLeg(foot, depth, 30, 88);
    const shoulder = polar(hip, 180 - mix(3, 36, depth), TORSO);
    const hand = polar(shoulder, mix(mix(6, 90, depth), -25, swing), 28);
    return [line([hip, knee, foot], 7), trunk(hip, shoulder), headFrom(shoulder, hip, 8), line([shoulder, hand], 6)];
  }

  // With `hand` the athlete holds on to a post, otherwise the arms stay straight in front
  function pistolBody(depth, hand) {
    const foot = [50, 109.5];
    const { knee, hip } = squatLeg(foot, depth, 33, 98);
    const shoulder = polar(hip, 180 - mix(3, 34, depth), TORSO);
    return [
      line([hip, polar(hip, mix(24, 88, depth), 2 * BONE - 1)], 7, 'far'), line([hip, knee, foot], 7), trunk(hip, shoulder), headFrom(shoulder, hip, 8),
      hand ? arm(shoulder, hand, -1) : line([shoulder, polar(shoulder, mix(20, 90, depth), 28)], 6)
    ];
  }

  // Both feet at any place, for lunges. `near` and `off` are the feet, the lower the hip the deeper the lunge.
  function lungeBody(near, off, hipY) {
    const hip = [55, hipY];
    const shoulder = polar(hip, 177, TORSO);
    return [
      leg(hip, off, 'far'), leg(hip, near), trunk(hip, shoulder), headFrom(shoulder, hip),
      line([shoulder, polar(shoulder, -28, ARM), polar(polar(shoulder, -28, ARM), 60, ARM)], 6)
    ];
  }

  /* ---------- Straight body on the floor or under a bar ---------- */

  const LENGTH = TORSO + 2 * BONE;
  function plankTo(foot, shoulderY) {
    const rise = foot[1] - shoulderY;
    const shoulder = [foot[0] + Math.sqrt(LENGTH * LENGTH - rise * rise), shoulderY];
    return { shoulder, hip: mix(foot, shoulder, (2 * BONE) / LENGTH) };
  }

  function pushUp(k) {
    const foot = [14, 109.5];
    const { shoulder, hip } = plankTo(foot, mix(82, 102.5, k));
    return [floor(4, 116), line([foot, hip], 7), trunk(hip, shoulder), headFrom(shoulder, hip, 8), arm(shoulder, [77, 110], -1)];
  }

  function row(k) {
    const foot = [14, 109.5];
    const bar = [62, 58];
    const { shoulder, hip } = plankTo(foot, mix(82, 67, k));
    // The elbows end up behind the back, which a joint between shoulder and bar cannot show
    const elbow = mix([72, 70], [61, 80], k);
    return [floor(4, 116), line([bar, [62, FLOOR]], 2.6, 'gear'), line([foot, hip], 7), trunk(hip, shoulder), headFrom(shoulder, hip, 6), dot(bar, 4, 'gear'), line([shoulder, elbow, bar], 6)];
  }

  /* ---------- Dips, seen from the side ---------- */

  function dip(k, extra) {
    const rail = 66;
    const hand = [56, rail - 2];
    const shoulder = mix([58, 34.500], [64, 57], k);
    const hip = polar(shoulder, mix(-6, -24, k), TORSO);
    const knee = polar(hip, mix(8, 14, k), BONE);
    const foot = polar(knee, -78, BONE);
    // One bar behind the athlete, a little higher and further away, and one in front
    const parts = [floor(), line([[29, FLOOR], [29, rail - 6], [105, rail - 6], [105, FLOOR]], 2.4, 'gear-far')];
    if (extra === 'band') parts.push(line([[42, rail], knee, [72, rail]], 3, 'extra'));
    return parts.concat([line([hip, knee, foot], 7), trunk(hip, shoulder), headFrom(shoulder, hip, -8)], extra === 'weight' ? plate([[hip[0] - 5, hip[1] - 6], [hip[0] + 6, hip[1] - 4]], [hip[0] + 2, hip[1] + 2], 12) : [],
      line([[22, FLOOR], [22, rail], [98, rail], [98, FLOOR]], 2.8, 'gear'), arm(shoulder, hand, -1));
  }

  /* ---------- Hanging, seen from the front ---------- */

  const BAR = 18;
  // The posts come first and the bar after the body, so the athlete is behind the bar and faces us. The hands come last.
  const posts = (width = 120, floorY = FLOOR, top = 8) => [12, width - 12].map((x) => line([[x, floorY], [x, top]], 3, 'gear'));
  const barOver = (y = BAR, width = 120) => line([[12, y], [width - 12, y]], 2.8, 'gear');

  // grip is the distance of each hand from the middle. A narrow grip keeps the elbows in front of the body.
  function pullUp(k, grip, extra) {
    const y = mix(grip > 14 ? 45.500 : 47.500, 22.500, k);
    const parts = posts();
    parts.push(line([[56, y + TORSO], [56, y + 55]], 7), line([[64, y + TORSO], [64, y + 55]], 7), line([[60, y + 2], [60, y + TORSO - 2]], 15));
    parts.push(dot([60, y - NECK], 6.6), barOver());
    if (extra === 'handles') parts.push(dot([60 - grip, BAR], 3.6, 'gear'), dot([60 + grip, BAR], 3.6, 'gear'));
    // The band and the weight are in front of the whole body
    if (extra === 'band') parts.push(line([[60, BAR], [55, y + 57], [65, y + 57], [60, BAR]], 2.6, 'extra'));
    if (extra === 'weight') parts.push(...plate([[53, y + TORSO - 3], [67, y + TORSO - 3]], [60, y + TORSO + 4], 14));
    [-1, 1].forEach((side) => {
      const shoulder = [60 + side * 7, y];
      const hand = [60 + side * grip, BAR];
      const elbow = grip > 14 ? joint(shoulder, hand, ARM, -side) : mix([60 + side * (grip + 1.5), 33], [60 + side * (grip + 4), 36.500], k);
      parts.push(line([shoulder, elbow, hand], 6));
    });
    return parts;
  }

  // Knees up to one side, then the other
  function obliqueRaise(t) {
    const side = at(t, [[0, 0], [0.05, 0], [0.24, -1], [0.3, -1], [0.48, 0], [0.55, 0], [0.74, 1], [0.8, 1], [0.98, 0], [1, 0]]);
    const up = Math.abs(side);
    const hip = [60 - side * 2, 74 - up * 2];
    const parts = posts();
    [-1, 1].forEach((n) => {
      const top = [hip[0] + n * 4, hip[1]];
      const knee = mix([top[0], top[1] + BONE], [top[0] + side * 15, top[1] - 6 + (n === Math.sign(side) ? 0 : 6)], up);
      parts.push(line([top, knee, [knee[0] - side * 2, knee[1] + mix(18, 15, up)]], 7));
    });
    parts.push(line([[60, 49], [hip[0], hip[1] - 2]], 15), dot([60, 47.500 - NECK], 6.6), barOver());
    [-1, 1].forEach((n) => parts.push(line([[60 + n * 7, 47.500], [60 + n * 14, 33], [60 + n * 15, BAR]], 6)));
    return parts;
  }

  /* ---------- Hanging, seen from the side ---------- */

  // swing: how far the arms lean back. body: angle of the torso. thigh and shin: angles of the legs.
  function hang({ swing = 0, body = 0, thigh = 0, shin = 0 }) {
    const bar = [54, 14];
    const shoulder = polar(bar, -swing, 29);
    const hip = polar(shoulder, body, TORSO);
    const knee = polar(hip, thigh, BONE);
    const foot = polar(knee, shin, BONE);
    return [
      line([bar, [14, 14], [14, FLOOR]], 2.8, 'gear'), line([[6, FLOOR], [24, FLOOR]], 2.6, 'gear'),
      trunk(hip, shoulder), line([hip, knee, foot], 7), dot(polar(shoulder, 152, NECK), 6.6), dot(bar, 4, 'gear'), line([shoulder, bar], 6)
    ];
  }
  const LSIT = { swing: 6, body: 4, thigh: 90, shin: 90 };
  const TOES = { swing: 24, body: 62, thigh: 194, shin: 194 };
  const between = (a, b, k) => Object.fromEntries(Object.keys(b).map((key) => [key, mix(a[key] || 0, b[key], k)]));

  /* ---------- Muscle-up: from the hang, around the bar, to straight arms on top ---------- */

  // One curve from k 0 to 1: the shoulders go around the bar in an arch, the body leans back, then forward over the bar
  function muscleUp(k, band) {
    const bar = [98, 60];
    const turn = k * Math.PI;
    const shoulder = [bar[0] - 17 * Math.sin(turn) + 3 * k, bar[1] + 29 * Math.cos(turn)];
    const lean = Math.sin(2 * turn);
    const hip = polar(shoulder, 17 * lean - 10 * k, TORSO);
    const foot = polar(hip, 24 * lean - 10 * k, 2 * BONE);
    const parts = [line([bar, [34, 60], [34, 164]], 2.8, 'gear'), line([[24, 164], [46, 164]], 2.6, 'gear'), line([hip, foot], 7), trunk(hip, shoulder), headFrom(shoulder, hip, 6)];
    // In front of the body, behind the hands
    if (band) parts.push(line([bar, [foot[0] - 3.5, foot[1] + 1], [foot[0] + 3.5, foot[1] + 1], bar], 3, 'extra'));
    return parts.concat([dot(bar, 4, 'gear'), arm(shoulder, bar, -1)]);
  }
  // The same movement seen from the front. Leaning back or forward makes the body look a little shorter.
  function muscleUpFront(k) {
    const width = 150;
    const middle = width / 2;
    const barY = 52;
    const turn = k * Math.PI;
    const lean = Math.abs(Math.sin(2 * turn));
    const y = barY + 28.5 * Math.cos(turn);
    const hipY = y + TORSO * (1 - 0.14 * lean);
    const footY = hipY + 28 * (1 - 0.14 * lean);
    const parts = [...posts(width, 144, 40), line([[4, 144], [width - 4, 144]], 2.6, 'gear')];
    [-4, 4].forEach((x) => parts.push(line([[middle + x, hipY], [middle + x, footY]], 7)));
    parts.push(line([[middle, y + 2], [middle, hipY - 2]], 15), dot([middle, y - NECK * (k > 0.5 ? 1 - 0.2 * lean : 1)], 6.6), barOver(barY, width));
    [-1, 1].forEach((side) => {
      const hand = [middle + side * 16, barY];
      // The elbow goes around the hand: under the bar, a little out to the side, then above it, just after the shoulders
      const angle = (-17 + 214 * k ** 1.5) * Math.PI / 180;
      const elbow = [hand[0] + side * ARM * (1 - 0.4 * Math.sin(turn)) * Math.sin(angle), barY + ARM * Math.cos(angle)];
      parts.push(line([[middle + side * 7, y], elbow, hand], 6));
    });
    return parts;
  }
  const muscleRep = (t) => at(t, [[0, 0], [0.05, 0], [0.46, 1], [0.58, 1], [0.96, 0], [1, 0]]);

  /* ---------- The exercises ---------- */

  const lunge = (t, air) => {
    // Half of the time one leg is in front, then the other
    const front = at(t, air
      ? [[0, 1], [0.12, 1], [0.38, -1], [0.62, -1], [0.88, 1], [1, 1]]
      : [[0, 0], [0.04, 0], [0.2, 1], [0.3, 1], [0.46, 0], [0.54, 0], [0.7, -1], [0.8, -1], [0.96, 0], [1, 0]]);
    const open = Math.abs(front);
    const jump = air ? 9 * (1 - open) : 0;
    const foot = (n) => [55 + n * 19, 109 - (n < 0 ? 2 * open : 0) - jump];
    return [floor(), ...lungeBody(foot(front), foot(-front), mix(70 - jump, 88, open))];
  };

  const sideSquat = (t) => {
    const x = at(t, [[0, 0], [0.05, 0], [0.24, -1], [0.3, -1], [0.48, 0], [0.55, 0], [0.74, 1], [0.8, 1], [0.98, 0], [1, 0]]);
    const low = Math.abs(x);
    const hip = [60 + x * 14, mix(78, 93, low)];
    const y = hip[1] - TORSO;
    const parts = [floor()];
    [-1, 1].forEach((n) => { const foot = [60 + n * 23, 109.5]; parts.push(leg([hip[0] + n * 4, hip[1]], foot, 'body', n)); });
    parts.push(line([[hip[0], hip[1] - 2], [hip[0], y + 2]], 15), dot([hip[0], y - NECK], 6.6));
    [-1, 1].forEach((n) => parts.push(line([[hip[0] + n * 7, y], [hip[0] + n * 11, y + 13], [hip[0] + n * 1.5, y + 11]], 6)));
    return parts;
  };

  // seconds: one round of the movement. still: the moment shown when nothing moves.
  const list = {
    pullUp: { name: 'Pull-ups', group: 'Pull', video: 'ZxJQwLQlR8A', draw: (t) => pullUp(rep(t), 21) },
    bandPullUp: { name: 'Band-assisted pull-ups', group: 'Pull', video: 'nyukMKI-eAw', draw: (t) => pullUp(rep(t), 21, 'band') },
    weightedPullUp: { name: 'Weighted pull-ups', group: 'Pull', draw: (t) => pullUp(rep(t), 21, 'weight') },
    chinUp: { name: 'Chin-ups', group: 'Pull', video: '3LJL1SGJRgI', draw: (t) => pullUp(rep(t), 9) },
    neutralPullUp: { name: 'Neutral grip pull-ups', group: 'Pull', draw: (t) => pullUp(rep(t), 13, 'handles') },
    // Quickly up, slowly down
    negativePullUp: { name: 'Negative pull-ups', group: 'Pull', seconds: 5, still: 0.5, draw: (t) => pullUp(at(t, [[0, 0], [0.03, 0], [0.15, 1], [0.22, 1], [0.95, 0], [1, 0]]), 21).concat(line([[96, 44], [96, 74]], 3, 'extra'), line([[90, 67], [96, 74], [102, 67]], 3, 'extra')) },
    row: { name: 'Australian pull-ups (rows)', group: 'Pull', video: 'rZh7jaGAgZQ', draw: (t) => row(rep(t)) },
    chinRow: { name: 'Australian chin-ups', group: 'Pull', draw: (t) => row(rep(t)) },
    muscleUp: { name: 'Muscle-ups', group: 'Pull', seconds: 4.6, still: 0.5, box: 168, frames: 60, draw: (t) => muscleUp(muscleRep(t)) },
    // Only in the Exercise Showcase for now, for Bruno to compare with the side view
    muscleUpFront: { name: 'Muscle-ups (front view)', group: 'Pull', seconds: 4.6, still: 0.5, box: 150, frames: 60, draw: (t) => muscleUpFront(muscleRep(t)) },
    bandMuscleUp: { name: 'Band-assisted muscle-ups', group: 'Pull', seconds: 4.6, still: 0.5, box: 168, frames: 60, draw: (t) => muscleUp(muscleRep(t), true) },
    dip: { name: 'Dips', group: 'Push', video: 'vB0jOPge8s4', draw: (t) => dip(rep(t)) },
    bandDip: { name: 'Band-assisted dips', group: 'Push', draw: (t) => dip(rep(t), 'band') },
    weightedDip: { name: 'Weighted dips', group: 'Push', draw: (t) => dip(rep(t), 'weight') },
    pushUp: { name: 'Push-ups', group: 'Push', video: 'OmvQXUTFZv8', draw: (t) => pushUp(rep(t)) },
    squat: { name: 'Squats', group: 'Legs', draw: (t) => [floor(), ...squatBody(rep(t))] },
    jumpSquat: {
      name: 'Jump squats', group: 'Legs', seconds: 1.9, still: 0.3,
      draw: (t) => [floor(), ...squatBody(at(t, [[0, 0], [0.3, 1], [0.36, 1], [0.5, 0], [0.76, 0], [0.86, 0.35], [1, 0]]), at(t, [[0, 0], [0.48, 0], [0.62, 17], [0.76, 0], [1, 0]]), at(t, [[0, 0], [0.4, 0], [0.55, 1], [0.68, 1], [0.84, 0], [1, 0]]))]
    },
    splitSquat: { name: 'Alternating split squats', group: 'Legs', seconds: 4.4, still: 0.25, draw: (t) => lunge(t, false) },
    jumpLunge: { name: 'Jumping lunges', group: 'Legs', seconds: 2, still: 0, draw: (t) => lunge(t, true) },
    sideSquat: { name: 'Side squats', group: 'Legs', seconds: 4.4, still: 0.27, draw: sideSquat },
    pistol: { name: 'Pistol squats', group: 'Legs', seconds: 3.2, draw: (t) => [floor(), ...pistolBody(rep(t))] },
    supportedPistol: { name: 'Supported pistol squats', group: 'Legs', seconds: 3.2, video: 'lmlGqj43KZ4', draw: (t) => [floor(), line([[77, FLOOR], [77, 30]], 3, 'gear'), ...pistolBody(rep(t), [77, 59])] },
    wallSit: {
      name: 'Wall sit', group: 'Legs', seconds: 3.6,
      draw: (t) => { const y = 62 + breathe(t) * 0.5; return [floor(), line([[29, FLOOR], [29, 18]], 3, 'gear'), line([[38, 89], [58, 89], [58, 109]], 7), trunk([38, 89], [38, y]), dot([39, y - NECK], 6.6), line([[38, y], [42, y + 14], [55, y + 19]], 6)]; }
    },
    kneeRaise: { name: 'Knee raises', group: 'Abs', draw: (t) => hang(between({}, { swing: 5, body: 12, thigh: 108, shin: 8 }, rep(t))) },
    legRaise: { name: 'Leg raises', group: 'Abs', draw: (t) => hang(between({}, LSIT, rep(t))) },
    obliqueRaise: { name: 'Oblique knee raises', group: 'Abs', seconds: 3.8, still: 0.27, draw: obliqueRaise },
    toesToBar: { name: 'Toes to bar', group: 'Abs', seconds: 3, draw: (t) => hang(between({}, TOES, rep(t))) },
    lsitToesToBar: { name: 'L-sit to toes to bar', group: 'Abs', seconds: 3, draw: (t) => hang(between(LSIT, TOES, rep(t))) },
    lsit: { name: 'L-sit hold', group: 'Abs', seconds: 3.6, draw: (t) => hang(Object.assign({}, LSIT, { thigh: 90 + breathe(t), shin: 90 + breathe(t) })) },
    tuckedLsit: { name: 'Tucked L-sit hold', group: 'Abs', seconds: 3.6, draw: (t) => hang({ swing: 6, body: 4, thigh: 92 + breathe(t), shin: 0 }) }
  };

  /* ---------- From an exercise name to its figure ---------- */

  // The first match wins, so the special versions come before the plain ones
  const WORDS = [
    [/band.*muscle/, 'bandMuscleUp'], [/muscle/, 'muscleUp'],
    [/australian chin/, 'chinRow'], [/australian|\brows?\b/, 'row'],
    [/band.*(pull|chin)/, 'bandPullUp'], [/weighted (pull|chin)/, 'weightedPullUp'], [/negative/, 'negativePullUp'], [/neutral/, 'neutralPullUp'], [/chin/, 'chinUp'], [/pull/, 'pullUp'],
    [/band.*dip/, 'bandDip'], [/weighted dip/, 'weightedDip'], [/\bdips?\b/, 'dip'], [/push/, 'pushUp'],
    [/tucked/, 'tuckedLsit'], [/l-sit to toes/, 'lsitToesToBar'], [/toes to bar/, 'toesToBar'], [/l-sit raise|leg raise/, 'legRaise'], [/l-sit/, 'lsit'], [/oblique|side to side/, 'obliqueRaise'], [/knee raise/, 'kneeRaise'],
    [/supported pistol/, 'supportedPistol'], [/pistol/, 'pistol'], [/wall sit/, 'wallSit'], [/jumping lunge/, 'jumpLunge'], [/split squat|lunge/, 'splitSquat'], [/jump squat/, 'jumpSquat'], [/side squat/, 'sideSquat'], [/squat/, 'squat']
  ];

  function keyOf(name) {
    const found = WORDS.find(([words]) => words.test(name.toLowerCase()));
    return found ? found[1] : '';
  }

  // Supersets have a figure for each part. In Abs HIIT every round shows its own exercise.
  function keysOf(exercise, set = 0) {
    const round = exercise.holds && exercise.setParts && exercise.setParts[set];
    const names = round ? [round[0]] : exercise.sides || exercise.name.split(' + ');
    return names.map(keyOf).filter(Boolean);
  }

  /* ---------- Drawing a figure ---------- */

  function part(steps, seconds, moving, frameAt) {
    const first = steps[frameAt];
    const animate = (name, values) => (moving && new Set(values).size > 1
      ? `<animate attributeName="${name}" values="${values.join(';')}" dur="${seconds}s" repeatCount="indefinite"/>` : '');
    if (first.r) return `<circle class="fig-${first.look} fig-dot" cx="${first.x}" cy="${first.y}" r="${first.r}">${animate('cx', steps.map((s) => s.x))}${animate('cy', steps.map((s) => s.y))}</circle>`;
    return `<path class="fig-${first.look}" d="${first.d}" stroke-width="${first.width}">${animate('d', steps.map((s) => s.d))}</path>`;
  }

  function figure(key, moving = true) {
    const { name, draw, seconds = 2.8, still = 0.48, box = 120, frames: count = 30 } = list[key];
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frames = Array.from({ length: count + 1 }, (_, i) => draw(i / count));
    const show = moving && !calm;
    const parts = frames[0].map((_, i) => part(frames.map((drawn) => drawn[i]), seconds, show, show ? 0 : Math.round(still * count)));
    return `<svg class="figure" viewBox="0 0 ${box} ${box}" role="img" aria-label="${name}">${parts.join('')}</svg>`;
  }

  // One figure, or several next to each other with a plus in between
  function figureRow(exercise, set) {
    const keys = keysOf(exercise, set);
    return `<div class="figure-row" style="--figures:${Math.max(1, keys.length)}">${keys.map((key) => figure(key)).join('<span class="figure-plus" aria-hidden="true">+</span>')}</div>`;
  }

  return { list, keyOf, keysOf, figure, figureRow };
}());
