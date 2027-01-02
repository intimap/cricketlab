import { keys, mouse } from "../engine/input.js";
import { CELEBRATION_HOLD } from "../render/match-broadcast.js";
import { putDown } from "../sim/drops.js";
import { replayOrReturn } from "./replay.js";

/** How long a dropped catch holds before it can be skipped (s). */
const DROP_HOLD = 0.6;

/**
 * A wicket or boundary's celebration can be skipped with Space, Enter or a tap, once it has been up for
 * CELEBRATION_HOLD seconds (a dropped catch's sooner): on to its replay (scenes/replay.js), or the next ball.
 */
export function skipCelebration(scene) {
  const rec = scene.cur?.done?.rec;
  const big = rec?.wicket || rec?.boundary;
  if (!rec || !(big || putDown(rec)) || scene.phaseT < (big ? CELEBRATION_HOLD : DROP_HOLD)) return false;
  if (!(keys.pressed("Space") || keys.pressed("Enter") || mouse.pressed)) return false;
  scene.banners = [];
  scene.sledges = [];
  scene.walkOff = null;
  scene.chirp = null;
  replayOrReturn(scene);
  return true;
}
