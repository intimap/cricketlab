import { mixSpecs } from "../render/rig/figure-moves.js";
import { taking } from "../render/rig/figure-fielding.js";
import { joining } from "../render/rig/figure-signals.js";
import { playerKit } from "../render/sprites.js";
import { fielderPose } from "../render/tiny-figures.js";
import { fieldingMove } from "./fielding-moves.js";
import { turnedTo } from "./huddle.js";
import { raising } from "./reactions.js";
import { shouting } from "./appeals.js";
import { cutaway } from "./cutaways.js";
import { easingUp } from "./close-catchers.js";
import { celebrating, facing, flowing, idling, keeping, moving } from "./figure-life.js";

/**
 * A fielder with the ball in play, as render/figures.js wants him, for both of the poster's views (scenes/wide-cast.js,
 * poster-view.js): running at the speed he's going, his hands to the ball, celebrating, or waiting and watching.
 */

/** Slower than this (m/s) he's standing, not running. */
const STILL = 0.5;
/** How long he rues one he's put down, or that's beaten him to the rope (s). */
const RUE = 4.2;
/** After a dropped catch, how soon the camera finds whoever dropped it (s after the ball's dead). */
export const RUE_AT = 0.5;
/** The way the bowler looks when the camera cuts to him between balls: down the pitch, not quite into it (radians). */
export const BOWLER_WAY = Math.PI - 0.35;

/** { kit, pose, phase, way: { x, z } (the way he faces in the world), ... }; `w` turns the sim's x into the world's; `seen`: where he's drawn, if that's not where he is. */
export function fielderCast(scene, f, live, w, seen = null) {
  const kit = playerKit(scene.kitBowl, f.player);
  const doing = now(scene, f, live, kit, seen ?? { x: f.pos.x * w, z: f.pos.z }, w);
  const { ball } = live;
  // With nothing to do, his eyes and his chest stay on the ball.
  const way = doing.way ?? { x: ball.pos.x - f.pos.x, z: ball.pos.z - f.pos.z };
  const one = { kit, keeper: f.role === "keeper", idx: f.idx, ...doing };
  return { ...flowing(scene, f, one), way: facing(`fielder${f.idx}`, scene.now, { x: way.x * w, z: way.z }) };
}

function now(scene, f, live, kit, at, w) {
  const run = moving(scene, `fielder${f.idx}`, kit, at, { speed: f.curSpeed, start: f.idx * 0.37 });
  const heading = f.heading == null ? undefined : { x: Math.sin(f.heading), z: Math.cos(f.heading) };
  const move = fieldingMove(scene.cur, live, f);
  if (move?.pose === "take") {
    if (run.own.speed > STILL) return { ...reaching(run, move), way: f.curSpeed > 3 ? heading : move.way };
    const waiting = f.role === "keeper" ? keeping(scene) : { ...idling(scene, f.idx), pose: "ready" };
    return { ...rising(waiting, move), way: move.way };
  }
  if (move) return move;
  if (f.role === "bowler" && cutaway(scene) === "bowler")
    return {
      ...idling(scene, f.idx),
      pose: "stand",
      rest: "hips",
      way: { x: Math.sin(BOWLER_WAY) * w, z: Math.cos(BOWLER_WAY) },
    };
  const doing = fielderPose(f, live.t, scene.phase);
  const since = live.t - f.stateAt;
  if (doing === "celebrate") {
    if (f.joining) return { ...run, way: heading, tweak: (spec) => joining(run.tweak(spec)) };
    if (f.joined) return { pose: "huddle", phase: scene.now, way: { x: f.joined.x - f.pos.x, z: f.joined.z - f.pos.z } };
    // Whoever got him turns to the others.
    const hailed = f.hailed != null && scene.phase === "after" ? { x: Math.sin(f.hailed) * w, z: Math.cos(f.hailed) } : undefined;
    return { ...celebrating(scene, f, since), way: hailed };
  }
  if (doing === "run" || run.own.speed > 1.2)
    return f.curSpeed > STILL || run.own.speed > STILL ? { ...run, way: heading } : idle(scene, f, live);
  if (doing === "dive" || doing === "down") return { pose: "down", phase: 1 };
  const shout = shouting(scene, f);
  if (shout) return { ...shout, way: shout.way };
  const spilt = scene.phase === "after" && scene.phaseT > RUE_AT && live.events.findLast((e) => e.type === "drop")?.fielder;
  if (spilt === f.idx) {
    // The camera's cut to him (scenes/hero-camera.js): he turns its way, and his hands go to his head.
    const to = turnedTo({ x: f.pos.x * w, z: f.pos.z });
    return { pose: "rueful", phase: scene.phaseT - RUE_AT + 0.35, way: { x: Math.sin(to) * w, z: Math.cos(to) } };
  }
  const rueing = missed(live, f);
  if (rueing !== null) return { pose: "rueful", phase: rueing };
  if (scene.phase === "after" && (scene.cur.done?.rec.wicket || raising(scene, scene.cur.play.striker)))
    return { pose: "applaud", phase: scene.phaseT + f.idx * 0.13 };
  if (f.role === "keeper" && doing !== "idle") return keeping(scene);
  return doing === "idle" ? idle(scene, f, live) : { ...idling(scene, f.idx), pose: "ready" };
}

/** Nothing to do: the catchers come up out of their crouch, and a bowler who's been hit away has his hands on his hips. */
function idle(scene, f, live) {
  const one = { ...idling(scene, f.idx), pose: "stand" };
  const hit = f.role === "bowler" && live.events.some((e) => (e.type === "four" || e.type === "six") && e.t <= live.t);
  return hit ? { ...one, rest: "hips" } : easingUp(scene, f.pos, live.t - (scene.cur.play?.res.start.t ?? 0), one);
}

/** Running, with his top half going down (or up) for the ball, and his feet slowing for it last of all. */
function reaching(run, { reach, rest }) {
  const hands = taking(rest);
  const late = Math.max(0, (reach - 0.45) / 0.55);
  return {
    ...run,
    tweak: (spec) => {
      const from = run.tweak(spec);
      const feet = mixSpecs(from, hands, late);
      return { ...mixSpecs(from, hands, reach), feet: feet.feet, toes: feet.toes, hips: feet.hips, hipRoll: feet.hipRoll };
    },
  };
}

/** The same from a standstill: up out of his crouch for it. */
const rising = (one, { reach, rest }) => ({
  ...one,
  tweak: (spec) => mixSpecs(one.tweak ? one.tweak(spec) : spec, taking(rest), reach),
});

/** Seconds since he dropped it, let it through, or saw it over the rope with the chase his: null if none of those. */
function missed(live, f) {
  let at = null;
  for (const e of live.events) {
    if (e.fielder === f.idx && (e.type === "drop" || e.type === "misfield" || e.type === "fumble")) at = e.t + 0.5;
    if ((e.type === "four" || e.type === "six") && f.job === "chase") at = e.t;
  }
  const since = at === null ? -1 : live.t - at;
  return since >= 0 && since < RUE ? since : null;
}
