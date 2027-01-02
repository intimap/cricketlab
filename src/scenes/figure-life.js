import { clamp } from "../math.js";
import { eased, strideCount } from "../render/rig/figure-blend.js";
import { cadenceAt, leaning, strideOf } from "../render/rig/figure-gait.js";
import { RUN_ON } from "../render/rig/figure-life.js";
import { keeperWaiting, risen } from "../render/rig/figure-keeper.js";
import { mixSpecs } from "../render/rig/figure-moves.js";
import { wearing } from "../render/rig/cloth.js";
import { sampleAtTime } from "../sim/delivery.js";
import { keeperSpot } from "../sim/field.js";
import { viewFacing } from "../render/camera.js";

/**
 * What time it is for each figure on the ground: his own place in his breathing, how many strides he's run, how far
 * up the keeper has come with the ball. Presentation only, shared by the poster (scenes/wide-cast.js, close-cast.js,
 * poster-view.js) and the pixel wide view (scenes/match-wide.js).
 */

/** How the fielders stand about, by where they are in the side: mostly arms by their sides, some hands on hips. */
const RESTS = ["sides", "hips", "sides", "sides", "hips"];

/** Someone not going anywhere: `i` is his number, so no two breathe or shift their weight together. */
export const idling = (scene, i) => ({ phase: scene.now + i * 2.37, rest: RESTS[i % RESTS.length] });

/** A fielder with the ball in play, eased out of what he was doing before (render/rig/figure-blend.js). */
export function flowing(scene, f, one) {
  const key = `fielder${f.idx}`;
  return eased(key, scene.now, { ...one, own: one.own ?? strideOf(one.kit), kit: wearing(one.kit, key, scene.now) });
}

const ways = new Map();
/** How quickly he turns to face something new (1/s). */
const TURN = 13;

/** The way `key` faces now, a unit { x, z }: turning towards `way` rather than flicking round to it. */
export function facing(key, now, way) {
  const want = Math.atan2(way.x, way.z);
  const last = ways.get(key);
  const gap = last ? now - last.now : -1;
  let angle = want;
  if (gap >= 0 && gap < LOOK) {
    const left = Math.atan2(Math.sin(want - last.angle), Math.cos(want - last.angle));
    angle = last.angle + left * (1 - Math.exp(-gap * TURN));
  }
  ways.set(key, { now, angle });
  return { x: Math.sin(angle), z: Math.cos(angle) };
}

const paces = new Map();
/** The longest gap (s) between looks at him that still says how fast he's going, and how long a change takes to show (s). */
const LOOK = 0.25;
const SETTLE = 0.09;
/** Getting away or pulling up this hard (m/s per s), he leans right into it; and the most he banks into a turn (degrees). */
const HARD = 5.5;
const MOST_BANK = 16;

/**
 * How `key` is moving, from where he's seen to be: { speed (m/s), surge (-1..1, pulling up to getting away), bank
 * (degrees, to his right) }, smoothed over a moment. `speed` first sight of him, until he's seen to move.
 */
export function pacing(key, now, at, speed = 0) {
  const last = paces.get(key);
  const gap = last ? now - last.now : -1;
  if (gap === 0) return last;
  let next = { now, x: at.x, z: at.z, speed, way: null, surge: 0, bank: 0 };
  if (gap > 0 && gap < LOOK) {
    const dx = at.x - last.x;
    const dz = at.z - last.z;
    const seen = Math.hypot(dx, dz) / gap;
    const k = 1 - Math.exp(-gap / SETTLE);
    const speedNow = last.speed + (seen - last.speed) * k;
    const way = seen > 0.5 ? Math.atan2(dx, dz) : last.way;
    const turned = way === null || last.way === null ? 0 : Math.atan2(Math.sin(way - last.way), Math.cos(way - last.way));
    // A turn at speed pulls him over as it would a bicycle: tan(bank) = speed x rate of turn / gravity.
    const bank = Math.atan((speedNow * (turned / gap)) / 9.8) * (180 / Math.PI) * 0.7;
    next = {
      ...next,
      speed: speedNow,
      way,
      surge: last.surge + (clamp((speedNow - last.speed) / gap / HARD, -1, 1) - last.surge) * k,
      bank: last.bank + (clamp(bank, -MOST_BANK, MOST_BANK) - last.bank) * k,
    };
  }
  paces.set(key, next);
  return next;
}

