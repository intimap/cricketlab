import { add3, length3, mix3, mul3, sub3, v3 } from "./vec3.js";

/**
 * Loose cloth: the tail of a shirt, its sleeves and the bottoms of the trousers each hang on a soft spring from the
 * body, so they trail behind a run, swing past when he stops and flick with a swing of the bat. Only the look of
 * him; the bodies in both looks (rig/figure-body.js, poster/poster-figure.js) read it as `joints.cloth`.
 */

/** The spring, how it settles, the air it drags through, and its own weight (per second squared, per second, m/s/s). */
const SPRING = 420;
const SETTLE = 11;
const AIR = 3.2;
const WEIGHT = 5;
/** The furthest (m) cloth gets from where it hangs, the shortest step taken, and what's a cut rather than a move. */
const LOOSE = 0.065;
const STEP = 1 / 90;
const GAP = 0.12;
const JUMP = 0.9;

/** What hangs from where. */
const ANCHORS = {
  hem: (j) => j.pelvis,
  sleeveL: (j) => mix3(j.shoulderL, j.elbowL, 0.7),
  sleeveR: (j) => mix3(j.shoulderR, j.elbowR, 0.7),
  legL: (j) => mix3(j.kneeL, j.ankleL, 0.7),
  legR: (j) => mix3(j.kneeR, j.ankleR, 0.7),
};
const NAMES = Object.keys(ANCHORS);

const worn = new Map();

/** A kit being worn by `key` at `now` (s): what's drawn in it moves with him. */
export const wearing = (kit, key, now) => ({ ...kit, worn: { key, now } });

/**
 * `joints` (rig/skeleton.js) with the way `kit` hangs on him as `cloth`: an offset in metres for the hem, each sleeve
 * and each trouser leg. A kit nobody's said they're wearing hangs still, as it does after a jump in time or place.
 */
export function dressed(kit, joints) {
  if (!kit.worn) return joints;
  const { key, now } = kit.worn;
  const last = worn.get(key);
  const gap = last ? now - last.now : -1;
  const cloth = {};
  const next = { now };
  for (const name of NAMES) {
    const to = ANCHORS[name](joints);
    let one = last?.[name];
    if (!one || gap < 0 || gap > GAP || length3(sub3(to, one.at)) > JUMP) one = { at: to, off: v3(0, 0, 0), v: v3(0, 0, 0) };
    else if (gap > 0) one = hung(one, to, gap);
    next[name] = one;
    cloth[name] = one.off;
  }
  worn.set(key, next);
  return { ...joints, cloth };
}

/** One piece `gap` s later, its anchor gone from one.at to `to`: `off` is how far it hangs from there, `v` its speed. */
function hung(one, to, gap) {
  const steps = Math.ceil(gap / STEP);
  const dt = gap / steps;
  const pace = mul3(sub3(to, one.at), 1 / gap);
  let { off, v } = one;
  for (let i = 0; i < steps; i++) {
    const pull = add3(mul3(off, -SPRING), add3(mul3(sub3(v, pace), -SETTLE), mul3(v, -AIR)));
    v = add3(v, mul3(add3(pull, v3(0, -WEIGHT, 0)), dt));
    off = add3(off, mul3(sub3(v, pace), dt));
    const far = length3(off);
    if (far > LOOSE) off = mul3(off, LOOSE / far);
  }
  return { at: to, off, v };
}
