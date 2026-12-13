import { BUILDS } from "../skins.js";

/**
 * The body every figure shares: bone lengths in metres for a 1.85 m player, scaled to his own height, the
 * hips and shoulders a little broader or narrower for his build (render/skins.js BUILDS). Where his feet and
 * hands go is the pose's business, not the body's.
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
};
/** How much of a build's limb thickness goes into the width of his hips and shoulders. */
const BUILD_WIDTH = 0.5;

/** A player's body: every length scaled by `k` (his height over the reference), widths by his build too. */
export function bodyFor(height = REF_HEIGHT, build = "average") {
  const k = height / REF_HEIGHT;
  const wide = 1 + ((BUILDS[build] ?? 1) - 1) * BUILD_WIDTH;
  const scaled = Object.fromEntries(Object.entries(BODY).map(([name, m]) => [name, m * k]));
  return { ...scaled, k, hipHalf: scaled.hipHalf * wide, shoulderHalf: scaled.shoulderHalf * wide };
}
