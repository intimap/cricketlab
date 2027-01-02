import { pose, mixSpecs, ELBOWS_OUT, ELBOWS_BACK } from "./figure-moves.js";
import { walk } from "./figure-gait.js";
import { smooth, standing, wave } from "./figure-life.js";

/**
 * Going up for an LBW: the bowler spinning round on the umpire, the keeper and the close men with their arms up, and
 * what they all make of the answer. `t` is seconds since the ball hit the pad; `no` and `yes` since he said so.
 */

const OPEN = [0, 1, 0.2, 0.7];
/** Both arms thrown up, as the ball hits the pad. */
const SHOUT = pose({
  pelvis: [0, 0.88, 0.05],
  pitch: 4,
  curl: -7,
  look: [0, -10],
  feet: [
    [-0.24, 0, 0.12],
    [0.24, 0, -0.1],
  ],
  hands: [
    [-0.34, 2.0, 0.3],
    [0.34, 2.02, 0.3],
  ],
  elbows: ELBOWS_OUT,
  fingers: [OPEN, OPEN],
});
/** Low and leaning back, one open hand held out at the umpire. */
const DEMAND = pose({
  pelvis: [-0.03, 0.8, -0.06],
  shoulders: -16,
  pitch: -9,
  curl: -6,
  roll: -7,
  look: [8, -2],
  feet: [
    [-0.3, 0, 0.2],
    [0.3, 0, -0.22],
  ],
  hands: [
    [-0.5, 0.98, 0.14],
    [0.34, 1.7, 0.54],
  ],
  elbows: [ELBOWS_BACK[0], [0.4, -0.4, 0]],
  fingers: [
    [-0.3, -0.5, 0.4, 0.5],
    [0, 1, 0.15, 0.8],
  ],
});
/** What? Both palms turned up. */
const WHAT = pose({
  pelvis: [0, 0.97, 0.02],
  pitch: 7,
  look: [0, -8],
  feet: [
    [-0.2, 0, 0.06],
    [0.2, 0, -0.06],
  ],
  hands: [
    [-0.52, 1.12, 0.32],
    [0.52, 1.12, 0.32],
  ],
  elbows: ELBOWS_BACK,
  fingers: [
    [-0.5, 0.25, 0.7, 0.8],
    [0.5, 0.25, 0.7, 0.8],
  ],
});

/** With no answer, he's had enough of asking after this long (s). */
const ASKING = 3.4;

/** The bowler's appeal (facing the umpire once he's turned): arms up, then down low with a hand held out at him till he answers. */
export function appeal(t) {
  const demand = smooth(0.38, 0.85, t);
  const shake = smooth(0.2, 0.4, t) * (1 - smooth(ASKING - 0.4, ASKING, t)) * wave(t, 0.42);
  const calling = mixSpecs(SHOUT, DEMAND, demand);
  calling.pelvis = [calling.pelvis[0], calling.pelvis[1] + 0.02 * shake, calling.pelvis[2]];
  calling.hands = calling.hands.map(([r, y, f], i) => [r, y + 0.035 * shake, f + (i ? 0.05 : 0.01) * shake]);
  const up = mixSpecs(standing(t), calling, smooth(0, 0.3, t));
  return mixSpecs(up, standing(t, "hips"), smooth(ASKING, ASKING + 0.6, t));
}

/** When (s after the answer) he sets off back past the umpire, how fast (m/s), and his strides a second at that. */
export const TRUDGE = { from: 1.05, pace: 1.35, strides: 0.85 };

