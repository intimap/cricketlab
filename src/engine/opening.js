/**
 * What the page itself shows before there's a game to see: index.html has it, so it's there at once, and it says so if
 * the game can't be had, with a tap to try again.
 */

const el = () => document.getElementById("opening");

/** The game's first frame is up. */
export const opened = () => el()?.remove();

/** It can't be played here: why, for good. */
export function cannotOpen(why) {
  if (window.openingFailed) window.openingFailed(why, false);
}

/** Whether this browser can draw the game at all. */
export function canDraw() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}
