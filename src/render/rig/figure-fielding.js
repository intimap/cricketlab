import { pose, keyframes, mixSpecs, ELBOWS_BACK, ELBOWS_OUT } from "./figure-moves.js";

/**
 * A fielder at work, as specs for rig/figure-poses.js: going to the ball with his hands as it reaches him, wherever
 * it comes (off the turf, at his chest, over his head), bringing it in, throwing it, flicking it underarm, diving,
 * getting up again and breaking the stumps. When each happens is scenes/fielding-moves.js's business.
 */

/** Elbows down and a little out, as they are with both hands to the ball. */
const ELBOWS_DOWN = [
  [-0.35, -0.6, 0.05],
  [0.35, -0.6, 0.05],
];
/** Elbows bent up off the turf, stretched out flat. */
const ELBOWS_UP = [
  [-0.4, 0.35, 0],
  [0.4, 0.35, 0],
];
const both = (way) => [way, way];

/** Down to one off the turf: a long step to it, his back bent and his head over it. */
const LOW = pose({
  pelvis: [0.02, 0.56, -0.12],
  hips: 14,
  shoulders: 4,
  pitch: 62,
  curl: 20,
  look: [0, 4],
  feet: [
    [-0.2, 0, 0.3],
    [0.22, 0.05, -0.34],
  ],
  toes: [0, 34],
  hands: [
    [-0.07, 0.12, 0.46],
    [0.07, 0.12, 0.46],
  ],
  elbows: ELBOWS_DOWN,
  fingers: both([0, -0.8, 0.5, 0.7]),
});
const CHEST = pose({
  pelvis: [0, 0.9, -0.02],
  pitch: 13,
  look: [0, 6],
  feet: [
    [-0.21, 0, 0.09],
    [0.21, 0, -0.09],
  ],
  hands: [
    [-0.07, 1.3, 0.5],
    [0.07, 1.3, 0.5],
  ],
  elbows: ELBOWS_DOWN,
  fingers: both([0, 1, 0.4, 0.7]),
});
/** Stretching for one over his head, up on his toes. */
const HIGH = pose({
  pelvis: [0, 1.01, 0.02],
  pitch: -5,
  curl: -8,
  look: [0, -30],
  feet: [
    [-0.17, 0.05, 0.1],
    [0.17, 0.05, -0.1],
  ],
  toes: [34, 34],
  hands: [
    [-0.08, 2.2, 0.24],
    [0.08, 2.2, 0.24],
  ],
  elbows: ELBOWS_OUT,
  fingers: both([0, 1, -0.1, 0.6]),
});
/** One dropping on him at head height: hands cupped over his brow, fingers up and elbows wide, watching it in under them. */
const CUPPED = pose({
  pelvis: [0, 0.93, -0.02],
  pitch: -2,
  curl: -6,
  look: [0, -20],
  feet: [
    [-0.23, 0, 0.12],
    [0.23, 0, -0.12],
  ],
  hands: [
    [-0.075, 1.84, 0.27],
    [0.075, 1.84, 0.27],
  ],
  elbows: [
    [-0.7, -0.05, 0.1],
    [0.7, -0.05, 0.1],
  ],
  fingers: both([0, 1, -0.25, 0.8]),
});
const LOW_AT = 0.2;
const CHEST_AT = 1.3;
const BROW_AT = 1.84;
const HIGH_AT = 2.2;

/** Hands to a ball `height` m up as it reaches him. */
export function taking(height = CHEST_AT) {
  const h = Math.min(HIGH_AT, Math.max(LOW_AT, height));
  if (h <= CHEST_AT) {
    const k = (h - LOW_AT) / (CHEST_AT - LOW_AT);
    const spec = mixSpecs(LOW, CHEST, k * (2 - k) * 0.6 + k * 0.4);
    // His body's part of the way down; his hands are just where it is.
    return { ...spec, hands: spec.hands.map(([r, , fwd]) => [r, Math.max(0.1, h), fwd]) };
  }
  if (h <= BROW_AT) return mixSpecs(CHEST, CUPPED, (h - CHEST_AT) / (BROW_AT - CHEST_AT));
  return mixSpecs(CUPPED, HIGH, (h - BROW_AT) / (HIGH_AT - BROW_AT));
}

