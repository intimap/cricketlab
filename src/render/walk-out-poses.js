import { mixSpecs } from "./rig/figure-poses.js";
import { ELBOWS_OUT } from "./rig/figure-moves.js";
import { cadenceAt, strideOf } from "./rig/figure-gait.js";

/**
 * How the walk-outs' batters carry themselves (scenes/walk-out.js says who's walking): the new man pulling
 * his gloves on and then his helmet as he walks, a batter jogging in to save time, and the one who's out
 * passing him with his bat raised to the crowd after a big score or his head down. Each gives drawFigure's
 * { pose, phase, tweak, headwear }: a tweak blends the walk's spec towards a held position, eased in and out,
 * so his arms come up and go down again rather than snapping.
 */

/** A big enough score to raise the bat walking off. */
export const RAISE_BAT_FROM = 50;
/** How fast they walk out, and jog (m/s). */
export const PACE = 1.45;
export const JOG_PACE = 3.2;

/** His hands pulling a glove's strap tight in front of him, and lifting his helmet onto his head. */
const GLOVES = {
  hands: [
    [-0.05, 1.04, 0.3],
    [0.08, 1.08, 0.32],
  ],
  elbows: ELBOWS_OUT,
  look: [0, 20],
};
const HELMET = {
  hands: [
    [-0.13, 1.76, 0.06],
    [0.13, 1.76, 0.06],
  ],
  elbows: ELBOWS_OUT,
};
/** The bat held up to the crowd in his left hand, the right hand down. */
const BAT_UP = {
  hands: [
    [-0.32, 2.02, 0.16],
    [0.22, 0.82, 0.04],
  ],
  elbows: ELBOWS_OUT,
  bat: [0, 1, 0.2],
  look: [0, -8],
};
/** Head bowed, shoulders a little rounded, and a slow shake of it, `t` s in. */
const headDown = (t) => ({ look: [16 * Math.sin(t * 2.3) * smooth(0.8, 1.6, t), 32], pitch: 9 });
/** Loosening his shoulder: the bat swung round and round at arm's length beside him, `t` s in. */
function windmill(t) {
  const a = t * 7;
  const [up, forward] = [Math.cos(a), Math.sin(a)];
  return {
    hands: [
      [-0.42, 1.34 + 0.34 * up, 0.08 + 0.38 * forward],
      [0.24, 0.84, 0.06],
    ],
    elbows: ELBOWS_OUT,
    bat: [-0.1, up, forward],
  };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 0 before `a`, up to 1 just after it, held, and back to 0 by `b`. */
const bump = (k, a, b) => smooth(a, a + 0.07, k) * (1 - smooth(b - 0.07, b, k));
/** The bat hanging down as he walks, his arms brought `w` of the way to where they're held. */
const towards = (held, w) => (spec) => mixSpecs({ ...spec, bat: [0, -1, 0.18] }, held, Math.max(0, w));
/** His stride at `pace` (m/s), `t` s in, so his feet keep up with the ground. */
export function striding(kit, pace, t) {
  const own = { ...strideOf(kit), speed: pace };
  return { pose: "run", phase: t * cadenceAt(pace, own), own };
}

/**
 * The new batter `k` (0..1) of the way through his walk, `t` s in: gloves first, then the helmet (bare-headed
 * until it's on), then a swing of the bat to loosen up. `jog`: hurrying in, already kitted up.
 */
export function newBatterLook(kit, k, t, jog = false) {
  if (jog) return { ...striding(kit, JOG_PACE, t), tweak: null, headwear: "helmet" };
  const gloves = bump(k, 0.06, 0.34);
  const helmet = bump(k, 0.4, 0.7);
  return {
    ...striding(kit, PACE, t),
    tweak: gloves ? towards(GLOVES, gloves) : helmet ? towards(HELMET, helmet) : towards(windmill(t), bump(k, 0.72, 0.98)),
    headwear: k < 0.55 ? "bare" : "helmet",
  };
}

/** The batter who's out, `k` of the way through the shot: bat raised for a while after a big score, else head down. */
export function outBatterLook(kit, k, t, runs) {
  const tweak = runs >= RAISE_BAT_FROM ? towards(BAT_UP, bump(k, 0.15, 0.85)) : towards(headDown(t), smooth(0, 0.2, k));
  return { ...striding(kit, PACE, t), tweak, headwear: "helmet" };
}
