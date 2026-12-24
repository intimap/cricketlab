import { viewFacing } from "../render/camera.js";
import { MID_PITCH } from "../sim/geometry.js";
import { bowlerState } from "./match-positions.js";

/**
 * The fielders after a wicket: they run in to whoever got him, from wherever they were, and jump about in a ring round
 * him until it's time to go back (scenes/match-ball.js updateReturn). Moves them only once the ball's over and scored.
 */

/** How long whoever got him has to himself, and the most the rest hang back before going to him (s). */
const ALONE = 0.35;
const LATE = 0.5;
/** How fast they run in (m/s), and how far from him the ring stands (m), a little wider the more there are. */
const RUN = 5.6;
const RING = { first: 0.95, each: 0.05 };
/** Slowing up over the last of it (m). */
const SLOWING = 1.6;

/** Whose wicket it is: the catcher, the keeper for a stumping, whoever broke the stumps, or the bowler. */
export function heroOf(live, how) {
  const last = (type) => live.events.findLast((e) => e.type === type)?.fielder;
  const idx = how === "caught" ? last("catch") : how === "runout" ? last("runout") : how === "stumped" ? 0 : undefined;
  return live.fielders[idx] ?? live.fielders.find((f) => f.role === "bowler");
}

/**
 * The way he turns as they come to him, from `at` (the world), and so where a camera on him wants to be: back towards the
 * middle, the crowd behind him, or down the ground if he's in it. In radians.
 */
export const turnedTo = (at) => (Math.hypot(at.x, at.z - MID_PITCH) > 14 ? Math.atan2(-at.x, MID_PITCH - at.z) : 0.4);

/** Move them on `dt` s. */
export function gatherRound(scene, dt) {
  const { cur, phaseT } = scene;
  const live = cur.play.live;
  const hero = heroOf(live, cur.done.rec.wicket.how);
  // The bowler runs on down the pitch celebrating (render/bowler-motion.js): the others go where he's going.
  const w = viewFacing();
  const bowler = hero.role === "bowler" ? bowlerState(scene) : null;
  const centre = bowler ? { x: bowler.x * w, z: bowler.z } : { x: hero.pos.x, z: hero.pos.z };
  hero.hailed = turnedTo({ x: centre.x * w, z: centre.z });
  const coming = live.fielders.filter((f) => f.state === "celebrate" && f !== hero);
  if (bowler) step(hero, centre, dt, 7);
  // Each takes the side of the ring he comes from, the angles then shared out evenly.
  const order = (cur.ringed ??= Object.fromEntries(
    coming
      .map((f) => ({ idx: f.idx, angle: Math.atan2(f.pos.x - centre.x, f.pos.z - centre.z) }))
      .sort((a, b) => a.angle - b.angle)
      .map(({ idx }, i, all) => [idx, all[0].angle + (i / all.length) * Math.PI * 2]),
  ));
  const ring = RING.first + RING.each * coming.length;
  for (const f of coming) {
    if (phaseT < ALONE + ((f.idx * 0.37) % 1) * LATE) continue;
    const angle = order[f.idx] ?? 0;
    const spot = { x: centre.x + Math.sin(angle) * ring, z: centre.z + Math.cos(angle) * ring };
    const left = step(f, spot, dt, RUN);
    f.joining = left > 0.25;
    f.joined = f.joining ? null : centre;
  }
}

/** A step towards `to`; returns how far (m) there is left. */
function step(f, to, dt, speed) {
  const dx = to.x - f.pos.x;
  const dz = to.z - f.pos.z;
  const far = Math.hypot(dx, dz);
  if (far < 1e-3) return 0;
  const go = Math.min(far, speed * Math.min(1, 0.25 + far / SLOWING) * dt);
  f.pos = { ...f.pos, x: f.pos.x + (dx / far) * go, z: f.pos.z + (dz / far) * go };
  if (far > 0.3) f.heading = Math.atan2(dx, dz);
  return far - go;
}
