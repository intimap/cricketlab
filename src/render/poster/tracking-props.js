import { STUMP_X, STUMP_HEIGHT } from "../ground-paint.js";
import { BALL_RADIUS, PITCH_LENGTH } from "../../sim/geometry.js";
import { alongPath } from "../../sim/ball-tracking.js";
import { PAINT, colour } from "./solids.js";
import { pixelsPerMetre } from "./lens.js";
import { addBall, addStumps } from "./poster-props.js";

/**
 * The ball tracking as solid things on the pitch: the ball's path as a tube, red as it came and blue as it would have gone
 * on, brightest at its head; and the striker's stumps, lit where they're hit with the bails sent flying. `tracked`:
 * { path (sim/ball-tracking.js trackedPath), upTo (how far along, its time), w (the world's x to the sim's), clean (nobody
 * else about), since (s since it got to the stumps, or null) }.
 */

const CAME = colour("#d8142a");
const ON = colour("#1f55ff");
const HOT = colour("#e8f4ff");
const POST = colour("#f4f1e6");
const LIT = { hit: colour("#ff2a1c"), clip: colour("#ffa51e") };
/** A tube a touch thinner than the ball, and never too fine to see (px). */
const TUBE = BALL_RADIUS * 0.86;
const LEAST = 1.7;
/** The bright end of it fades over this long (s of the ball's time). */
const HEAD = 0.016;
/** The bails fly in slow motion. */
const SLOW = 0.42;

const blend = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export function addTracked(out, tracked, camera, kind) {
  const { path, upTo, w } = tracked;
  const world = (p) => ({ x: p.x * w, y: p.y, z: p.z });
  const thick = (p) => Math.max(TUBE, LEAST / pixelsPerMetre(camera, p));
  const head = alongPath(path, upTo);
  // (Cut at the pad, where it changes colour, and at its head.)
  const marks = [...path.points, alongPath(path, path.struck)].filter((p) => p.t < upTo).sort((a, b) => a.t - b.t);
  marks.push(head);
  for (let i = 1; i < marks.length; i++) {
    const [a, b] = [marks[i - 1], marks[i]];
    const [p, q] = [world(a), world(b)];
    const own = b.t <= path.struck + 1e-6 ? CAME : ON;
    const hot = tracked.since === null ? Math.exp((b.t - upTo) / HEAD) : 0;
    out.add(p, thick(p), q, thick(q), PAINT.kit, blend(own, HOT, 0.9 * hot));
  }
  if (tracked.clean) {
    addStruckStumps(out, tracked);
    addStumps(out, PITCH_LENGTH, null);
    // Where it hit the pad stays marked by the ball.
    if (upTo > path.struck) addBall(out, world(alongPath(path, path.struck)), camera, "red");
  }
  addBall(out, world(head), camera, kind);
}

/** The striker's stumps and what's happened to them. */
function addStruckStumps(out, { path, w, since }) {
  const how = since === null ? null : path.end;
  const x = path.at.x * w;
  const near = STUMP_X.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(STUMP_X[best] - x) ? i : best), 0);
  const t = Math.max(0, since ?? 0) * SLOW;
  const gone = how === "hit" ? 1 - Math.exp(-t * 14) : 0;
  STUMP_X.forEach((s, i) => {
    const back = gone * (i === near ? 0.42 : 0.1);
    const lit = i === near && LIT[how] ? 1 - 0.45 * Math.min(1, since) : 0;
    const tip = { x: s, y: Math.cos(back) * STUMP_HEIGHT, z: -Math.sin(back) * STUMP_HEIGHT };
    out.add({ x: s, y: 0, z: 0 }, 0.021, tip, 0.021, lit ? PAINT.bright : PAINT.kit, lit ? blend(POST, LIT[how], lit) : POST);
  });
  for (const side of [-1, 1]) {
    // Up, back and end over end.
    const at = {
      x: side * 0.056 + side * 0.5 * t * gone,
      y: Math.max(0.02, STUMP_HEIGHT + 0.014 + (2.3 * t - 4.9 * t * t) * gone),
      z: -1.7 * t * gone,
    };
    const turn = side * 11 * t * gone;
    const [across, up] = [Math.cos(turn) * 0.05, Math.sin(turn) * 0.05];
    out.add(
      { x: at.x - across, y: Math.max(0.015, at.y - up), z: at.z },
      0.012,
      { x: at.x + across, y: Math.max(0.015, at.y + up), z: at.z },
      0.012,
      PAINT.wood,
    );
  }
}