/** Got it: into his body, coming upright with the ball in his right hand, already looking up. */
const SECURE = pose({
  pelvis: [0, 0.92, -0.02],
  hips: 18,
  shoulders: 24,
  pitch: 8,
  look: [-22, 2],
  feet: [
    [-0.18, 0, 0.12],
    [0.2, 0, -0.14],
  ],
  hands: [
    [-0.02, 1.2, 0.24],
    [0.1, 1.2, 0.22],
  ],
  elbows: ELBOWS_DOWN,
  fingers: both([0, 0.7, 0.5, 0.4]),
});

/** Bringing it in, `k` (0..1) from the ball reaching his hands `height` m up: giving with it, then gathered. */
export function gathering(k, height = CHEST_AT) {
  const from = taking(height);
  const p = Math.min(1, Math.max(0, k));
  // His hands give a moment before the rest of him comes up.
  const give = Math.sin(Math.min(1, p / 0.45) * Math.PI) * 0.08;
  const t = Math.min(1, Math.max(0, (p - 0.12) / 0.88));
  const spec = mixSpecs(from, SECURE, t * t * (3 - 2 * t));
  // One taken above his eyes comes down past his face, not through it.
  const past = height > CHEST_AT + 0.2 ? 0.12 * Math.sin(Math.PI * t) : 0;
  return { ...spec, hands: spec.hands.map(([r, up, fwd]) => [r, up, fwd - give + past]) };
}
/** The old name for one at chest height. */
export const catching = (k) => gathering(k);

/** When in a throw (0..1) the ball goes. */
export const RELEASE = 0.45;

