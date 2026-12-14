import { BUILDS } from "../skins.js";

/**
 * The body every figure shares: bone lengths in metres, scaled to a player's own height, the hips and
 * shoulders a little broader or narrower for his build (render/skins.js BUILDS). Where his feet and hands go
 * is the pose's business, not the body's. The bowler, the striker, fielders and umpires all use it.
 */
export const REF_HEIGHT = 1.85;
export const BODY = {
  hipHalf: 0.13,
  shoulderHalf: 0.2,
  spine: 0.55,
  neck: 0.2,
  thigh: 0.46,
  shin: 0.48,
  ankle: 0.07,
  upperArm: 0.31,
  forearm: 0.35,
  // The finer parts: the foot from the ankle (back to the heel, on to the ball of the foot, then the toes)
  // and the hand from the wrist to the fingertips, open.
  heel: 0.05,
  ball: 0.15,
  toes: 0.07,
  hand: 0.17,
};
/** How much of the spine is below the chest (the middle of the ribcage), where the back bends. */
export const CHEST_SHARE = 0.55;
/** The striker's height when his kit gives none: his 37 strokes are drawn for a 1.8 m player. */
export const BATTER_REF_HEIGHT = 1.8;
/** The same body at the striker's reference height (older callers). */
export const BATTER_BODY = Object.fromEntries(
  Object.entries(BODY).map(([name, m]) => [name, (m * BATTER_REF_HEIGHT) / REF_HEIGHT]),
);
const DEFAULT_HEIGHT = { bowler: REF_HEIGHT, batter: BATTER_REF_HEIGHT };

/** How much of a build's limb thickness goes into the width of his hips and shoulders. */
const BUILD_WIDTH = 0.5;

/**
 * A player's body: every length scaled by `k` (his height over REF_HEIGHT), widths by his build too.
 * With no height, `profile` picks the default: "bowler" (1.85 m) or "batter" (1.8 m).
 */
export function bodyFor(height, build = "average", profile = "bowler") {
  const sizes = BODY;
  const k = (height ?? DEFAULT_HEIGHT[profile] ?? REF_HEIGHT) / REF_HEIGHT;
  const wide = 1 + ((BUILDS[build] ?? 1) - 1) * BUILD_WIDTH;
  const scaled = Object.fromEntries(Object.entries(sizes).map(([name, m]) => [name, m * k]));
  return { ...scaled, k, hipHalf: scaled.hipHalf * wide, shoulderHalf: scaled.shoulderHalf * wide };
}
