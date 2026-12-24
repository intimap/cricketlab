import { COLORS } from "../engine/screen.js";
import { clamp } from "../math.js";
import { GAP, swingFrom } from "../sim/step-swing.js";
import { controlsSetting } from "./bat-stick.js";

/** CONTROLS: STEP AND SWING (a prototype): the feet take the bat back, the button brings it down (sim/step-swing.js). */

export const stepSwing = () => controlsSetting() === "step";

/** How long since he stepped (s of ball time); 0 if he hasn't. */
export function gapNow(scene) {
  const from = scene.cur?.feet?.from;
  return from === null || from === undefined ? 0 : Math.max(0, scene.clock() - from);
}

/** The bat goes up with the stride, as it does on the stick (batter-pose.js stickPose). */
export function liftWithStride(scene) {
  const { cur } = scene;
  const { size } = swingFrom(gapNow(scene));
  cur.stickLift = clamp(size * 2);
  cur.stickDepth = 0.3 + 0.6 * size;
}

/** The gauge: { size, name, ms, colour, marks }, from facing up till the next ball. */
export function stepGauge(scene) {
  const { cur } = scene;
  if (scene.human !== "bat" || !cur?.delivery || !stepSwing()) return null;
  if (cur.shot && !cur.stepped) return null;
  const gap = cur.stepped?.gap ?? gapNow(scene);
  const { size, name } = swingFrom(gap);
  const late = gap > GAP.stale;
  return {
    size,
    name: cur.stepped ? name : "",
    ms: cur.stepped ? `${Math.round(gap * 1000)} MS` : "",
    colour: late ? COLORS.red : size >= 1 ? COLORS.gold : size < GAP.poke / GAP.full ? COLORS.blue : COLORS.mint,
    marks: [GAP.poke / GAP.full, GAP.normal / GAP.full],
  };
}
