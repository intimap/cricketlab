import { pose, mixSpecs, ELBOWS_OUT, ELBOWS_BACK } from "./figure-moves.js";
import { smooth, standing, wave } from "./figure-life.js";

/** The keeper: down in his crouch, coming up with the ball, and up on his feet between balls. `t` is seconds. */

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

/** How long (s) he goes round his little habits between balls. */
const HABITS = 13;
/** 0 before `a` and after `b`, 1 between, each way eased over `over` s. */
const spell = (t, a, b, over = 0.35) => smooth(a, a + over, t) * (1 - smooth(b - over, b, t));

/** On his feet between balls: his weight shifting, his gloves clapped together, each leg shaken out in its turn. */
export function keeperWaiting(t) {
  const u = ((t % HABITS) + HABITS) % HABITS;
  const base = standing(t);
  const clap = spell(u, 3, 4.9);
  const apart = 0.05 + 0.13 * Math.abs(wave(u, 0.9));
  const clapping = {
    hands: [
      [-apart, 1.12, 0.34],
      [apart, 1.12, 0.34],
    ],
    fingers: [
      [0.3, 0.5, 0.6, 0.6],
      [-0.3, 0.5, 0.6, 0.6],
    ],
    look: [0, 12],
  };
  let spec = mixSpecs({ ...base, elbows: ELBOWS_BACK }, clapping, clap);
  // Left leg, then right: his weight over the other, the foot off the ground and shaken.
  for (const [i, side, from] of [
    [0, -1, 7],
    [1, 1, 9.2],
  ]) {
    const k = spell(u, from, from + 1.7, 0.45);
    if (k <= 0) continue;
    const feet = spec.feet.map((f) => [...f]);
    feet[i] = [feet[i][0] + 0.05 * side * k, 0.24 * k, (-0.16 + 0.07 * wave(u, 0.34)) * k];
    const toes = [...spec.toes];
    toes[i] = 35 * k;
    spec = { ...spec, feet, toes, pelvis: [spec.pelvis[0] - 0.1 * side * k, spec.pelvis[1], 0], roll: spec.roll + 4 * side * k };
  }
  return spec;
}
