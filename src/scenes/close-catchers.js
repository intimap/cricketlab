import { clamp } from "../math.js";
import { mixSpecs } from "../render/rig/figure-poses.js";
import { SLIP } from "../render/rig/figure-life.js";
import { keeperSpot } from "../sim/field.js";
import { CREASE } from "../sim/geometry.js";
import { STRIKER_X } from "./batter-pose.js";

/**
 * The slips and whoever's in close: hands on knees as the bowler runs in, down into a low crouch with the hands cupped
 * as he lets go, and up out of it once the ball's gone somewhere else. For the wide and close views alike.
 */

/** Nearer the keeper, or the bat, than this (m) and he's a catcher: slip, gully, short leg. */
const NEAR = { keeper: 9, bat: 6 };
/** He goes down from this long before it's bowled, over this long; and is up again from this long after it's hit (s). */
const DOWN = { from: -0.12, over: 0.3 };
const UP = { from: 0.35, over: 0.6 };

const smooth = (k) => k * k * (3 - 2 * k);
const crouched = (k) => (spec) => mixSpecs(spec, SLIP, smooth(k));

export function isCatcher(scene, { x, z }) {
  const keeper = keeperSpot(scene.spinner);
  return Math.hypot(x - keeper.x, z - keeper.z) < NEAR.keeper || Math.hypot(x - STRIKER_X, z - CREASE) < NEAR.bat;
}

/** `one` going down as it's bowled, if he's a catcher at `spot` (striker's frame). */
export function settling(scene, spot, one) {
  const k = isCatcher(scene, spot) ? clamp((scene.clock() - DOWN.from) / DOWN.over) : 0;
  return k > 0 ? { ...one, tweak: crouched(k) } : one;
}

/** `one` with nothing coming his way, `since` s after it was hit: up out of his crouch. */
export function easingUp(scene, spot, since, one) {
  const k = isCatcher(scene, spot) ? 1 - clamp((since - UP.from) / UP.over) : 0;
  return k > 0 ? { ...one, tweak: crouched(k) } : one;
}