/** A change to the appeal once it's been turned down: palms up, then walking back (till `stop` s) staring at him (`turn` degrees round). */
export const refused =
  (no, turn = 0, stop = Infinity) =>
  (spec) => {
    const asking = mixSpecs(spec, WHAT, smooth(0, 0.35, no));
    if (no < TRUDGE.from) return asking;
    const gone = Math.min(no, stop) - TRUDGE.from;
    const going = walk(gone * TRUDGE.strides);
    // One hand still out at him for the first few steps.
    const hand = 1 - smooth(0.9, 1.6, gone);
    const walking = {
      ...going,
      look: [Math.max(-70, Math.min(70, turn)), -2],
      hands: going.hands.map((h, i) => (i ? h.map((v, j) => v + (WHAT.hands[1][j] - v) * hand) : h)),
    };
    const on = mixSpecs(asking, walking, smooth(0, 0.35, gone));
    return no > stop ? mixSpecs(on, standing(no, "hips"), smooth(0, 0.5, no - stop)) : on;
  };

/** A change to the appeal once he's given it: both fists shaken as he waits for the batter to go. */
export const given = (yes) => (spec) => {
  const pump = Math.max(0, wave(yes, 0.55));
  const roar = {
    pelvis: [0, 0.9 - 0.04 * pump, 0.03],
    pitch: 6 + 6 * pump,
    roll: 0,
    shoulders: 0,
    look: [0, -12],
    hands: [
      [-0.27, 1.56 - 0.24 * pump, 0.34],
      [0.27, 1.56 - 0.24 * pump, 0.34],
    ],
    elbows: [
      [-0.3, -0.6, 0],
      [0.3, -0.6, 0],
    ],
  };
  return mixSpecs(mixSpecs(spec, roar, smooth(0, 0.3, yes)), standing(yes, "hips"), smooth(2.2, 2.9, yes));
};

/** The ways the others go up: arms in a V; one finger up; arms up and leaping; the keeper's gloves. */
const WAYS_UP = [
  {
    hands: [
      [-0.46, 2.06, 0.14],
      [0.46, 2.06, 0.14],
    ],
  },
  {
    shoulders: -10,
    hands: [
      [-0.34, 1.28, 0.34],
      [0.2, 2.16, 0.22],
    ],
  },
  { hop: 0.2 },
  {
    hands: [
      [-0.3, 2.02, 0.32],
      [0.3, 2.04, 0.32],
    ],
    pelvis: [0, 0.94, 0.1],
  },
];
export const KEEPER_SHOUT = 3;
/** How long each keeps his arms up with no answer (s). */
const KEPT_UP = [2.6, 2, 3.1, 2.7];

/** One of the others going up, in one of those `ways`. */
export function shout(t, ways = 0) {
  const { hop = 0, ...own } = WAYS_UP[ways] ?? WAYS_UP[0];
  const bounce = Math.abs(wave(t, 0.95)) * (1 - smooth(1, 1.6, t));
  const spec = { ...SHOUT, pelvis: [0, 0.96, 0.04], ...own };
  const off = hop * bounce;
  const calling = {
    ...spec,
    pelvis: [spec.pelvis[0], spec.pelvis[1] + 0.015 * wave(t, 0.5) + off, spec.pelvis[2]],
    hands: spec.hands.map(([r, y, f]) => [r, y + 0.03 * wave(t, 0.5) + off, f]),
    feet: spec.feet.map(([r, y, f]) => [r, y + off, f]),
    toes: [150 * off, 150 * off],
  };
  const up = mixSpecs(standing(t), calling, smooth(0, 0.28, t));
  return mixSpecs(up, standing(t, "hips"), smooth(KEPT_UP[ways], KEPT_UP[ways] + 0.5, t));
}

/** The umpire having none of it, `t` seconds after: a small shake of the head, then his eyes off somewhere else. */
export function unmoved(t) {
  const still = standing(t, "front");
  const shake = 15 * wave(t, 0.62) * smooth(0.05, 0.3, t) * (1 - smooth(1, 1.35, t));
  const away = 42 * smooth(1.3, 1.9, t) * (1 - smooth(4.2, 5, t));
  return {
    ...still,
    look: [still.look[0] * 0.3 + shake + away, 3 - 7 * smooth(1.3, 1.9, t)],
    shoulders: still.shoulders + away * 0.2,
  };
}
