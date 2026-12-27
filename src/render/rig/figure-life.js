import { pose, keyframes, mixSpecs, ELBOWS_BACK, ELBOWS_OUT, STAND } from "./figure-moves.js";
import { cadenceAt, run, PLAIN_STRIDE } from "./figure-gait.js";

/**
 * People who aren't running, throwing or diving still move: breathing, shifting their weight, bobbing as they
 * set themselves, going up for an appeal, enjoying a wicket. `t` is seconds (since the start, for an appeal, a
 * decision or a celebration), so none of these is ever a frozen picture.
 */

const wave = (t, period, from = 0) => Math.sin((t / period + from) * Math.PI * 2);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Seconds a breath takes, and how long he stands on one leg before easing over onto the other. */
const BREATH = 3.4;
const SHIFT = 9.5;
/** His weight, -1 (left) to 1 (right): mostly resting on one side or the other, not swaying like a pendulum. */
const weight = (t) => Math.tanh(2.2 * wave(t, SHIFT)) * 0.9;

/** Where the hands go standing about: by his sides, on his hips, or an umpire's, held in front of him. */
const RESTS = {
  sides: { hands: STAND.hands, elbows: ELBOWS_BACK },
  hips: {
    hands: [
      [-0.2, 1.06, 0.06],
      [0.2, 1.06, 0.06],
    ],
    elbows: [
      [-0.6, 0.02, -0.3],
      [0.6, 0.02, -0.3],
    ],
    fingers: [
      [0.5, -0.4, 0.5, 0.6],
      [-0.5, -0.4, 0.5, 0.6],
    ],
  },
  front: {
    hands: [
      [-0.035, 0.9, 0.2],
      [0.035, 0.92, 0.22],
    ],
    elbows: ELBOWS_BACK,
  },
};

/** Standing about: breathing, his weight going from one leg to the other, his head following something. */
export function standing(t, rest = "sides") {
  const w = weight(t);
  const breath = wave(t, BREATH);
  const held = RESTS[rest] ?? RESTS.sides;
  const shift = 0.055 * w;
  return pose({
    ...held,
    pelvis: [shift, 1.0 - 0.016 * Math.abs(w), 0],
    hips: 3 * w,
    shoulders: -3 * w,
    // The hip he stands on rides up, and his shoulders tip the other way to keep him over it.
    hipRoll: 6 * w,
    roll: 4 * w,
    pitch: 3 + 0.7 * breath,
    look: [7 * wave(t, SHIFT * 1.7, 0.2), 1.5 * wave(t, BREATH * 1.3)],
    hands: held.hands.map(([r, up, fwd]) => [r + shift * 0.8, up + 0.007 * breath, fwd + 0.006 * wave(t, BREATH, -0.1)]),
  });
}

/** A fielder set as the bowler runs in: knees bent, hands on his thighs, rocking on his toes. */
export function ready(t) {
  const side = wave(t, 2.3);
  const dip = 0.5 + 0.5 * wave(t, 1.15);
  return pose({
    pelvis: [0.022 * side, 0.82 - 0.018 * dip, 0.01 * dip],
    pitch: 30 + 1.5 * dip,
    roll: 1.5 * side,
    // Bent over, but his eyes up on the batter.
    look: [0, -15],
    feet: [
      [-0.28, 0, 0],
      [0.28, 0, 0],
    ],
    hands: [
      [-0.17 + 0.015 * side, 0.62 - 0.014 * dip, 0.3],
      [0.17 + 0.015 * side, 0.62 - 0.014 * dip, 0.3],
    ],
    elbows: ELBOWS_OUT,
  });
}

/** Crouched behind the stumps, gloves together low in front, his weight moving from foot to foot. */
export function keeper(t) {
  const side = wave(t, 2.7);
  const dip = 0.5 + 0.5 * wave(t, 1.35);
  return pose({
    pelvis: [0.025 * side, 0.52 + 0.012 * dip, 0],
    pitch: 28,
    roll: 1.5 * side,
    look: [0, -12],
    // Gloves open to the ball, fingers forward and down.
    fingers: [
      [0, -0.3, 1, 0.6],
      [0, -0.3, 1, 0.6],
    ],
    feet: [
      [-0.32, 0, 0.04],
      [0.32, 0, 0.04],
    ],
    hands: [
      [-0.07 + 0.02 * side, 0.36 + 0.015 * dip, 0.45],
      [0.07 + 0.02 * side, 0.36 + 0.015 * dip, 0.45],
    ],
    elbows: ELBOWS_OUT,
  });
}

/** In the slips as it's bowled: down lower than a fielder's ready, his hands off his knees and cupped together in front. */
export const SLIP = pose({
  pelvis: [0, 0.68, -0.04],
  pitch: 40,
  look: [0, -20],
  feet: [
    [-0.33, 0, 0.02],
    [0.33, 0, 0.02],
  ],
  hands: [
    [-0.09, 0.5, 0.5],
    [0.09, 0.5, 0.5],
  ],
  elbows: ELBOWS_OUT,
  fingers: [
    [0, -0.5, 1, 0.6],
    [0, -0.5, 1, 0.6],
  ],
});

