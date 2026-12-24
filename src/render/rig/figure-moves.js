/**
 * The figures' standing pose and their moves with a phase (a throw, a dive, a catch) as keyframes, for
 * rig/figure-poses.js. Positions are [right, up, forward] metres for a reference-height player facing 0.
 */

export const STAND = {
  // Standing tall: knees soft, not sat into.
  pelvis: [0, 1.0, 0],
  hips: 0,
  shoulders: 0,
  pitch: 3,
  roll: 0,
  hipRoll: 0,
  feet: [
    [-0.15, 0, 0],
    [0.15, 0, 0],
  ],
  hands: [
    // A little bent, as arms hang: dead straight they'd look like a doll's.
    [-0.25, 0.83, 0.09],
    [0.25, 0.83, 0.09],
  ],
  // The finer parts (rig/skeleton.js): the head's turn and nod (degrees), each foot pointed past relaxed
  // (degrees), and where the fingers are drawn ([right, up, forward] and how strongly): hanging, they droop.
  look: [0, 0],
  toes: [0, 0],
  fingers: [
    [0, -1, 0, 0.2],
    [0, -1, 0, 0.2],
  ],
};

/** Elbows out a little and back, as arms hang or pump. */
export const ELBOWS_BACK = [
  [-0.25, -0.35, -0.4],
  [0.25, -0.35, -0.4],
];
/** Elbows out to the sides, for arms raised or reaching. */
export const ELBOWS_OUT = [
  [-0.5, -0.1, -0.1],
  [0.5, -0.1, -0.1],
];

/** Elbows bent up off the turf, stretched out flat. */
const ELBOWS_UP = [
  [-0.4, 0.35, 0],
  [0.4, 0.35, 0],
];

export const pose = (over) => ({ ...STAND, elbows: ELBOWS_BACK, ...over });

/** A right-hander's throw: side-on with the front arm at the target, the arm over the top, then through. */
export const THROW = [
  [
    0,
    pose({
      pelvis: [0, 0.92, 0],
      hips: 60,
      shoulders: 80,
      pitch: -6,
      // Arched back, eyes on the target over his front shoulder.
      curl: -8,
      look: [-70, 0],
      feet: [
        [-0.05, 0, 0.42],
        [0.1, 0, -0.32],
      ],
      hands: [
        [0, 1.45, 0.72],
        [0.15, 1.68, -0.62],
      ],
      elbows: [
        [0, -0.3, 0.2],
        [0.3, -0.2, -0.3],
      ],
    }),
  ],
  [
    // The arm comes up and over, the elbow leading above the shoulder.
    0.25,
    pose({
      pelvis: [0, 0.9, 0.04],
      hips: 35,
      shoulders: 30,
      pitch: 2,
      curl: -10,
      look: [-28, 0],
      feet: [
        [-0.08, 0, 0.48],
        [0.11, 0.02, -0.3],
      ],
      hands: [
        [-0.2, 1.2, 0.45],
        [0.32, 1.98, -0.12],
      ],
      elbows: [
        [-0.2, -0.3, 0],
        [0.35, 0.35, -0.2],
      ],
    }),
  ],
  [
    0.45,
    pose({
      pelvis: [0, 0.9, 0.08],
      hips: 5,
      shoulders: -15,
      pitch: 14,
      curl: 6,
      look: [12, 4],
      feet: [
        [-0.1, 0, 0.5],
        [0.12, 0.06, -0.25],
      ],
      hands: [
        [-0.28, 1.05, 0.12],
        [0.16, 1.72, 0.55],
      ],
      elbows: [
        [-0.4, -0.3, -0.3],
        [0.4, 0.3, 0],
      ],
    }),
  ],
  [
    1,
    pose({
      pelvis: [0, 0.86, 0.14],
      hips: -15,
      shoulders: -35,
      pitch: 30,
      curl: 14,
      look: [30, 8],
      feet: [
        [-0.1, 0, 0.5],
        [0.16, 0.18, 0.02],
      ],
      hands: [
        [-0.36, 1.0, -0.05],
        [-0.24, 0.85, 0.55],
      ],
    }),
  ],
];

