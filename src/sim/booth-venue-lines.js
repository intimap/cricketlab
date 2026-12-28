import { byCase } from "./lines.js";
/**
 * Scene-setting at the start of an innings: the ground and the pitch, said once. Facts only: the game
 * has no days, sessions or weather. Ground ids are render/grounds.js's; the scene passes them in.
 */

const VENUE = byCase("venue");

const PITCH = byCase("pitch");

const LIGHT = byCase("light");

/** The innings' opening scene-setter: the ground, and on the first innings the pitch. */
export function venueCall(groundId, pitchCase, light, firstInnings, pick) {
  const venue = VENUE[groundId] ? pick(VENUE[groundId]) : "";
  const pitch = firstInnings && PITCH[pitchCase] ? pick(PITCH[pitchCase]) : "";
  const parts = [venue, pitch || (LIGHT[light] ? pick(LIGHT[light]) : "")].filter(Boolean);
  return parts.join(" ");
}
