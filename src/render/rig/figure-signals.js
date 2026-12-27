import { pose, mixSpecs, ELBOWS_BACK, ELBOWS_OUT } from "./figure-moves.js";
import { outFinger, standing } from "./figure-life.js";

/**
 * The umpire's signals and everyone's reactions, `t` seconds in, as specs for rig/figure-poses.js. Each starts from
 * standing and goes back to it, so any of them can be cut in on or walked away from.
 */

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const wave = (t, period) => Math.sin((t / period) * Math.PI * 2);
/** Up by `a` s, held, and down again from `b` to `c`. */
const held = (t, a, b, c) => smooth(0, a, t) * (1 - smooth(b, c, t));
const over = (t, signal, a, b, c) => mixSpecs(standing(t, "front"), signal, held(t, a, b, c));
const LOOSE = [0, -1, 0, 0.2];

/** Four: his arm swept to and fro across his chest. */
export function signalFour(t) {
  const sweep = -Math.cos(((t - 0.25) / 0.62) * Math.PI * 2);
  const on = smooth(0.2, 0.4, t);
  const across = 0.32 + 0.44 * sweep * on;
  return over(
    t,
    pose({
      pelvis: [0.01 * sweep, 1, 0],
      shoulders: 9 * sweep * on,
      look: [-6 * sweep * on, 0],
      hands: [
        [-0.25, 0.83, 0.05],
        [across, 1.2 + 0.05 * Math.abs(sweep), 0.46 - 0.1 * Math.abs(sweep)],
      ],
      elbows: [ELBOWS_BACK[0], [0.6, -0.25, 0.1]],
      fingers: [LOOSE, [0.9 * sweep, 0, 0.8, 0.3]],
    }),
    0.3,
    2.1,
    2.6,
  );
}

/** Six: both arms straight up. */
export function signalSix(t) {
  const lift = 0.02 * wave(t, 1.7);
  return over(
    t,
    pose({
      pelvis: [0, 1.01, 0],
      pitch: 0,
      look: [0, -7],
      hands: [
        [-0.27, 2.2 + lift, 0.08],
        [0.27, 2.2 + lift, 0.08],
      ],
      elbows: ELBOWS_OUT,
      fingers: [
        [-0.55, 0.8, 0.2, 0.7],
        [0.55, 0.8, 0.2, 0.7],
      ],
    }),
    0.5,
    2.1,
    2.7,
  );
}

/** Wide: both arms straight out to the sides. No ball: just the one. */
const out = (t, arms) =>
  over(
    t,
    pose({
      hands: [arms > 1 ? [-0.92, 1.5, 0.05] : [-0.25, 0.83, 0.05], [0.92, 1.5, 0.05]],
      elbows: [arms > 1 ? ELBOWS_OUT[0] : ELBOWS_BACK[0], ELBOWS_OUT[1]],
      fingers: [
        [-1, 0, 0, arms > 1 ? 0.6 : 0.2],
        [1, 0, 0, 0.6],
      ],
    }),
    0.32,
    1.7,
    2.2,
  );
export const signalWide = (t) => out(t, 2);
export const signalNoBall = (t) => out(t, 1);

/** Byes: an open hand up. Leg byes: tapping a raised knee. */
export function signalBye(t) {
  return over(
    t,
    pose({
      hands: [
        [-0.25, 0.83, 0.05],
        [0.3, 2.18, 0.1],
      ],
      elbows: [ELBOWS_BACK[0], ELBOWS_OUT[1]],
      fingers: [LOOSE, [0.55, 0.8, 0.2, 0.7]],
    }),
    0.4,
    1.8,
    2.3,
  );
}
export function signalLegBye(t) {
  const tap = Math.max(0, wave(t - 0.4, 0.42)) * smooth(0.35, 0.5, t);
  return over(
    t,
    pose({
      pelvis: [-0.08, 0.99, 0],
      pitch: 9,
      look: [0, 8],
      feet: [
        [-0.12, 0, 0],
        [0.13, 0.36, 0.2],
      ],
      toes: [0, 14],
      hands: [
        [-0.28, 0.86, 0.02],
        [0.17, 0.94 + 0.13 * tap, 0.4],
      ],
    }),
    0.4,
    1.8,
    2.3,
  );
}