/** A fielder's full-length dive to his right: pushing off, flat out in the air, down on the turf. */
export const DIVE = [
  [
    0,
    pose({
      pelvis: [0.1, 0.72, 0],
      pitch: 10,
      roll: -30,
      hipRoll: -15,
      feet: [
        [-0.25, 0, 0],
        [0.3, 0, 0],
      ],
      hands: [
        [0.25, 1.0, 0.25],
        [0.55, 1.05, 0.2],
      ],
      elbows: ELBOWS_OUT,
    }),
  ],
  [
    0.5,
    pose({
      pelvis: [0.45, 0.6, 0],
      pitch: 5,
      roll: -78,
      hipRoll: -70,
      // Toes pointed, fingers stretched for the ball.
      toes: [40, 40],
      fingers: [
        [1, 0, 0, 0.6],
        [1, 0, 0, 0.6],
      ],
      feet: [
        [-0.45, 0.35, 0],
        [-0.38, 0.5, 0.1],
      ],
      hands: [
        [1.45, 0.7, 0.12],
        [1.5, 0.78, 0.05],
      ],
      elbows: ELBOWS_UP,
    }),
  ],
  [
    1,
    pose({
      pelvis: [0.45, 0.22, 0],
      pitch: 5,
      roll: -84,
      hipRoll: -78,
      toes: [40, 40],
      fingers: [
        [1, 0, 0, 0.6],
        [1, 0, 0, 0.6],
      ],
      feet: [
        [-0.45, 0.04, 0],
        [-0.4, 0.14, 0.12],
      ],
      hands: [
        [1.42, 0.16, 0.14],
        [1.48, 0.22, 0.04],
      ],
      elbows: ELBOWS_UP,
    }),
  ],
];

/** Taking a catch: hands up together in front, giving with it into the chest. */
export const CATCH = [
  [
    0,
    pose({
      pelvis: [0, 0.95, 0],
      pitch: 6,
      // Fingers up, palms to the ball, watching it in.
      fingers: [
        [0, 1, 0.4, 0.7],
        [0, 1, 0.4, 0.7],
      ],
      look: [0, 5],
      hands: [
        [-0.07, 1.4, 0.5],
        [0.07, 1.4, 0.5],
      ],
      elbows: ELBOWS_OUT,
    }),
  ],
  [
    1,
    pose({
      pelvis: [0, 0.88, -0.03],
      pitch: 14,
      fingers: [
        [0, 1, 0.4, 0.7],
        [0, 1, 0.4, 0.7],
      ],
      look: [0, 22],
      feet: [
        [-0.17, 0, 0.05],
        [0.17, 0, -0.05],
      ],
      hands: [
        [-0.06, 1.12, 0.24],
        [0.06, 1.12, 0.24],
      ],
      elbows: ELBOWS_OUT,
    }),
  ],
];

/** Two specs mixed, `t` of the way from a to b. */
export function mixSpecs(a, b, t) {
  const mix = (x, y) => (Array.isArray(x) ? x.map((v, i) => mix(v, y[i])) : typeof x === "number" ? x + (y - x) * t : x);
  const out = {};
  for (const key of Object.keys(a)) out[key] = b[key] === undefined ? a[key] : mix(a[key], b[key]);
  return out;
}

/** A move's keyframes ([at, spec], ...) at `phase`, eased in and out of each. */
export function keyframes(frames, phase) {
  const p = Math.min(1, Math.max(0, phase));
  let i = 0;
  while (i < frames.length - 2 && p > frames[i + 1][0]) i++;
  const [a0, a] = frames[i];
  const [b0, b] = frames[i + 1];
  const t = Math.min(1, Math.max(0, (p - a0) / (b0 - a0)));
  return mixSpecs(a, b, t * t * (3 - 2 * t));
}
