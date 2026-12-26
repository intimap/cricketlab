import { clamp } from "../math.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { RUN_ON } from "./rig/figure-life.js";
import { bowlerAction, actionTimes, markZ } from "./bowler/bowler-action.js";
import { actionOf } from "./bowler/bowler-styles.js";

/**
 * Where the bowler is and what he's doing through a ball: his action (render/bowler/) at the time from
 * release, on his run line for the chosen side. `rig` is what the close view draws him from; `pose` and
 * `phase` are the wide view's tiny figure (render/tiny-figures.js). A wicket's celebration and an appeal
 * are the shared figure's poses (rig null, render/rig/figure-life.js), eased into from his action (`from`).
 */
export function bowlerPose(scene, side) {
  const cur = scene.cur;
  const style = actionOf(scene.inn?.bowler?.p) ?? (scene.spinner ? "offspin" : "medium");
  // A left-armer's lane is the mirror image of a right-armer's, and so is his action (render/bowler/).
  const arm = armOf(scene.inn?.bowler?.p.bowl);
  const lane = bowlingGeometry(scene.spinner, side, arm);
  const times = actionTimes(style);
  const runupDur = cur?.runupDur ?? (scene.spinner ? 1.5 : 2.4);
  const runTime = Math.max(0.3, runupDur + times.takeoff);
  let tr;
  if (!cur || ["setup", "ready", "chooseBowler"].includes(scene.phase)) tr = -runupDur - 1;
  else if (scene.phase === "runup") tr = Math.min(0, cur.tRun - runupDur);
  else tr = cur.t;

  const t = cur?.t ?? 0;
  /** Where his action has him at `at` s from release, and the rig to draw it. */
  const acting = (at) => {
    // His run line eases in from the side of his mark to the crease.
    const k = clamp((at + runupDur) / runupDur);
    const line = at >= times.takeoff ? lane.bodyX : lane.startX + (lane.bodyX - lane.startX) * k * k * (3 - 2 * k);
    const action = bowlerAction(style, at, runTime, scene.now ?? 0);
    return { x: line - action.pelvis.x * arm, z: action.pelvis.z, rig: { action, line, style, arm } };
  };
  // (In the nets he just gets on with the next one.)
  const breaking = scene.ground?.venue?.lanes ? null : breakingOut(scene, cur, acting, arm);
  if (breaking) return breaking;
  const now = acting(tr);
  return {
    x: now.x,
    z: now.z,
    pose: legacyPose(tr, times, runupDur),
    phase: Math.max(0, tr + runupDur) * 3.2,
    rig: now.rig,
    mark: markZ(style, runTime),
  };
}

/** How long (s) he takes to break out of his action, and how far (m) he runs on down and off the pitch with a wicket. */
const BREAK = 0.22;
const ON = { down: 3.4, off: 1.5 };

/**
 * Out of his action and into a celebration or an appeal, from wherever it had got him to: null if he's done
 * neither. He stays where he appealed from until the ball's over, and celebrates from there if it's given.
 */
function breakingOut(scene, cur, acting, arm) {
  if (!cur?.delivery) return null;
  const { t } = cur;
  const res = cur.play?.res;
  const appealed = res?.padHit && (res.lbw || res.lbwNote) && t > res.start.t ? res.start.t : null;
  const won = cur.done?.rec.wicket && scene.phase !== "flight" ? (cur.wonAt ?? t) : null;
  if (appealed === null && won === null) return null;
  const from = acting(appealed ?? won);
  const wait = scene.phase === "return" ? scene.phaseT : 0;
  if (won === null) {
    // The ball's clock stops with the ball: over the umpire's decision and a review the shouting's done.
    const over = { appeal: scene.phaseT, decision: 1.2 + scene.phaseT }[scene.phase] ?? (cur.onField === undefined ? 0 : 3);
    const since = t - appealed + over + wait;
    return { x: from.x, z: from.z, pose: "appeal", phase: since, rig: null, from: leaving(from.rig, since) };
  }
  const since = t - won + wait;
  const k = clamp(since / RUN_ON);
  const gone = k * (2 - k);
  return {
    x: from.x + ON.off * arm * gone,
    z: from.z - ON.down * gone,
    pose: "wicket",
    phase: since,
    rig: null,
    from: appealed === null ? leaving(from.rig, since) : null,
  };
}

const leaving = (rig, since) => (since < BREAK ? { rig, k: clamp(since / BREAK) } : null);

/** The tiny figure's pose for the same moment. */
function legacyPose(tr, times, runupDur) {
  if (tr < -runupDur) return "stand";
  if (tr < times.takeoff) return "run";
  if (tr < times.bfc) return "bound";
  if (tr < times.f1) return "release";
  if (tr < times.f4) return "follow";
  return "walk";
}
