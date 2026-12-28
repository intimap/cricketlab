import { secondStick, stickTrail } from "../engine/analog.js";

/**
 * When something the player did really happened, by the match's own clocks. A press is only heard of at the next frame, up
 * to a whole one late (engine/input.js shareSince says how much of it, 0..1), and a slow phone's frames are long: so what's
 * timed counts back to the finger. It's those times that go in the actions (player-actions.js).
 */

/** Ball time `share` of a frame ago: never before he let it go. (`cur.step`: how far it's moved on this frame.) */
export const ballTimeAt = (scene, share) => Math.max(0, scene.clock() - share * (scene.cur.step ?? 0));

/** Everywhere the second stick's been this frame; only where it is now, if the ball's just been let go or isn't yet. */
export const stickSamples = (scene) =>
  scene.cur.delivery && scene.cur.step !== undefined ? stickTrail() : [{ ...secondStick(), share: 0 }];
