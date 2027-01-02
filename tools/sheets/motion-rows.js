import { sampleBatterMotion, sampleGameBatterMotion } from "../../src/render/batter/batter-motion-all.js";
import { mixSpecs } from "../../src/render/rig/figure-poses.js";
import { given, refused } from "../../src/render/rig/figure-appeals.js";
import { SLIP, risen } from "../../src/render/rig/figure-life.js";
import { BATTER_POSES } from "../../src/render/batter/batter-rig.js";
import { triggerAt } from "../../src/scenes/batter-trigger.js";
import { strokeTimeline } from "../../src/scenes/batter-blend.js";
import { bowlerAction } from "../../src/render/bowler/bowler-action.js";

/** The strips tools/sheets/motion-sheet.html draws: `at(k)` is the figure `k` (0..1) of the way along one. */

const seconds = (pose, from, to, more = {}) => ({
  name: more.name ?? pose,
  ...more,
  at: (k) => ({ pose, phase: from + (to - from) * k, ...more }),
});

export const MOTION_ROWS = [
  seconds("walk", 0, 1),
  seconds("run", 0, 1),
  seconds("sprint", 0, 1),
  seconds("stand", 0, 9, { turn: 20 }),
  seconds("ready", 0, 2, { turn: 45 }),
  seconds("throw", 0, 1),
  seconds("flick", 0, 1),
  seconds("fieldDive", 0, 1, { turn: 0 }),
  seconds("getUp", 0, 1, { turn: 0 }),
  { name: "take", turn: 45, at: (k) => ({ pose: "take", rest: 0.1 + 2.2 * k }) },
  seconds("catch", 0, 1, { turn: 45 }),
  seconds("catch", 0, 1, { turn: 60, rest: 0.1, name: "pick up" }),
  seconds("breakStumps", 0, 1, { turn: 20 }),
  seconds("celebrate", 0, 0.66, { turn: 20 }),
  seconds("celebrate", 0, 0.66, { turn: 20, rest: 1, name: "punch" }),
  seconds("wicket", 0, 2.4, { turn: 45 }),
  seconds("appeal", 0, 2.4, { turn: 45 }),
  ...["arms", "finger", "leap", "gloves"].map((way, rest) => seconds("shout", 0, 1.8, { turn: 20, rest, name: `shout ${way}` })),
  { name: "refused", turn: 20, at: (k) => ({ pose: "appeal", phase: 1.5 + 3.4 * k, tweak: refused(3.4 * k, 30, 3) }) },
  { name: "given", turn: 20, at: (k) => ({ pose: "appeal", phase: 1.5 + 3 * k, tweak: given(3 * k) }) },
  seconds("unmoved", 0, 2.4, { turn: 20, umpire: true }),
  seconds("catch", 0, 1, { turn: 30, rest: 1.84, name: "high catch" }),
  seconds("keeperWaiting", 2.9, 10.6, { turn: 20, keeper: true }),
  seconds("outFinger", 0, 1, { turn: 20, umpire: true }),
  ...["four", "six", "wide", "noBall", "bye", "legBye"].map((name) => seconds(name, 0, 2.4, { turn: 20, umpire: true })),
  seconds("keeper", 0, 3, { turn: 40, keeper: true }),
  {
    name: "slip",
    turn: 40,
    at: (k) => ({ pose: "ready", phase: k * 2, tweak: (spec) => mixSpecs(spec, SLIP, Math.min(1, 2 * k)) }),
  },
  { name: "keeper up", turn: 20, keeper: true, at: (k) => ({ pose: "keeper", keeper: true, phase: k, tweak: risen(k, 0.4) }) },
  seconds("applaud", 0, 1.2, { turn: 30 }),
  seconds("rueful", 0, 3, { turn: 30 }),
  seconds("huddle", 0, 0.53, { turn: 40 }),
  seconds("dismissed", 0, 1.6, { turn: 30, bat: true }),
  seconds("crumpled", 0, 2.4, { turn: 30, bat: true }),
  seconds("raiseBat", 0, 2.4, { turn: 20, bat: true }),
  seconds("leanOnBat", 0, 7, { turn: 30, bat: true }),
  seconds("run", 0, 1, { bat: true, name: "runner" }),
];

/** Ten moments of a stroke (s from contact), closest together round the hit, and of a bowler's action (s from release). */
const STROKE_TIMES = [-0.22, -0.12, -0.05, 0, 0.05, 0.1, 0.16, 0.24, 0.4, 0.62];
const ACTION_TIMES = [-0.5, -0.27, -0.13, 0, 0.12, 0.24, 0.36, 0.55, 0.85, 1.3];

export const strokeRow = (name) => ({ name, stroke: (i) => sampleBatterMotion(name, STROKE_TIMES[i]) });
/** A trigger ("high", or "high-pull" to see it go into a stroke) from the end of the run-up. */
export function triggerRow(name) {
  const [trigger, stroke] = name.split("-");
  const ready = (t) => {
    const { pose, ...more } = triggerAt(trigger, t, () => BATTER_POSES.stance) ?? { pose: BATTER_POSES.stance };
    return { ...pose, ...more };
  };
  const at = (i) => {
    if (!stroke) return ready(-0.6 + i * 0.08);
    const t = -0.28 + i * 0.03;
    return strokeTimeline(stroke, t, 0.24, ready(t + 0.5), (rel) =>
      sampleGameBatterMotion(stroke, rel, { windowBeforeContact: 0.24 }),
    );
  };
  return { name, stroke: at };
}
/** `times`: ten other moments, to match a clip's frames. */
export const bowlingRow = (name, times = ACTION_TIMES) => ({ name, bowls: (i) => bowlerAction(name, times[i], 1.85) });
