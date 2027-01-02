import { CREASE } from "../sim/geometry.js";
import { STRIKER_X } from "./batter-pose.js";
import { unmoved } from "./appeals.js";
import { signalled } from "./umpire-signals.js";

/** What the people with nothing to do with the ball make of it: the umpire, and the batter at the other end. */

/** Is the striker out, and the ball over? */
export function strikerOut(scene) {
  const { cur } = scene;
  return !!(cur?.play && cur.done?.rec.wicket?.batter === cur.play.striker && scene.phase !== "flight" && !scene.nets);
}

/** Pitched nearer his stumps than this (m), the ball that bowled him was a yorker. */
const YORKED = 2.6;

/** Somebody out, before he walks: down in a heap if a yorker's bowled him. */
export function dejected(scene) {
  const { cur } = scene;
  const yorked = cur?.done?.rec.wicket?.how === "bowled" && cur.delivery?.pitchedAt?.z < YORKED;
  return { pose: yorked ? "crumpled" : "dismissed", phase: scene.phase === "after" ? scene.phaseT : 3 };
}

/** The bowler's end umpire: his signal, or watching with his hands together in front of him. */
export const umpireNow = (scene) => signalled(scene) ?? unmoved(scene) ?? { pose: "stand", phase: scene.now, rest: "front" };

/** A batter waiting: leaning on his bat between balls, up off it as the bowler comes in. `i`: 0 the striker, 1 his partner. */
export function waiting(scene, i = 1) {
  const live = scene.phase === "runup" || scene.phase === "flight";
  return live ? { pose: "stand", phase: scene.now + 6 * i } : { pose: "leanOnBat", phase: scene.now + 6 * i };
}

/** A batter who's just got to fifty or a hundred, or either of the pair who've just won it, his bat up to the crowd: { pose, phase }, or null. `bat`: his place in the order. */
export function raising(scene, bat) {
  const { cur, phase, phaseT } = scene;
  if (phase !== "after" || !cur?.done || cur.done.rec.wicket) return null;
  if (cur.done.rec.moment?.kind === "winningRuns" && cur.play?.live?.runners?.some((r) => r.bat === bat))
    return { pose: "raiseBat", phase: Math.max(0, phaseT - 0.4) };
  if (cur.play?.striker !== bat) return null;
  const reached = cur.done.applied?.milestones?.some((m) => /^(FIFTY|HUNDRED)/.test(m));
  return reached ? { pose: "raiseBat", phase: Math.max(0, phaseT - 0.4) } : null;
}

/** After a six the striker wanders this far down the pitch (m), at this pace (m/s), from this long after it's gone over (s). */
const STROLL = { far: 3.2, pace: 1, from: 0.35 };

/** The striker strolling out of his crease to watch his six land: { at (the world), way }, or null. */
export function strolling(scene, w) {
  const { cur } = scene;
  const live = cur?.play?.live;
  const six = live?.events.find((e) => e.type === "six" && e.t <= live.t);
  if (!six || cur.done?.rec.wicket || raising(scene, cur.play.striker)) return null;
  // (The ball in play's own clock stops soon after: from there it's the scene's.)
  cur.sixAt ??= scene.now;
  const gone = Math.min(STROLL.far, (scene.now - cur.sixAt - STROLL.from) * STROLL.pace);
  return gone > 0 ? { at: { x: STRIKER_X * w, z: CREASE + gone }, way: { x: 0.25 * w, z: 1 }, there: gone >= STROLL.far } : null;
}

/** How fast (m/s) somebody out walks off, and where the pavilion is (the striker's frame). */
const WALK_OFF = 1.5;
const PAVILION = { x: -30, z: 75 };

/** The batter who's out on his way off: { at: { x, z } (the world), way, gone (m) }, or null till he goes. */
export function walkingOff(scene, w) {
  const from = scene.walkOff;
  const gone = from ? (scene.now - from.t0) * WALK_OFF : 0;
  if (gone <= 0) return null;
  const way = { x: (PAVILION.x - from.x) * w, z: PAVILION.z - from.z };
  const far = Math.hypot(way.x, way.z);
  return { at: { x: from.x * w + (way.x / far) * gone, z: from.z + (way.z / far) * gone }, way, gone };
}
