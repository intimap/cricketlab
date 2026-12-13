import { facingOf } from "./handedness.js";
import { BOUNDARY, MID_PITCH } from "./geometry.js";

/**
 * The innings' charts: every ball's pitching spot and, off the bat, where the shot got to, kept in the
 * world's frame (the striker's frame turned back by his hand) so right- and left-handers share one picture.
 * render/innings-charts.js draws them; the filter picks whose balls (everyone, one batter or one bowler).
 */

const toWorld = (p, facing) => (p ? { x: p.x * facing, z: p.z } : null);

/** One ball for the charts, from the scorebook record (sim/match.js) and the batter on strike. */
export function chartBall(rec, batter) {
  const facing = facingOf(batter?.p);
  return {
    striker: rec.striker,
    bowler: rec.bowler,
    facing,
    pitched: toWorld(rec.pitched, facing),
    reach: rec.extra?.type === "wd" ? null : toWorld(rec.reach, facing),
    runs: rec.runsBat,
    boundary: rec.boundary && rec.runsBat === rec.boundary ? rec.boundary : 0,
    wicket: !!rec.wicket,
    beaten: !!rec.beatBat,
    extra: !rec.legal,
  };
}

/** The filters in order: ALL, then each batter who has batted, then each bowler who has bowled. */
export function chartFilters(inn) {
  const filters = [{ kind: "all", label: "ALL" }];
  inn.bat.forEach((b, i) => {
    if (b.batted) filters.push({ kind: "bat", index: i, label: b.p.short.toUpperCase() });
  });
  inn.bowl.forEach((b, i) => {
    if (b.balls) filters.push({ kind: "bowl", index: i, label: b.p.short.toUpperCase() });
  });
  return filters;
}

/** The balls a filter keeps. */
export function chartBalls(inn, filter) {
  const all = inn.chart ?? [];
  if (!filter || filter.kind === "all") return all;
  return all.filter((b) => (filter.kind === "bat" ? b.striker : b.bowler) === filter.index);
}

/** The shots worth a line on the wagon wheel: runs off the bat or a wicket, and where they got to. */
export function wagonShots(balls) {
  return balls.filter((b) => b.reach && (b.runs > 0 || b.wicket));
}

/** Runs off the bat on each side of the wicket (from a right-hander's off side, in the world's frame). */
export function sideSplit(balls) {
  let off = 0;
  let leg = 0;
  for (const b of balls) {
    if (!b.reach || !b.runs) continue;
    // Off side is the batter's own: + x for a right-hander, - x for a left-hander.
    if (b.reach.x * b.facing >= 0) off += b.runs;
    else leg += b.runs;
  }
  return { off, leg };
}

/** A shot's end point kept inside the rope (a six lands beyond it), for drawing. */
export function insideRope(p) {
  const dz = p.z - MID_PITCH;
  const d = Math.hypot(p.x, dz);
  if (d <= BOUNDARY) return p;
  const k = BOUNDARY / d;
  return { x: p.x * k, z: MID_PITCH + dz * k };
}
