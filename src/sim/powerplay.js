import { PITCH_LENGTH } from "./geometry.js";

/**
 * The fielding circle in limited-overs games: how many may stand outside it, and when. Two through the
 * powerplay (the first six of 20 overs, or ten of 50), four through the middle of a 50-over innings, else
 * five. A game cut by rain keeps the shares. Tests and practice have no limit.
 */

/** The ring: 30 yards from each middle stump, the two half-circles joined by straight lines. */
export const RING = 27.43;
/** Someone brought in to the ring stands this far inside it (m). */
const INSIDE_BY = 1;

const limited = (inn) => inn.tempo > 0 && !inn.test && !inn.nets && Number.isFinite(inn.oversLimit);

/** Overs of powerplay in an innings of `overs`. */
export const powerplayOvers = (overs) => Math.max(1, Math.round(overs * (overs <= 20 ? 0.3 : 0.2)));

/** Is the powerplay on (for the over now being bowled)? */
export const inPowerplay = (inn) => limited(inn) && inn.overNo < powerplayOvers(inn.oversLimit);

/** The most fielders allowed outside the ring for this over. */
export function deepLimit(inn) {
  if (!limited(inn)) return Infinity;
  if (inPowerplay(inn)) return 2;
  return inn.oversLimit > 20 && inn.overNo < inn.oversLimit * 0.8 ? 4 : 5;
}

/** The nearest point to `pos` on the line between the two middle stumps: the ring is RING from it. */
const spine = (pos) => ({ x: 0, z: Math.min(PITCH_LENGTH, Math.max(0, pos.z)) });

export function outsideRing(pos) {
  const s = spine(pos);
  return Math.hypot(pos.x - s.x, pos.z - s.z) > RING;
}

/** `pos` brought in just inside the ring, if it's outside. */
export function insideRing(pos) {
  if (!outsideRing(pos)) return pos;
  const s = spine(pos);
  const k = (RING - INSIDE_BY) / Math.hypot(pos.x - s.x, pos.z - s.z);
  return { x: s.x + (pos.x - s.x) * k, z: s.z + (pos.z - s.z) * k };
}

export const countOutside = (placements) => placements.filter((p) => outsideRing(p.pos)).length;

/** `placements` with no more than `limit` outside the ring: the first listed stay out, the rest come in, renamed. */
export function withinLimit(placements, limit, nameAt) {
  let out = 0;
  return placements.map((p) => {
    if (!outsideRing(p.pos) || ++out <= limit) return p;
    const pos = insideRing(p.pos);
    return { name: nameAt(pos), pos };
  });
}

/** Where fielder `idx` may go: `pos`, or the ring if there are already as many out as allowed. */
export function allowedSpot(inn, idx, pos) {
  if (!outsideRing(pos)) return pos;
  const others = countOutside(inn.placements.filter((_, i) => i !== idx));
  return others < deepLimit(inn) ? pos : insideRing(pos);
}
