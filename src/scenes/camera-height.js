import { load, save } from "../engine/storage.js";
import { CLOSE_HEIGHTS, setCloseHeight } from "../render/poster/lens.js";

/**
 * The CAMERA setting: how high the close view looks from (render/poster/lens.js). Low, the ground and the sky are
 * at their best; the higher it goes, the longer the pitch is on screen and the easier it is to see how far off
 * the ball is. Changed as you play with - and +, or from the pause menu. Remembered in this browser.
 */
const NAMES = ["1 LOW", "2", "3", "4", "5 HIGH"];
/** From here a good-length ball comes in clear of the batter in front of you. */
const USUAL = 3;

const saved = load("cameraHeight", USUAL);
let height = CLOSE_HEIGHTS[saved] ? saved : USUAL;
setCloseHeight(height);

export const cameraHeightLabel = () => NAMES[height];

function put(to) {
  height = to;
  setCloseHeight(height);
  save("cameraHeight", height);
  return cameraHeightLabel();
}

/** Up (+1) or down (-1) one, stopping at the ends. */
export const raiseCamera = (by) => put(Math.max(0, Math.min(CLOSE_HEIGHTS.length - 1, height + by)));
/** The next one up, and round to the lowest. */
export const cycleCameraHeight = () => put((height + 1) % CLOSE_HEIGHTS.length);
