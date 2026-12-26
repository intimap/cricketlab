/** The strips tools/sheets/motion-sheet.html draws: `at(k)` is the figure `k` (0..1) of the way along one. */

const seconds = (pose, from, to, more = {}) => ({
  name: more.name ?? pose,
  ...more,
  at: (k) => ({ pose, phase: from + (to - from) * k, ...more }),
});

export const MOTION_ROWS = [
  seconds("walk", 0, 1),
  seconds("run", 0, 1),
  seconds("sprint", 0, 1),
  seconds("stand", 0, 9, { turn: 20 }),
  seconds("ready", 0, 2, { turn: 45 }),
  seconds("throw", 0, 1),
  seconds("flick", 0, 1),
  seconds("fieldDive", 0, 1, { turn: 0 }),
  seconds("getUp", 0, 1, { turn: 0 }),
  { name: "take", turn: 45, at: (k) => ({ pose: "take", rest: 0.1 + 2.2 * k }) },
  seconds("catch", 0, 1, { turn: 45 }),
  seconds("catch", 0, 1, { turn: 60, rest: 0.1, name: "pick up" }),
  seconds("breakStumps", 0, 1, { turn: 20 }),
  seconds("celebrate", 0, 0.66, { turn: 20 }),
  seconds("celebrate", 0, 0.66, { turn: 20, rest: 1, name: "punch" }),
  seconds("wicket", 0, 2.4, { turn: 45 }),
  seconds("appeal", 0, 2.4, { turn: 45 }),
  seconds("outFinger", 0, 1, { turn: 20, umpire: true }),
  ...["four", "six", "wide", "noBall", "bye", "legBye"].map((name) => seconds(name, 0, 2.4, { turn: 20, umpire: true })),
  seconds("keeper", 0, 3, { turn: 40, keeper: true }),
  seconds("applaud", 0, 1.2, { turn: 30 }),
  seconds("rueful", 0, 3, { turn: 30 }),
  seconds("huddle", 0, 0.53, { turn: 40 }),
  seconds("dismissed", 0, 1.6, { turn: 30, bat: true }),
  seconds("crumpled", 0, 2.4, { turn: 30, bat: true }),
  seconds("raiseBat", 0, 2.4, { turn: 20, bat: true }),
  seconds("leanOnBat", 0, 7, { turn: 30, bat: true }),
  seconds("run", 0, 1, { bat: true, name: "runner" }),
];
