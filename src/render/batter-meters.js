import { clamp } from "../math.js";
import { drawY2kPressure } from "./y2k/y2k-hud.js";

/**
 * The top-left meter: PRESSURE, BAT vs BALL. One bar with a marker that starts in the middle; the striker's
 * eye (sim/eye.js) pulls it towards BAT, the innings' pressure (sim/innings.js) towards BALL. Presentation
 * only: the eye and the pressure work as they always have. The weakness a batter has given away (when
 * bowling at him) sits in a strip under it.
 */

export const BATTER_PANEL = { x: 4, y: 4, w: 108, h: 37 };
/** The bar itself, inside the panel (its top is relative to the panel's). */
export const PRESSURE_BAR = { x: 10, y: 15, w: 96, h: 7 };
/** How much more pressure pulls than the eye: pressure rarely passes 0.6, an eye in fills to 1. */
export const PRESSURE_WEIGHT = 1.5;
/** How near an end (of the -1..1 balance) counts as there, for the glow. */
const AT_END = 0.95;

/** Who's on top, -1 (the ball, all the way) to 1 (the bat): the eye less the weighted pressure. */
export const batVsBall = (eye, pressure) => clamp(eye - PRESSURE_WEIGHT * (pressure ?? 0), -1, 1);

/** Where the floating words come off the meter (scenes/match-panels.js): its bar, whichever they're about. */
export function meterAnchors(top = BATTER_PANEL.y) {
  const at = { x: BATTER_PANEL.x + BATTER_PANEL.w / 2, y: top + PRESSURE_BAR.y + 12 };
  return { eye: at, pressure: at };
}

/**
 * Draw the meter. `eye` and `pressure` (null in the nets: none) are where they are; `eyeShown` and
 * `pressureShown` where the bar has got to as it eases after them (scenes/match-feedback.js).
 */
export function drawBatterMeters({
  eye,
  pressure,
  eyeShown = eye,
  pressureShown = pressure,
  now = 0,
  top = BATTER_PANEL.y,
  tag = "",
}) {
  const { x, w, h } = BATTER_PANEL;
  const balance = batVsBall(eyeShown, pressureShown);
  const atBat = batVsBall(eye, pressure) >= AT_END;
  const atBall = batVsBall(eye, pressure) <= -AT_END;
  const pulse = Math.floor(now * 4) % 2 === 0;
  return drawY2kPressure({ x, top, w, h, balance, atBat, atBall, pulse, tag });
}
