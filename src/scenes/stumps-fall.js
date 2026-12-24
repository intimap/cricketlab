import { stumpsBroken } from "./close-cast.js";

/**
 * How the stumps at `end` (0 = striker's, 1 = bowler's) are coming down, for render/poster/poster-props.js addStumps:
 * { since (s), hard (knocked out of the ground, not just the bails off) }, or null while they stand.
 */
export function stumpsFall(scene, end) {
  const { cur } = scene;
  if (!(scene.side?.broken[end] ?? stumpsBroken(scene, end))) return null;
  // First seen broken: on the ball itself, so a replay's tape has it too.
  const broke = (cur.brokeAt ??= [null, null]);
  broke[end] ??= scene.now;
  return { since: Math.max(0, scene.now - broke[end]), hard: end === 0 && !!cur.play?.res?.bowled };
}
