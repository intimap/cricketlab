import { appealNow } from "../render/bowler-motion.js";
import { KEEPER_SHOUT, TRUDGE } from "../render/rig/figure-appeals.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { STRIKER_X } from "./batter-pose.js";
import { activeWicketSide } from "./bowling-side.js";

/**
 * The fielding side going up for an LBW with the bowler (render/bowler-motion.js), each in his own time and his own
 * way, and what they make of the umpire's answer. Only how it looks: who's out is settled elsewhere.
 */

/** Further from the bat than this (m) he can't tell, and leaves it to the others. */
const EARSHOT = 32;
/** How long after the ball hits the pad the nearest goes up, later for each metre, and the most luck adds (s). */
const LATE = { least: 0.1, metre: 0.012, most: 0.28 };
/** How long they're cross about it (s), and pleased about it. */
const CROSS = 1.9;
const PLEASED = 2.6;
/** The answer takes this long to sink in: his finger on its way up, or not coming (s). */
const SINKS_IN = { no: 0.35, yes: 0.45 };

/** The ball's hit his pad and they're all up. */
export const goUp = (scene) => (scene.cur.upAt = scene.now);

/** The umpire's answered (or nobody asked him): `out`. Again, if a review changes it. */
export function answer(scene, out) {
  const { cur, now } = scene;
  // (After a review his finger's up already: once is enough.)
  const again = cur.refusedAt !== undefined || cur.givenAt !== undefined;
  cur.fingerAt = out ? now - (again ? 1 : 0) : undefined;
  cur.refusedAt = out ? undefined : now + SINKS_IN.no;
  cur.givenAt = out ? now + SINKS_IN.yes : undefined;
}

/** A number of his own from 0 to 1, the same all through the ball. */
const own = (f) => ((f.idx * 7919) % 97) / 97;

/** What `f` (who isn't the bowler, and has nothing to do with the ball) is doing about it: { pose, phase, way, ... }, or null. */
export function shouting(scene, f) {
  const up = f.role === "bowler" ? null : appealNow(scene);
  if (!up) return null;
  const far = Math.hypot(f.pos.x - STRIKER_X, f.pos.z - CREASE);
  const t = up.since - LATE.least - LATE.metre * far - LATE.most * own(f);
  if (far > EARSHOT || t < 0) return null;
  const { umpireX } = bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(scene.inn.bowler?.p.bowl));
  const way = { x: umpireX - f.pos.x, z: PITCH_LENGTH + 2.4 - f.pos.z };
  if (up.yes !== null)
    return up.yes < PLEASED ? { pose: "celebrate", phase: scene.now + f.idx * 0.21, rest: f.idx % 3, way } : null;
  const no = up.no === null ? -1 : up.no - 0.3 * own(f);
  if (no > CROSS) return null;
  // Hands on heads, or just on hips.
  if (no > 0)
    return f.idx % 2 ? { pose: "rueful", phase: no * 1.2, way } : { pose: "stand", phase: scene.now + f.idx, rest: "hips", way };
  return { pose: "shout", phase: t, rest: f.role === "keeper" ? KEEPER_SHOUT : f.idx % 3, way };
}

/** The umpire having turned it down: { pose, phase }, or null. */
export function unmoved(scene) {
  const no = appealNow(scene)?.no ?? null;
  return no !== null && no < TRUDGE.from + 4 ? { pose: "unmoved", phase: no } : null;
}
