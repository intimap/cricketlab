import { BUILDS } from "../skins.js";

/**
 * The body every figure shares: bone lengths in metres, scaled to a player's own height, the hips and
 * shoulders a little broader or narrower for his build (render/skins.js BUILDS). Where his feet and hands go
 * is the pose's business, not the body's.
 *
 * Two sets of proportions for now: the bowler's (BODY, for a 1.85 m player) and the striker's (BATTER_BODY,
 * 1.8 m, as his 37 strokes were drawn: shorter legs, longer upper arms, narrower hips). Making them one body
 * changes how both look, so it waits for a pass with screenshots.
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
/** The striker's proportions (render/batter/batter-skeleton.js), in metres for a 1.8 m player. */
const STRIKER_UNITS = 94 / 1.8;
export const BATTER_REF_HEIGHT = 1.8;
export const BATTER_BODY = Object.fromEntries(
  Object.entries({ hipHalf: 5.5, shoulderHalf: 10, spine: 28, neck: 12, thigh: 22, shin: 23, upperArm: 19, forearm: 18 }).map(
    ([name, units]) => [name, units / STRIKER_UNITS],
  ),
);
const PROFILES = { bowler: { ref: REF_HEIGHT, sizes: BODY }, batter: { ref: BATTER_REF_HEIGHT, sizes: BATTER_BODY } };

/** How much of a build's limb thickness goes into the width of his hips and shoulders. */
const BUILD_WIDTH = 0.5;

/**
 * A player's body: every length scaled by `k` (his height over the reference), widths by his build too.
 * `profile`: "bowler" (BODY) or "batter" (BATTER_BODY); height defaults to the profile's own.
 */
export function bodyFor(height, build = "average", profile = "bowler") {
  const { ref, sizes } = PROFILES[profile] ?? PROFILES.bowler;
  const k = (height ?? ref) / ref;
  const wide = 1 + ((BUILDS[build] ?? 1) - 1) * BUILD_WIDTH;
  const scaled = Object.fromEntries(Object.entries(sizes).map(([name, m]) => [name, m * k]));
  return { ...scaled, k, hipHalf: scaled.hipHalf * wide, shoulderHalf: scaled.shoulderHalf * wide };
}
