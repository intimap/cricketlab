import { mixSpecs, ELBOWS_OUT } from "../render/rig/figure-moves.js";
import { RUN_LENGTH } from "../sim/geometry.js";
import { moving } from "./figure-life.js";

/**
 * A batter running between the wickets, for every view: flat out, reaching the bat in along the turf as he gets to
 * his crease, turning low on it, or diving and getting up. From the ball in play's own runner (sim/running.js).
 */

/** The bat goes out from this far short of the crease (m), and he's down on it this long after (s). */
const REACH_FROM = 2.6;
const TURN = 0.42;
/** The last of the time he's down after a dive he spends getting up (s). */
const UP = 0.55;

const smooth = (k) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};

/** The bat slid in ahead of him, low, on the end of a long arm. (It's in his left hand.) */
const SLIDING = {
  pitch: 40,
  curl: 14,
  look: [0, -8],
  hands: [
    [-0.2, 0.62, 0.86],
    [0.34, 0.98, -0.12],
  ],
  elbows: ELBOWS_OUT,
  bat: [0, -0.52, 0.86],
};
/** Turning: down on one leg with the bat grounded behind him, already looking where he's going next. */
const TURNING = {
  pelvis: [0, 0.72, -0.1],
  hips: 40,
  shoulders: 50,
  pitch: 34,
  curl: 14,
  look: [-20, -6],
  feet: [
    [-0.3, 0, 0.36],
    [0.24, 0, -0.26],
  ],
  toes: [0, 20],
  hands: [
    [-0.36, 0.56, 0.6],
    [0.3, 0.96, 0.1],
  ],
  elbows: ELBOWS_OUT,
  bat: [-0.1, -0.7, 0.66],
};

/** Walking off with his head down and the bat under his arm. */
export const trudging = (spec) => ({
  ...spec,
  pitch: spec.pitch + 7,
  look: [spec.look[0] * 0.5, 26],
  hands: [spec.hands[0], spec.hands[1]],
  bat: [0.05, -1, 0.1],
});

/** What runner `r` (`i` of the pair) is doing at `at` (the world): { pose, phase, ..., way }, or null if he's waiting. */
export function runnerCast(scene, live, r, i, kit, at) {
  const along = (r.target ?? r.from) === 1 ? 1 : -1;
  const way = { x: 0, z: along };
  const downUntil = r.downUntil ?? 0;
  if (r.diving) return { pose: "dive", phase: 0, way };
  if (live.t < downUntil - UP) return { pose: "dive", phase: 1, way };
  if (live.t < downUntil) return { pose: "getUp", phase: 1 - (downUntil - live.t) / UP, way, side: i ? 1 : -1 };
  const run = moving(scene, `runner${i}`, kit, at, { start: i * 0.5 });
  if (r.target !== null && live.t >= (r.startAt ?? 0)) {
    const left = Math.abs(r.target - r.progress) * RUN_LENGTH;
    const k = smooth(1 - (left - 0.4) / REACH_FROM);
    const bat = { bat: [0, -0.5, 1] };
    return { ...run, way, tweak: (spec) => mixSpecs({ ...bat, ...run.tweak(spec) }, SLIDING, k) };
  }
  // Just home, or about to go again: down over the bat, turning to look for another.
  const waited = r.target !== null ? 0 : live.t - (live.idleSince ?? 0);
  if (r.target === null && (!live.runsAttempted || waited > TURN || r.from === (i === 0 ? 0 : 1)) && !live.running) return null;
  if (r.target !== null && live.runsAttempted === 1) return null;
  const k = 1 - smooth((waited - TURN * 0.5) / (TURN * 0.5));
  return { ...run, way, tweak: (spec) => mixSpecs({ bat: [0, -0.5, 1], ...spec }, TURNING, k) };
}