/** A right-hander's throw: turned side-on and stepping at the target, the arm coming over late and whipping through. */
const THROW = [
  [
    0,
    pose({
      pelvis: [0.02, 0.92, -0.1],
      hips: 52,
      shoulders: 66,
      pitch: -2,
      curl: -4,
      look: [-60, 0],
      feet: [
        [-0.08, 0.14, 0.14],
        [0.1, 0, -0.26],
      ],
      toes: [14, 0],
      hands: [
        [-0.1, 1.28, 0.34],
        [0.24, 1.16, -0.2],
      ],
      elbows: [
        [-0.3, -0.3, 0.2],
        [0.5, -0.02, -0.1],
      ],
    }),
  ],
  [
    // The front foot down and braced, the arm cocked behind him, his front arm out at the target.
    0.24,
    pose({
      pelvis: [0, 0.87, 0.04],
      hips: 46,
      shoulders: 82,
      pitch: -9,
      curl: -10,
      look: [-74, 0],
      feet: [
        [-0.09, 0, 0.54],
        [0.12, 0.03, -0.34],
      ],
      toes: [0, 24],
      hands: [
        [-0.04, 1.5, 0.7],
        [0.18, 1.62, -0.6],
      ],
      elbows: [
        [-0.2, -0.3, 0.2],
        [0.46, 0.05, -0.2],
      ],
    }),
  ],
  [
    // Hips through first, the elbow leading above the shoulder with the hand still behind it.
    0.36,
    pose({
      pelvis: [0, 0.87, 0.13],
      hips: 12,
      shoulders: 32,
      pitch: 0,
      curl: -11,
      look: [-30, 0],
      feet: [
        [-0.09, 0, 0.54],
        [0.12, 0.08, -0.32],
      ],
      toes: [0, 40],
      hands: [
        [-0.28, 1.24, 0.36],
        [0.4, 1.84, -0.2],
      ],
      elbows: [
        [-0.35, -0.3, 0],
        [0.4, 0.3, 0],
      ],
    }),
  ],
  [
    RELEASE,
    pose({
      pelvis: [0, 0.88, 0.2],
      hips: -8,
      shoulders: -18,
      pitch: 17,
      curl: 7,
      look: [14, 4],
      feet: [
        [-0.1, 0, 0.54],
        [0.13, 0.12, -0.24],
      ],
      toes: [0, 48],
      hands: [
        [-0.34, 1.02, 0.1],
        [0.18, 1.82, 0.58],
      ],
      elbows: [
        [-0.4, -0.3, -0.3],
        [0.4, 0.35, 0.1],
      ],
    }),
  ],
  [
    // The hand coming down in front, the arm still long.
    0.55,
    pose({
      pelvis: [0, 0.86, 0.25],
      hips: -17,
      shoulders: -34,
      pitch: 28,
      curl: 12,
      look: [28, 7],
      feet: [
        [-0.1, 0, 0.54],
        [0.16, 0.19, -0.04],
      ],
      toes: [0, 42],
      hands: [
        [-0.38, 1.02, 0.04],
        [0.02, 1.3, 0.86],
      ],
      elbows: [
        [-0.4, -0.25, -0.35],
        [0.45, 0.2, 0.2],
      ],
    }),
  ],
  [
    // The arm across him and his back leg coming through.
    0.66,
    pose({
      pelvis: [0, 0.84, 0.3],
      hips: -26,
      shoulders: -46,
      pitch: 38,
      curl: 17,
      look: [38, 10],
      feet: [
        [-0.1, 0, 0.54],
        [0.18, 0.2, 0.16],
      ],
      toes: [0, 34],
      hands: [
        [-0.4, 1.02, -0.02],
        [-0.26, 0.78, 0.6],
      ],
      elbows: [
        [-0.4, -0.2, -0.4],
        [0.45, 0.05, 0.25],
      ],
    }),
  ],
  [
    1,
    pose({
      pelvis: [0.03, 0.92, 0.42],
      hips: -10,
      shoulders: -14,
      pitch: 14,
      look: [12, 2],
      feet: [
        [-0.12, 0, 0.46],
        [0.18, 0, 0.62],
      ],
      hands: [
        [-0.3, 0.98, 0.36],
        [0.16, 0.96, 0.72],
      ],
      elbows: ELBOWS_BACK,
    }),
  ],
];
/** Close in, an underarm flick at the stumps: low, off his front foot, the hand going on after it. */
const FLICK = [
  [
    0,
    pose({
      pelvis: [0, 0.74, 0],
      hips: 16,
      shoulders: 24,
      pitch: 40,
      look: [-20, -10],
      feet: [
        [-0.16, 0, 0.3],
        [0.18, 0.02, -0.3],
      ],
      toes: [0, 24],
      hands: [
        [-0.2, 0.86, 0.46],
        [0.3, 0.6, -0.3],
      ],
    }),
  ],
  [
    RELEASE,
    pose({
      pelvis: [0, 0.76, 0.14],
      hips: 0,
      shoulders: -8,
      pitch: 40,
      look: [6, -12],
      feet: [
        [-0.16, 0, 0.38],
        [0.18, 0.08, -0.26],
      ],
      toes: [0, 44],
      hands: [
        [-0.34, 0.92, 0.12],
        [0.14, 0.62, 0.66],
      ],
    }),
  ],
  [
    1,
    pose({
      pelvis: [0, 0.86, 0.22],
      hips: -8,
      shoulders: -20,
      pitch: 22,
      look: [16, -6],
      feet: [
        [-0.16, 0, 0.38],
        [0.2, 0.02, 0.1],
      ],
      hands: [
        [-0.34, 0.98, 0.14],
        [0.02, 1.4, 0.74],
      ],
    }),
  ],
];
export const throwing = (k) => keyframes(THROW, k);
export const flicking = (k) => keyframes(FLICK, k);

