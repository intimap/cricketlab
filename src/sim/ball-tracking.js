import { BALL_RADIUS, STUMPS_HALF_WIDTH, STUMPS_HEIGHT } from "./geometry.js";
import { crossingAtZ, hitsStumps } from "./delivery.js";

/**
 * What the ball tracking shows of an LBW: the three checks in words, the ball's path in two parts (as it came, and as it
 * would have gone on) and how it met the stumps, or by how much it missed. It only describes what sim/batting.js has
 * already decided (sim/match.js tracking is the verdict), in the striker's frame, metres and seconds.
 */

/** Pitched or struck further across than this (m from the middle), it's outside the line. As sim/batting.js has them. */
const PITCHED_WIDE = STUMPS_HALF_WIDTH + BALL_RADIUS;
const STRUCK_WIDE = STUMPS_HALF_WIDTH + BALL_RADIUS / 2;
/** A path's points are this many samples apart. */
const EVERY = 3;
/** Where the ball stops for the picture: just into the stumps, or this far past them (z, m). */
const INTO = 0.045;
const PAST = -0.6;

/** Each check: { label, value, tone }, `tone` "out" if it helps the bowler, "safe" if it saves the batter, "call" if it's the umpire's. */
export function trackingChecks(play, tracking) {
  const { delivery, res, shot } = play;
  const x = delivery.pitchedAt?.x;
  const pitching =
    x === undefined
      ? ["FULL TOSS", "out"]
      : x < -PITCHED_WIDE
        ? ["OUTSIDE LEG", "safe"]
        : x > PITCHED_WIDE
          ? ["OUTSIDE OFF", "out"]
          : ["IN LINE", "out"];
  const wide = res.start.pos.x > STRUCK_WIDE;
  const impact =
    res.lbwNote === "too far down the pitch"
      ? ["TOO FAR DOWN", "safe"]
      : wide
        ? shot.type === "leave"
          ? ["OUTSIDE, NO SHOT", "out"]
          : ["OUTSIDE OFF", "safe"]
        : ["IN LINE", "out"];
  const wickets =
    tracking.verdict === "umpiresCall"
      ? ["UMPIRE'S CALL", "call"]
      : hitsStumps(delivery.samples)
        ? ["HITTING", "out"]
        : [res.lbwNote === "going over the top" ? "GOING OVER" : "MISSING", "safe"];
  return [
    ["PITCHING", pitching],
    ["IMPACT", impact],
    ["WICKETS", wickets],
  ].map(([label, [value, tone]]) => ({ label, value, tone }));
}

/** How far it missed by, edge to edge: { way: "over" | "past", metres (at least a hair), side (-1 leg, 1 off) }. */
export function missedBy(at) {
  const past = Math.abs(at.x) - STUMPS_HALF_WIDTH - BALL_RADIUS;
  const over = at.y - STUMPS_HEIGHT - BALL_RADIUS;
  const way = over > past ? "over" : "past";
  return { way, metres: Math.max(0.005, way === "over" ? over : past), side: Math.sign(at.x) || 1 };
}

/**
 * The path: { points: [{ x, y, z, t }], struck (t), ends (t), at (where it reaches the stumps' line), end: "hit" | "clip"
 * | "miss", gap (missedBy, for a miss) }.
 */
export function trackedPath(play, tracking) {
  const { samples } = play.delivery;
  const struck = play.res.start.t;
  const at = crossingAtZ(samples, 0) ?? samples.at(-1);
  const hits = hitsStumps(samples);
  const stop = crossingAtZ(samples, INTO) ?? at;
  const bounce = play.delivery.bounceIndex;
  const points = samples
    .filter((s, i) => s.t < stop.t && (i % EVERY === 0 || i === bounce || i === 0))
    .map(({ x, y, z, t }) => ({ x, y, z, t }));
  const point = ({ x, y, z, t }) => ({ x, y, z, t });
  points.push(point(stop));
  if (!hits) {
    // On past them, the way it was going.
    const from = points.at(-3) ?? points[0];
    const dt = stop.t - from.t || 0.01;
    const more = ((stop.z - PAST) / (from.z - stop.z || 1)) * dt;
    const on = (k) => Math.max(BALL_RADIUS, stop[k] + ((stop[k] - from[k]) / dt) * more);
    points.push({ x: stop.x + ((stop.x - from.x) / dt) * more, y: on("y"), z: PAST, t: stop.t + more });
  }
  const end = tracking.verdict === "umpiresCall" ? "clip" : hits ? "hit" : "miss";
  return { points, struck, ends: points.at(-1).t, at: point(at), end, gap: hits ? null : missedBy(at) };
}

/** Where the ball is on a path at time `t`. */
export function alongPath({ points }, t) {
  const i = points.findIndex((p) => p.t >= t);
  if (i < 0) return points.at(-1);
  if (i === 0) return points[0];
  const [a, b] = [points[i - 1], points[i]];
  const k = (t - a.t) / (b.t - a.t || 1);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, t };
}

/** What a review comes to: { out, changed, won, lost (does it cost them the review?) }. `by`: "bat" or "bowl". */
export function reviewOutcome({ onField, by, verdict }) {
  const out = verdict === "out" ? true : verdict === "notOut" ? false : onField;
  const won = by === "bat" ? !out : out;
  // Umpire's call: the on-field decision stands and the review is kept.
  return { out, changed: out !== onField, won, lost: !won && verdict !== "umpiresCall" };
}
