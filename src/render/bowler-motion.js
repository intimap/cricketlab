import { clamp } from "../math.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { RUN_ON } from "./rig/figure-life.js";
import { given, refused, TRUDGE } from "./rig/figure-appeals.js";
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

  /** Where his action has him at `at` s from release, and the rig to draw it. */
  const acting = (at) => {
    // His run line eases in from the side of his mark to the crease.
    const k = clamp((at + runupDur) / runupDur);
    const line = at >= times.takeoff ? lane.bodyX : lane.startX + (lane.bodyX - lane.startX) * k * k * (3 - 2 * k);
    const action = bowlerAction(style, at, runTime, scene.now ?? 0);
    return { x: line - action.pelvis.x * arm, z: action.pelvis.z, rig: { action, line, style, arm } };
  };
  // (In the nets he just gets on with the next one.)
  const breaking = scene.ground?.venue?.lanes ? null : breakingOut(scene, cur, acting, arm, lane);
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

/** When the shouting stops for a review (and a wicket has its own celebration). */
const SHOUTING = new Set(["flight", "appeal", "decision", "after", "return"]);

/**
 * An LBW shout now: { since (s since the ball hit the pad), no, yes (s since the umpire said so, or null) }, or null if
 * there isn't one. (scenes/appeals.js notes the times on `cur`, by the scene's clock: the ball's stops when it's dead.)
 */
export function appealNow(scene) {
  const { cur, now = 0 } = scene;
  const res = cur?.play?.res;
  if (!cur?.delivery || !res?.padHit || !(res.lbw || res.lbwNote) || !(cur.t > res.start.t)) return null;
  // (With the camera still in on him and the umpire, scenes/hero-camera.js, he stays there till it cuts away.)
  const celebrating = cur.done?.rec.wicket && scene.phase !== "flight" && scene.camera?.shot !== "asking";
  if (!SHOUTING.has(scene.phase) || celebrating) return null;
  const ago = (at) => (at === undefined || now < at ? null : now - at);
  return { since: ago(cur.upAt) ?? cur.t - res.start.t, no: ago(cur.refusedAt), yes: ago(cur.givenAt) };
}

/** He spins round on the umpire between these (s from the shout). */
const SPIN = { from: 0.16, to: 0.62 };
/** Turned down, he walks back past the umpire this far (m) outside him, and pulls up this far short of the far end of it. */
const PAST = { wide: 1.15, z: 20.6 };
const ease = (k) => k * k * (3 - 2 * k);

/** His appeal: where he is, which way he faces (`way`, the world) and the change to the pose for the answer he gets. */
function appealing(shout, from, arm, umpireX) {
  const { since, no, yes } = shout;
  const at = { x: from.x, z: from.z };
  const umpire = { x: umpireX, z: 22.5 };
  const turn = ease(clamp((since - SPIN.from) / (SPIN.to - SPIN.from)));
  const angleTo = (to) => Math.atan2(to.x - at.x, to.z - at.z);
  // 0 is up the pitch at the umpire, half a turn is at the batter: round whichever way is shorter.
  const facing = angleTo(umpire);
  let angle = facing + (facing > 0 ? 1 : -1) * (Math.PI - Math.abs(facing)) * (1 - turn);
  let tweak = null;
  if (no !== null) {
    const to = { x: umpire.x + Math.sign(from.x - umpire.x || arm) * PAST.wide, z: PAST.z };
    const far = Math.hypot(to.x - at.x, to.z - at.z);
    const gone = Math.max(0, no - TRUDGE.from) * TRUDGE.pace;
    const stop = TRUDGE.from + far / TRUDGE.pace;
    const k = clamp(gone / far);
    const going = angleTo(to);
    angle += (going - angle) * ease(clamp((no - TRUDGE.from + 0.25) / 0.5));
    at.x += (to.x - from.x) * k;
    at.z += (to.z - from.z) * k;
    // His eyes stay on the umpire as he goes by. (The pose turns its head to its own right.)
    tweak = refused(no, ((angle - angleTo(umpire)) * 180 * arm) / Math.PI, stop);
  } else if (yes !== null) tweak = given(yes);
  return { ...at, way: { x: Math.sin(angle), z: Math.cos(angle) }, side: arm, tweak };
}

/**
 * Out of his action and into a celebration or an appeal, from wherever it had got him to: null if he's done
 * neither. He stays where he appealed from until the ball's over, and celebrates from there if it's given.
 */
function breakingOut(scene, cur, acting, arm, lane) {
  if (!cur?.delivery) return null;
  const { t } = cur;
  const res = cur.play?.res;
  const shout = appealNow(scene);
  const appealed = res?.padHit && (res.lbw || res.lbwNote) && t > res.start.t ? res.start.t : null;
  const won = cur.done?.rec.wicket && scene.phase !== "flight" ? (cur.wonAt ?? t) : null;
  if (appealed === null && won === null) return null;
  const from = acting(appealed ?? won);
  if (won === null || shout) {
    // Over a review the shouting's done.
    if (!shout) return { x: from.x, z: from.z, pose: "stand", phase: scene.now ?? 0, rest: "hips", rig: null };
    const { since } = shout;
    return {
      ...appealing(shout, from, arm, lane.umpireX),
      pose: "appeal",
      phase: since,
      rig: null,
      from: leaving(from.rig, since),
    };
  }
  const wait = scene.phase === "return" ? scene.phaseT : 0;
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
