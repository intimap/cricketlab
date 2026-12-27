import { clamp, easeOut } from "../math.js";
import { BATTER_POSES, lerpPose } from "../render/batter/batter-rig.js";

/**
 * What a batter does with himself as the bowler lets go: his trigger movement, and his own for good. Most stay still
 * or press; a few go down in a deep crouch with the bat picked up high behind them, and hop into place as the ball's
 * on its way. The picture only (sim/feet.js is where his feet count).
 */

/** Each one's pose, from when he starts it and how long it takes (s from release), and the bat's fade into a stroke. */
const TRIGGERS = {
  still: { pose: BATTER_POSES.trigger, from: -0.35, over: 0.2 },
  press: { pose: { px: 12, py: -49, angle: 46, step: 0.7, lean: 4, back: 0.2, drop: 2 }, from: -0.42, over: 0.3 },
  high: {
    pose: { px: 13, py: -64, angle: 138, step: 0.1, lean: 3, back: 1, drop: 8, plane: 0.6 },
    from: -0.62,
    over: 0.42,
    blendIn: 0.2,
  },
};
/** With the player batting, the bat waits for his step (the step is the backswing), so it's only half picked up. */
const HALF_UP = { px: 13, py: -51, angle: 62, plane: 0.75 };
/** The high one's hop: the back foot goes back and across, then the front one after it (s from release, how long, how high). */
const HOP = { back: [-0.2, 0.17, 4.5], front: [-0.06, 0.16, 3.5] };

/** Free-swinging and strong (sim/teams.js skills), he's likelier to pick it up high; watchful, to stay still. */
const FLAIR = 1.1;

/** The trigger this batter (sim/teams.js) has for good, from his name and how he bats. */
export function triggerOf(player) {
  const { aggression = 0.5, power = 0.5 } = player?.bat ?? {};
  const own = [...(player?.name ?? "")].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % 5;
  if (aggression + power > FLAIR + (own < 2 ? 0 : 0.25)) return "high";
  return own % 2 ? "press" : "still";
}

const arc = (t, [from, long, high]) => high * Math.sin(Math.PI * clamp((t - from) / long));

/**
 * The striker into his trigger at ball time t: { pose, blendIn, frontLift, backLift }, or null before he's started.
 * `waiting(now, much)` is his stance and its habits, dying away.
 */
export function triggered(scene, t, waiting) {
  const { inn } = scene;
  const name = triggerOf(inn?.bat?.[inn.striker]?.p);
  return triggerAt(name, t, (much) => waiting(scene.now, much), scene.human === "bat");
}

/** The same for the trigger called `name`: `stance(much)` what he's moving from, `held` the bat waiting for his step. */
export function triggerAt(name, t, stance, held = false) {
  const { pose, from, over, blendIn } = TRIGGERS[name];
  if (!(t > from)) return null;
  const k = (t - from) / over;
  const high = name === "high";
  const to = high && held ? { ...pose, ...HALF_UP } : pose;
  return {
    pose: lerpPose(stance(1 - k), to, easeOut(k)),
    blendIn,
    frontLift: high ? arc(t, HOP.front) : name === "press" ? arc(t, [from, over, 2]) : 0,
    backLift: high ? arc(t, HOP.back) : 0,
  };
}