/** The keeper come up with the ball: legs still bent, gloves at his waist where the ball's coming to. */
export const KEEPER_UP = pose({
  pelvis: [0, 0.82, 0.03],
  pitch: 24,
  look: [0, -8],
  fingers: [
    [0, -0.1, 1, 0.6],
    [0, -0.1, 1, 0.6],
  ],
  feet: [
    [-0.3, 0, 0.04],
    [0.3, 0, 0.04],
  ],
  hands: [
    [-0.07, 0.86, 0.46],
    [0.07, 0.86, 0.46],
  ],
  elbows: ELBOWS_OUT,
});

/**
 * A change to the keeper's crouch: `k` (0..1) of the way up with the ball, his gloves `across` (m, to his right) on its
 * line with his weight going after them, or null when he's right down.
 */
export function risen(k, across = 0) {
  if (!(k > 0)) return null;
  const lean = across * 0.4;
  return (spec) => {
    const up = mixSpecs(spec, KEEPER_UP, k);
    return {
      ...up,
      pelvis: [up.pelvis[0] + lean * k, up.pelvis[1], up.pelvis[2]],
      roll: up.roll + 14 * lean * k,
      hands: up.hands.map(([r, y, f]) => [r + across * k, y, f]),
    };
  };
}

const ARMS_UP = [
  [-0.42, 2.13, 0.12],
  [0.42, 2.13, 0.12],
];

/**
 * Enjoying a wicket, `t` seconds of it, in one of three ways: both arms up and jumping; punching the air; or
 * clapping his hands over his head.
 */
export function celebrate(t, way = 0) {
  const beat = (t * 1.5) % 1;
  const hop = 0.13 * Math.max(0, Math.sin(beat * Math.PI * 2 - 0.4));
  // Knees giving before each jump and after it.
  const sink = 0.07 * Math.max(0, -Math.sin(beat * Math.PI * 2 - 0.4));
  const side = wave(t, 2.6);
  const hands =
    way === 1
      ? [
          [-0.3, 1.08, 0.2 + 0.04 * side],
          [0.26, 1.78 + 2.6 * hop + 0.05 * side, 0.3 - 0.8 * hop],
        ]
      : way === 2
        ? [-1, 1].map((s) => [s * (0.05 + 0.24 * (0.5 + 0.5 * wave(t, 0.42))), 2.02 + hop, 0.24])
        : ARMS_UP.map(([r, up, fwd], i) => {
            // One fist then the other, thrown up from the shoulder, his arms swaying apart as he bounces.
            const down = 0.3 * Math.max(0, wave(t + i * 0.36, 0.72));
            return [r * (1 + 0.18 * side) + 0.07 * side, up - down + hop, fwd + 0.5 * down + 0.05 * wave(t, 1.3)];
          });
  return pose({
    pelvis: [0.02 * side, 0.97 + hop - sink, 0],
    hips: 5 * side,
    shoulders: 9 * side,
    pitch: 2 + 60 * sink,
    roll: 2 * side,
    look: [-6 * side, -6],
    feet: [
      [-0.17, hop, 0.03],
      [0.17, hop * 0.92, -0.03],
    ],
    toes: [250 * hop, 250 * hop],
    hands,
    // A punch goes up elbow first in front of him; raised arms open to the sides.
    elbows: way === 1 ? [ELBOWS_OUT[0], [0.3, -0.25, 0.4]] : ELBOWS_OUT,
    fingers: [
      [0, 1, 0, 0.5],
      [0, 1, 0, 0.5],
    ],
  });
}

/** How long (s) a bowler who's got his man runs on before he jumps. */
export const RUN_ON = 1.05;
const WHEEL = { swing: 0.3, spring: 1.1, speed: 3.5 };