/** Clapping a team-mate, a little unevenly, as people do. */
export function applaud(t) {
  const clap = 0.5 - 0.5 * Math.cos((t / 0.36) * Math.PI * 2);
  const on = smooth(0, 0.4, t);
  const apart = 0.03 + 0.13 * clap;
  const spec = standing(t);
  return mixSpecs(
    spec,
    pose({
      ...spec,
      pitch: 5,
      hands: [
        [-apart, 1.24 - 0.02 * clap, 0.34],
        [apart, 1.26 + 0.03 * clap, 0.34],
      ],
      elbows: [
        [-0.45, -0.5, 0.05],
        [0.45, -0.5, 0.05],
      ],
      fingers: [
        [0.2, 1, 0.5, 0.6],
        [-0.2, 1, 0.5, 0.6],
      ],
    }),
    on,
  );
}

/** He should have had that: hands on his head, bending, then hands to hips and a shake of the head. */
export function rueful(t) {
  const up = smooth(0, 0.5, t) * (1 - smooth(1.7, 2.3, t));
  const hips = standing(t, "hips");
  const shake = 14 * wave(t, 0.9) * smooth(2, 2.4, t) * (1 - smooth(3.4, 4, t));
  const waiting = { ...hips, look: [hips.look[0] + shake, hips.look[1] + 12 * (1 - smooth(3.4, 4.2, t))] };
  const holding = pose({
    pelvis: [0, 0.95, -0.03],
    pitch: 14 + 9 * smooth(0.4, 1.1, t),
    look: [0, 16],
    hands: [
      [-0.13, 1.76, 0.16],
      [0.13, 1.76, 0.16],
    ],
    elbows: [
      [-0.6, 0.12, 0.12],
      [0.6, 0.12, 0.12],
    ],
    fingers: [
      [0.6, 0.6, -0.3, 0.5],
      [-0.6, 0.6, -0.3, 0.5],
    ],
  });
  return mixSpecs(waiting, holding, up);
}

/** In the ring round whoever got him: arms across the next men's shoulders, all bouncing together. */
export function huddle(t) {
  const beat = Math.sin(((t * 1.9) % 1) * Math.PI);
  const hop = 0.1 * beat;
  const sink = 0.06 * (1 - beat);
  return pose({
    pelvis: [0, 0.95 + hop - sink, 0.04],
    pitch: 13 + 60 * sink,
    look: [8 * wave(t, 2.3), -4],
    feet: [
      [-0.19, hop * 0.9, 0],
      [0.19, hop, 0],
    ],
    toes: [240 * hop, 240 * hop],
    hands: [
      [-0.62, 1.46 + hop, 0.2],
      [0.62, 1.46 + hop, 0.2],
    ],
    elbows: ELBOWS_OUT,
    fingers: [
      [-0.6, -0.2, 0.6, 0.5],
      [0.6, -0.2, 0.6, 0.5],
    ],
  });
}
/** Running over to them: a run's spec with his arms coming up and out. */
export const joining = (spec) => ({
  ...spec,
  look: [spec.look[0], -6],
  hands: spec.hands.map(([r, up, fwd], i) => [(i ? 1 : -1) * 0.56 + r * 0.2, 1.52 + (up - 1) * 0.25, fwd * 0.4 + 0.12]),
  elbows: ELBOWS_OUT,
});

/** Out: a look back at the stumps, his head going down, then tucking the bat under his arm to go. */
export function dismissed(t) {
  const down = smooth(0.35, 1.0, t);
  const back = smooth(0, 0.3, t) * (1 - down);
  const spec = standing(t);
  return {
    ...spec,
    pelvis: [spec.pelvis[0], spec.pelvis[1] - 0.03 * down, 0],
    shoulders: spec.shoulders + 26 * back,
    pitch: 3 + 11 * down,
    look: [58 * back + 5 * wave(t, 1.6) * down, 16 * back + 30 * down],
    hands: [
      [-0.24, 0.8, 0.12],
      [0.24, 0.84 - 0.02 * down, 0.14],
    ],
    bat: [0.05, -1, 0.3 - 0.15 * down],
  };
}