/**
 * Someone on the move, `key` at `at` (the world, m): the pose, phase and stride of a walk, run or sprint at the speed
 * he's really going, leaning into it. `speed`: his, if it's known before he's been seen to move.
 */
export function moving(scene, key, kit, at, { speed = 0, start = 0 } = {}) {
  const pace = pacing(key, scene.now, at, speed);
  const own = { ...strideOf(kit), speed: pace.speed };
  return {
    pose: "run",
    phase: strideCount(key, scene.now, cadenceAt(pace.speed, own), start),
    own,
    tweak: (spec) => leaning(spec, pace),
  };
}

/** How a fielder enjoys a wicket, and since when: the bowler (who's had his run by now) leaps, the rest vary. */
export function celebrating(scene, f, since) {
  if (f.role === "bowler") return { pose: "wicket", phase: RUN_ON + since };
  return { pose: "celebrate", phase: scene.now + f.idx * 0.21, rest: f.idx % 3 };
}

/** The ball this far (m) from the stumps, the keeper starts to rise; this near, he's up. */
const RISE_FROM = 11;
const RISE_BY = 1.5;
/** Up to the stumps for a spinner, he stays down till it pitches and rises with the bounce, though not so far. */
const TO_SPIN = 0.8;
/** The furthest (m) his gloves go across to the ball's line from where he is. */
const GLOVES_ACROSS = 0.45;

/** How far to his right (as he's drawn) the ball will pass the keeper, for his gloves. */
function ballAcross(scene, last) {
  const across = (last.x - keeperSpot(scene.spinner).x) * viewFacing();
  return Math.max(-GLOVES_ACROSS, Math.min(GLOVES_ACROSS, across));
}

/** He gets down this long before it's bowled, over this long; and is up again from this long after it's dead (s). */
const DOWN = { from: 1.45, over: 0.65 };
const UP_AGAIN = { from: 0.2, over: 0.8 };
const smooth = (k) => k * k * (3 - 2 * k);

/** How far (0..1) the keeper is out of his crouch and standing about between balls. */
function between({ cur, phase, phaseT }) {
  if (phase === "flight") return 0;
  if (phase === "runup") return cur ? 1 - smooth(clamp((cur.tRun - cur.runupDur + DOWN.from) / DOWN.over)) : 0;
  if (phase === "after") return smooth(clamp((phaseT - UP_AGAIN.from) / UP_AGAIN.over));
  return 1;
}

/** The keeper: standing about between balls, then down behind the stumps, coming up with the ball as it arrives and taking his gloves to its line, and up while it's in play. */
export function keeping(scene, i = 0) {
  const { cur } = scene;
  let up = 0;
  let across = 0;
  if (cur?.delivery && scene.phase !== "runup") {
    if (cur.contactDone) up = 1;
    else {
      const { samples } = cur.delivery;
      const { z } = sampleAtTime(samples, Math.min(cur.t, samples.at(-1).t));
      const from = scene.spinner ? Math.max(RISE_BY + 1.5, cur.delivery.pitchedAt?.z ?? RISE_FROM) : RISE_FROM;
      up = clamp((from - z) / (from - RISE_BY));
      up *= up * (3 - 2 * up);
      across = ballAcross(scene, samples.at(-1));
    }
  }
  const rise = risen(up * (scene.spinner ? TO_SPIN : 1), across);
  const k = between(scene);
  if (k <= 0) return { pose: "keeper", phase: scene.now + i, tweak: rise };
  const waiting = (spec) => mixSpecs(rise ? rise(spec) : spec, keeperWaiting(scene.now + i), k);
  return { pose: "keeper", phase: scene.now + i, tweak: waiting };
}