/** A full-length dive to his right: pushing off the near leg, stretched out in the air, down on his side. */
const FLAT = pose({
  pelvis: [0.5, 0.6, 0],
  pitch: 4,
  curl: -3,
  roll: -80,
  hipRoll: -72,
  toes: [40, 40],
  fingers: both([1, 0, 0, 0.6]),
  feet: [
    [-0.42, 0.42, -0.06],
    [-0.36, 0.56, 0.12],
  ],
  hands: [
    [1.62, 0.66, 0.16],
    [1.64, 0.8, 0.08],
  ],
  elbows: ELBOWS_UP,
});
const DOWN = pose({
  ...FLAT,
  pelvis: [0.55, 0.2, 0],
  roll: -84,
  hipRoll: -78,
  look: [0, -14],
  feet: [
    [-0.4, 0.04, -0.06],
    [-0.36, 0.16, 0.16],
  ],
  hands: [
    [1.6, 0.13, 0.18],
    [1.62, 0.24, 0.08],
  ],
});
const DIVE = [
  [
    0,
    pose({
      pelvis: [0.08, 0.66, 0],
      pitch: 18,
      roll: -22,
      hipRoll: -10,
      look: [16, 0],
      feet: [
        [-0.3, 0, 0],
        [0.26, 0, 0.04],
      ],
      hands: [
        [0.1, 0.86, 0.42],
        [0.52, 0.86, 0.3],
      ],
      elbows: ELBOWS_DOWN,
    }),
  ],
  [
    // Driving off his near foot, his hands going first.
    0.2,
    pose({
      pelvis: [0.3, 0.66, 0],
      pitch: 10,
      roll: -52,
      hipRoll: -38,
      look: [10, -4],
      feet: [
        [-0.42, 0.18, -0.04],
        [0.02, 0.03, 0.04],
      ],
      toes: [30, 40],
      hands: [
        [0.98, 0.94, 0.3],
        [1.16, 1.0, 0.18],
      ],
      elbows: ELBOWS_UP,
      fingers: both([1, 0, 0, 0.4]),
    }),
  ],
  [0.46, FLAT],
  [0.8, DOWN],
  [1, pose({ ...DOWN, pelvis: [0.55, 0.18, 0] })],
];
export const diving = (k) => keyframes(DIVE, k);

/** Up again from a dive: onto his hands, a knee under him, then on his feet. */
const RISE = [
  [0, DOWN],
  [
    0.36,
    pose({
      pelvis: [0.3, 0.38, -0.04],
      pitch: 48,
      roll: -34,
      hipRoll: -20,
      look: [0, -24],
      feet: [
        [-0.42, 0.03, -0.24],
        [-0.02, 0.06, -0.3],
      ],
      toes: [40, 40],
      hands: [
        [0.4, 0.1, 0.42],
        [0.84, 0.1, 0.2],
      ],
      elbows: ELBOWS_OUT,
    }),
  ],
  [
    0.68,
    pose({
      pelvis: [0.1, 0.56, -0.02],
      pitch: 36,
      roll: -8,
      look: [0, -16],
      feet: [
        [-0.24, 0.04, -0.34],
        [0.22, 0, 0.24],
      ],
      toes: [36, 0],
      hands: [
        [-0.22, 0.62, 0.3],
        [0.3, 0.66, 0.34],
      ],
      elbows: ELBOWS_OUT,
    }),
  ],
  [
    1,
    pose({
      pelvis: [0, 0.92, 0],
      pitch: 12,
      look: [0, -4],
      feet: [
        [-0.2, 0, -0.08],
        [0.2, 0, 0.1],
      ],
      hands: [
        [-0.26, 0.96, 0.2],
        [0.2, 1.06, 0.26],
      ],
    }),
  ],
];
export const rising = (k) => keyframes(RISE, k);

/** Breaking the stumps with the ball in both hands: from beside him, down and through the bails. */
const BREAK = [
  [
    0,
    pose({
      pelvis: [0.02, 0.8, 0],
      shoulders: 26,
      pitch: 22,
      look: [-22, 10],
      feet: [
        [-0.26, 0, 0.1],
        [0.26, 0, -0.06],
      ],
      hands: [
        [0.18, 1.04, 0.34],
        [0.3, 1.04, 0.3],
      ],
      elbows: ELBOWS_DOWN,
    }),
  ],
  [
    0.4,
    pose({
      pelvis: [0, 0.7, 0.06],
      shoulders: -20,
      pitch: 38,
      look: [16, 4],
      feet: [
        [-0.28, 0, 0.12],
        [0.28, 0, -0.08],
      ],
      hands: [
        [-0.18, 0.7, 0.58],
        [-0.06, 0.7, 0.6],
      ],
      elbows: ELBOWS_DOWN,
    }),
  ],
  [
    1,
    pose({
      pelvis: [-0.02, 0.82, 0],
      shoulders: -30,
      pitch: 14,
      look: [28, -6],
      feet: [
        [-0.28, 0, 0.12],
        [0.28, 0, -0.08],
      ],
      hands: [
        [-0.42, 1.0, 0.26],
        [-0.28, 1.02, 0.36],
      ],
      elbows: ELBOWS_DOWN,
    }),
  ],
];
export const breaking = (k) => keyframes(BREAK, k);
