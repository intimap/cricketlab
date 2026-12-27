import { bowlingEndOf } from "../render/venue/venue-map.js";
import { directWide } from "./wide-director.js";

/** Which end of the ground the bowling is from: the views turn with it each over. */

/** Each frame, before the match moves on: the TV camera moves before anything reads its projection (field placing, the drawing). */
export function updateVenue(scene, dt) {
  directWide(scene, dt);
}

/** The end the bowler bowls from: 0 or 1, changing each over (end 0 all through the nets). */
export function bowlingEnd(scene) {
  return scene.nets || !scene.inn ? 0 : bowlingEndOf(scene.inn.overNo);
}