/** The bowler's own: he runs on with one arm straight up, then both going out, leaps and punches the air, then roars and pumps his fist. */
export function wicket(t, own) {
  const stride = { ...PLAIN_STRIDE, ...own, ...WHEEL };
  const running = run(t * cadenceAt(WHEEL.speed, stride), stride);
  const s = wave(t, 1.3);
  const wide = smooth(0.4, 0.85, t);
  // One arm up as he sees it hit, still running through.
  const raised = mixSpecs(
    running,
    { hands: [running.hands[0], [0.3, 2.04, 0.22]], elbows: [running.elbows[0], ELBOWS_OUT[1]], look: [0, -8] },
    smooth(0, 0.2, t),
  );
  const flying = mixSpecs(
    raised,
    {
      hands: [
        [-0.8, 1.46 + 0.12 * s, 0.06],
        [0.8, 1.46 - 0.12 * s, 0.06],
      ],
      elbows: ELBOWS_OUT,
      roll: 7 * s,
      look: [0, -8],
    },
    wide,
  );
  const u = t - RUN_ON;
  const gather = Math.sin(Math.PI * smooth(0, 1, Math.min(1, Math.max(0, u / 0.24))));
  const up = u > 0.16 && u < 0.72 ? Math.sin((Math.PI * (u - 0.16)) / 0.56) : 0;
  const landed = u > 0.72 ? Math.exp(-(u - 0.72) * 7) * Math.sin(Math.min(1, (u - 0.72) / 0.12) * (Math.PI / 2)) : 0;
  const leap = pose({
    pelvis: [0, 0.96 + 0.34 * up - 0.12 * gather - 0.12 * landed, 0.03],
    shoulders: 14 * up,
    pitch: 6 + 16 * gather - 8 * up + 14 * landed,
    look: [0, -10 * up],
    feet: [
      [-0.16, 0.34 * up, -0.06 * up],
      [0.16, 0.44 * up, 0.14 * up],
    ],
    toes: [40 * up, 40 * up],
    hands: [
      [-0.36, 1.0 + 0.2 * up, 0.18],
      [0.24, 1.2 + 0.98 * smooth(0.1, 0.34, u) + 0.34 * up, 0.3 - 0.12 * up],
    ],
    elbows: ELBOWS_OUT,
  });
  const pump = Math.max(0, wave(t, 0.62));
  const roar = pose({
    pelvis: [0, 0.9 - 0.05 * pump, 0.03],
    shoulders: -8 + 16 * pump,
    pitch: 9 + 7 * pump,
    curl: 4,
    look: [0, -12],
    feet: [
      [-0.23, 0, 0.1],
      [0.23, 0, -0.06],
    ],
    hands: [
      [-0.32, 1.0 + 0.05 * pump, 0.3],
      [0.3, 1.52 - 0.34 * pump, 0.4],
    ],
    elbows: ELBOWS_OUT,
  });
  // Then his arms out wide for the others as they get to him, and back to it.
  const open = smooth(1.7, 2.1, u) * (0.62 + 0.38 * wave(t, 2.8));
  const welcome = pose({
    pelvis: [0.03 * s, 0.93, 0],
    shoulders: 14 * s,
    pitch: -3,
    look: [-10 * s, -8],
    feet: roar.feet,
    hands: [
      [-0.74, 1.62 + 0.08 * s, 0.2],
      [0.74, 1.62 - 0.08 * s, 0.2],
    ],
    elbows: ELBOWS_OUT,
  });
  const landing = mixSpecs(mixSpecs(leap, roar, smooth(0.8, 1.25, u)), welcome, open);
  return mixSpecs(flying, landing, smooth(-0.24, 0.14, u));
}

const SHOUT = pose({
  pelvis: [0, 0.84, 0.05],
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
  fingers: [
    [0, 1, 0.2, 0.7],
    [0, 1, 0.2, 0.7],
  ],
});
const PLEAD = pose({
  ...SHOUT,
  pelvis: [0, 0.7, 0.02],
  pitch: 16,
  curl: 4,
  hands: [
    [-0.36, 1.62, 0.5],
    [0.36, 1.64, 0.5],
  ],
});
/** How long (s) an appeal's kept up before he gives it up and waits. */
const APPEAL_TIME = 1.6;

/** An appeal, `t` seconds in: arms flung up, sinking at the knees as he pleads, then hands on hips to wait. */
export function appeal(t) {
  const wait = standing(t, "hips");
  const up = smooth(0, 0.3, t);
  const plead = smooth(0.35, 1.1, t);
  const shake = up * (1 - smooth(APPEAL_TIME - 0.3, APPEAL_TIME, t)) * wave(t, 0.36);
  const calling = mixSpecs(SHOUT, PLEAD, plead);
  calling.pitch += 2.5 * shake;
  calling.hands = calling.hands.map(([r, y, f]) => [r, y + 0.035 * shake, f + 0.03 * shake]);
  return mixSpecs(mixSpecs(standing(t), calling, up), wait, smooth(APPEAL_TIME, APPEAL_TIME + 0.6, t));
}

const FINGER = [
  [0, pose({})],
  [
    0.4,
    pose({
      shoulders: -8,
      hands: [
        [-0.25, 0.79, 0.02],
        [0.2, 1.24, 0.42],
      ],
      elbows: [ELBOWS_BACK[0], ELBOWS_OUT[1]],
    }),
  ],
  [
    1,
    pose({
      pitch: 1,
      look: [0, 4],
      hands: [
        [-0.25, 0.79, 0.02],
        [0.22, 2.17, 0.14],
      ],
      elbows: [ELBOWS_BACK[0], ELBOWS_OUT[1]],
    }),
  ],
];

/** The umpire's finger, `t` seconds after he starts: a deliberate rise of the right arm, and then held. */
export function outFinger(t) {
  const spec = keyframes(FINGER, t / 0.85);
  const breath = 0.006 * wave(t, BREATH) * smooth(0.85, 1.6, t);
  return { ...spec, hands: spec.hands.map(([r, up, f]) => [r, up + breath, f]) };
}
