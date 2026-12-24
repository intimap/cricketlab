/**
 * The figures' standing pose, and mixing poses and playing keyframes of them, for rig/figure-poses.js and the moves
 * themselves (rig/figure-fielding.js, figure-life.js, figure-signals.js). Positions are [right, up, forward] metres for a reference-height player facing 0.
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

export const pose = (over) => ({ ...STAND, elbows: ELBOWS_BACK, ...over });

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
