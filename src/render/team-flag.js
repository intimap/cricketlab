import { drawPosterFlag } from "./poster/poster-flags.js";

export const FLAG_SIZE = { w: 36, h: 20 };

/** Small pixel flags stay sharp at the game's native resolution. */
export function drawTeamFlag(team, x, y) {
  return drawPosterFlag(team, x, y);
}