/** Yorked: his legs go from under him, down on his haunches over his bat, till he gets up and goes as anyone out does. */
export function crumpled(t) {
  const down = smooth(-0.1, 0.32, t) * (1 - smooth(1.5, 2.2, t));
  const sag = 0.015 * wave(t, 1.9);
  const spec = { bat: [0.02, -1, 0.12], ...dismissed(Math.max(0, t - 1.6)) };
  const squat = pose({
    pelvis: [0, 0.42 + sag, -0.12],
    hips: -6,
    shoulders: 10,
    pitch: 46,
    curl: 14,
    look: [0, 34],
    feet: [
      [-0.2, 0, 0.1],
      [0.18, 0, -0.08],
    ],
    toes: [0, 24],
    hands: [
      [-0.04, 0.8 + sag, 0.44],
      [0.04, 0.73 + sag, 0.45],
    ],
    elbows: ELBOWS_OUT,
    bat: [0.03, -1, 0.1],
  });
  return { ...mixSpecs(spec, squat, down) };
}

/** Fifty or a hundred: the helmet end of the bat up to the crowd, turning to all sides of the ground. */
export function raiseBat(t) {
  const up = smooth(0, 0.55, t);
  const spec = standing(t);
  const round = 26 * wave(t, 4.4);
  const pump = 0.04 * wave(t, 1.1);
  return {
    ...mixSpecs(
      { bat: [0, -1, 0.18], ...spec },
      {
        ...spec,
        shoulders: round,
        pitch: -2,
        look: [round * 0.4, -10],
        hands: [
          [-0.3, 2.08 + pump, 0.16],
          [0.42, 1.24 + pump, 0.18],
        ],
        elbows: ELBOWS_OUT,
        bat: [-0.12, 1, 0.12],
      },
      up,
    ),
  };
}

/** The non-striker waiting: his weight on his bat, its toe on the turf, one foot crossed in front of the other. */
export function leaning(t) {
  const shift = wave(t, 7);
  const breath = 0.006 * wave(t, 3.4);
  return pose({
    pelvis: [-0.05 + 0.012 * shift, 0.985, 0],
    hips: -4,
    shoulders: -8 + 2 * shift,
    pitch: 6,
    roll: -5,
    hipRoll: 4,
    look: [8 + 6 * wave(t, 11), 0],
    feet: [
      [-0.13, 0.03, 0.12],
      [0.04, 0, 0.02],
    ],
    toes: [12, 0],
    hands: [
      [-0.36, 0.93 + breath, 0.16],
      [0.2, 1.06 + breath, 0.06],
    ],
    elbows: [ELBOWS_BACK[0], [0.6, 0.02, -0.3]],
    bat: [-0.03, -1, 0.06],
  });
}

/** Going to the third umpire: a television drawn in the air with both hands, out from the top and down the sides, twice. */
export function signalTvBox(t) {
  const once = (((t - 0.35) % 0.75) + 0.75) % 0.75;
  const across = smooth(0, 0.28, once) * (1 - smooth(0.62, 0.75, once));
  const down = smooth(0.28, 0.6, once) * (1 - smooth(0.62, 0.75, once));
  const hand = (side) => [side * (0.07 + 0.24 * across), 1.52 - 0.34 * down, 0.42];
  return over(t, pose({ hands: [hand(-1), hand(1)], elbows: ELBOWS_OUT }), 0.3, 1.9, 2.3);
}

/** Taking his decision back: his arms crossed, each hand to the other shoulder. */
export function signalCrossArms(t) {
  const beat = 0.015 * wave(t, 0.5);
  return over(
    t,
    pose({
      hands: [
        [0.15, 1.38 + beat, 0.2],
        [-0.15, 1.34 - beat, 0.25],
      ],
      elbows: ELBOWS_OUT,
    }),
    0.35,
    2,
    2.5,
  );
}

/** Taking back a not out: his arms crossed, then straight up into the finger. */
export const signalOverturned = (t) => mixSpecs(signalCrossArms(t), outFinger(t - 1), smooth(0.95, 1.35, t));
