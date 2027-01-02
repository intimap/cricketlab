import { smoothAt } from "../keyframes.js";
import { clamp } from "../../math.js";
import { styleOf } from "./bowler-styles.js";

/**
 * The bowler's action through a ball, as a pose at `tr` seconds from release (negative before it): the
 * run-up's gait, then the keyframed delivery (bowler-styles.js) on smooth curves, then the follow-through
 * and standing. Positions are metres: `x` to the bowler's right of his run line, `y` up, `z` down the
 * pitch in the world (so a planted foot stays put). Hand positions for the front arm are offsets from
 * its shoulder (right, up, forward towards the batter); the bowling arm is an angle round its shoulder and
 * how straight it is (see bowler-styles.js). Drawing only: the sim decides nothing from it.
 */

const EVENTS = ["takeoff", "peak", "bfc", "ffc", "release", "f1", "f2", "f3", "f4"];
/** The run-up eases into the keyframed bound over this long after take-off (s), both still moving. */
const BLEND = 0.1;
/** The ball hand while running, carried in front of him. */
const CARRY = { r: -0.08, up: -0.2, fwd: 0.16 };
/** And from standing at his mark into the run over this long (s). */
const START = 0.3;
const RAD = Math.PI / 180;

const cache = new Map();

/** Every channel's keyframe values at the style's events. */
function keysOf(id) {
  if (cache.has(id)) return cache.get(id);
  const s = styleOf(id);
  const zF = s.ffcZ;
  const zB = zF + s.stride;
  const zT = zB + s.bound;
  const leap = s.height.peak - s.height.takeoff;
  const f = s.follow;
  const v = s.veer;
  const times = EVENTS.map((e) => (e === "release" ? 0 : s.times[e]));
  const table = (t) => EVENTS.map((e) => t[e]);
  const keys = {
    times,
    zT,
    px: [0, 0, 0.02 - s.jut, s.releaseX * 0.5 - s.jut, s.releaseX, -0.1, -v * 0.4, -v * 0.8, -v],
    py: table(s.height),
    pz: [
      zT - 0.15,
      zT - s.bound * 0.45,
      zB - 0.05,
      zB - s.stride * 0.52,
      zF,
      zF - 0.3,
      zF - f * 0.45,
      zF - f * 0.8,
      zF - f * 0.87,
    ],
    hips: table(s.hips),
    shoulders: table(s.shoulders),
    pitch: table(s.pitch),
    roll: table(s.roll),
    arm: table(s.arm),
    reach: table(s.reach),
    // Front (left) foot: take-off, swung up and forward, the leg raised at back-foot contact, planted, pivoting.
    lfx: [-0.06, -0.08, -0.1, -0.1, -0.1, -0.1, -v * 0.4, -v * 0.78, -v * 0.78],
    lfy: [0, 0.25 + leap, s.kick, 0, 0, 0, 0.22, 0, 0],
    lfz: [zT, zT - s.bound * 0.5, zF + s.tuck, zF, zF, zF, zF - f * 0.5, zF - f * 0.75, zF - f * 0.75],
    // Back (right) foot: driven up at take-off, tucked, landing side-on, dragging, swinging through.
    rfx: [0.05, 0.05, 0.05, 0.05, 0.02, -0.12, -v * 0.35, -v * 0.75, -v],
    rfy: [0.25, 0.38 + leap, 0, 0.02, 0.1, s.heel, 0, 0.2, 0],
    rfz: [zT - 0.4, zT - s.bound * 0.55, zB, zB, zB - 0.25, zF + s.trail, zF - f * 0.55, zF - f * 0.85, zF - f * 0.98],
    lhr: table(s.handRight),
    lhu: table(s.handUp),
    lhf: table(s.handFwd),
    // The back's own bend (degrees, minus arches): arched back as he loads at back-foot contact, rounding
    // over his front leg as he releases and follows through.
    curl: [2, 0, -10, -8, 6, 16, 12, 6, 3],
    // How far each foot points its toes: off the ground at take-off, and the back foot dragging on its toes
    // through the release.
    lToe: [0, 25, 15, 0, 0, 0, 10, 0, 0],
    rToe: [30, 20, 0, 0, 45, 55, 10, 0, 0],
  };
  cache.set(id, keys);
  return keys;
}

const at = (keys, channel, tr) => smoothAt(keys.times, keys[channel], tr);
const smooth = (k) => k * k * (3 - 2 * k);

/** The delivery's keyframed pose at tr (held at the ends). */
function keyed(keys, tr) {
  const t = clamp(tr, keys.times[0], keys.times[keys.times.length - 1]);
  const v = (c) => at(keys, c, t);
  return {
    pelvis: { x: v("px"), y: v("py"), z: v("pz") },
    hips: v("hips"),
    shoulders: v("shoulders"),
    pitch: v("pitch"),
    roll: v("roll"),
    curl: v("curl"),
    lToe: v("lToe"),
    rToe: v("rToe"),
    left: { x: v("lfx"), y: v("lfy"), z: v("lfz") },
    right: { x: v("rfx"), y: v("rfy"), z: v("rfz") },
    frontHand: { r: v("lhr"), up: v("lhu"), fwd: v("lhf") },
    arm: { angle: v("arm"), reach: v("reach"), weight: 1, hand: CARRY },
  };
}

/** How long a foot is down in the run-up, either side of his being over it (a share of a stride). */
const STANCE = 0.2;

/** Running in: alternate footfalls a stride apart ending on the take-off foot, arms pumping, the ball carried. */
function gait(id, keys, tau, runTime) {
  const s = styleOf(id);
  const { speed, stride, bounce, lean } = s.run;
  // Distance still to run before take-off: accelerating from a third of his speed at the mark (and on past
  // take-off at full speed, for the blend into the bound).
  const t = Math.min(tau, runTime);
  const dist = t < 0 ? speed * t : speed * (t - (0.33 * t * t) / Math.max(0.2, runTime));
  const pz = keys.zT - 0.15 + dist;
  const q = (pz - keys.zT) / stride;
  const k = Math.round(q);
  const u = q - k;
  const plant = (n) => keys.zT + n * stride;
  // Each foot is down for only part of its stride (from STANCE before he's over it to STANCE after), then
  // swings through the air to its next footfall two strides on, lifting and setting down softly.
  const foot = (parity) => {
    const n = 2 * Math.floor((q + STANCE - parity) / 2) + parity;
    if (q <= n + STANCE) return { z: plant(n), y: 0 };
    const w = (q - n - STANCE) / (2 - 2 * STANCE);
    return { z: plant(n) + 2 * stride * smooth(w), y: Math.sin(Math.PI * w) ** 2 * stride * 0.15 };
  };
  const left = foot(0);
  const right = foot(1);
  const phase = Math.PI * q;
  const pump = Math.sin(phase) * 0.24;
  return {
    pelvis: { x: 0, y: s.height.takeoff - bounce * Math.cos(2 * Math.PI * u), z: pz },
    hips: 6 * Math.sin(phase),
    shoulders: -5 * Math.sin(phase),
    pitch: lean,
    roll: 0,
    curl: lean * 0.4,
    // Pushing off his toes as each foot leaves the ground.
    lToe: 30 * Math.min(1, left.y / 0.05),
    rToe: 30 * Math.min(1, right.y / 0.05),
    left: { x: -0.09, y: left.y, z: left.z },
    right: { x: 0.09, y: right.y, z: right.z },
    // Elbows bent, the hands driving forward and back past his hips, the ball in the bowling hand.
    frontHand: { r: 0.08, up: -0.2 + Math.max(0, pump) * 0.25, fwd: 0.16 + pump * 0.8 },
    // (Its angle is the one the bound starts from, so easing into the bound never swings the arm round.)
    arm: {
      angle: s.arm.takeoff,
      reach: 0.6,
      weight: 0,
      hand: { r: -0.08, up: -0.2 + Math.max(0, -pump) * 0.2, fwd: 0.16 - pump * 0.6 },
    },
  };
}

/**
 * Standing at a spot (his mark, or where the follow-through stopped), the ball held at his waist. `angle` is
 * the bowling arm's, matched to the pose it eases from or into.
 */
function standing(x, z, angle) {
  return {
    pelvis: { x, y: 0.97, z },
    hips: 0,
    shoulders: 0,
    pitch: 3,
    roll: 0,
    curl: 1.2,
    lToe: 0,
    rToe: 0,
    left: { x: x - 0.12, y: 0, z },
    right: { x: x + 0.12, y: 0, z },
    frontHand: { r: 0.02, up: -0.55, fwd: 0.06 },
    arm: { angle, reach: 0.6, weight: 0, hand: { r: -0.06, up: -0.4, fwd: 0.14 } },
  };
}

/** Set to field his own bowling: down at the knees, his hands out in front of him. */
const set = (still) => ({
  ...still,
  pelvis: { ...still.pelvis, y: 0.8 },
  pitch: 27,
  curl: 5,
  left: { ...still.left, x: still.left.x - 0.13 },
  right: { ...still.right, x: still.right.x + 0.13 },
  frontHand: { r: 0.1, up: -0.42, fwd: 0.3 },
  arm: { ...still.arm, hand: { r: -0.1, up: -0.42, fwd: 0.3 } },
});

/** How long (s) he goes round his little habits at his mark. */
const HABITS = 7;
/** 0 before `a` and after `b`, 1 between, eased over half a second. */
const spell = (t, a, b) => smooth(clamp((t - a) / 0.5)) * (1 - smooth(clamp((t - b + 0.5) / 0.5)));

/**
 * At his mark at `now` (s), before he runs in: he shines the ball on his trousers, brings it up in both hands to set his
 * grip, then lets his arms hang and rocks on his feet. `pose`: him standing there.
 */
function waiting(pose, now) {
  const t = ((now % HABITS) + HABITS) % HABITS;
  const shine = spell(t, 0.2, 3);
  const grip = spell(t, 3.1, 5.4);
  const rub = Math.sin(t * 13) * 0.07 * shine;
  const rock = Math.sin((t * 4 * Math.PI) / HABITS);
  const { hand } = pose.arm;
  const { frontHand } = pose;
  return {
    ...pose,
    pelvis: { ...pose.pelvis, x: pose.pelvis.x + 0.025 * rock },
    shoulders: 7 * shine + 2 * rock,
    pitch: pose.pitch + 5 * shine + 3 * grip,
    curl: pose.curl + 6 * grip + 4 * shine,
    frontHand: {
      r: frontHand.r + 0.2 * grip,
      up: frontHand.up + 0.27 * grip,
      fwd: frontHand.fwd + 0.22 * grip,
    },
    arm: {
      ...pose.arm,
      hand: {
        r: hand.r + 0.06 * shine - 0.1 * grip,
        up: hand.up - 0.12 * shine + rub + 0.13 * grip,
        fwd: hand.fwd - 0.02 * shine + 0.12 * grip,
      },
    },
  };
}

/** Blend two poses (k = 0 is a, 1 is b): every number eased across. */
function blend(a, b, k) {
  const mix = (x, y) =>
    typeof x === "number" ? x + (y - x) * k : x === null || y === null ? (k < 0.5 ? x : y) : mixObject(x, y);
  const mixObject = (x, y) => Object.fromEntries(Object.keys(x).map((key) => [key, mix(x[key], y[key])]));
  return mixObject(a, b);
}

/**
 * The pose at `tr` seconds from release for bowling style `id`. `runTime`: how long the run-up is before the
 * take-off (s; his mark is that far back). Before the run starts he stands at his mark, with his habits if `now` (s, any
 * steady clock) is given.
 */
export function bowlerAction(id, tr, runTime, now = null) {
  const keys = keysOf(id);
  const takeoff = keys.times[0];
  const last = keys.times[keys.times.length - 1];
  if (tr >= takeoff + BLEND) {
    const pose = keyed(keys, tr);
    if (tr <= last) return pose;
    // Pulling up after the follow-through, then standing.
    const still = standing(pose.pelvis.x, pose.pelvis.z, pose.arm.angle);
    return blend(pose, styleOf(id).sets ? set(still) : still, smooth(clamp((tr - last) / 0.5)));
  }
  const tau = takeoff - tr;
  let pose = gait(id, keys, tau, runTime);
  if (tr > takeoff) pose = blend(pose, keyed(keys, tr), smooth((tr - takeoff) / BLEND));
  const fromStart = runTime - tau;
  if (fromStart < START) {
    const still = standing(0, pose.pelvis.z, pose.arm.angle);
    pose = blend(now === null ? still : waiting(still, now), pose, smooth(clamp(fromStart / START)));
  }
  return pose;
}

/** Where his mark is (world z) for a run-up of `runTime` seconds: where the run starts. */
export function markZ(id, runTime) {
  return gait(id, keysOf(id), runTime, runTime).pelvis.z;
}

/**
 * When his last two footfalls before the leap land (s from release), for a run-up of `runTime`: the beats the
 * player taps (sim/rhythm.js). The take-off foot lands half a stride before he's over it, the foot before it
 * a stride earlier still.
 */
export function rhythmBeats(id, runTime) {
  const s = styleOf(id);
  const keys = keysOf(id);
  const { speed, stride } = s.run;
  const a = 0.33 / Math.max(0.2, runTime);
  // Time before take-off at which he has `dist` still to run (the gait's distance, solved for time).
  const before = (dist) => (a > 0 ? (1 - Math.sqrt(Math.max(0, 1 - (4 * a * dist) / speed))) / (2 * a) : dist / speed);
  const landing = (q) => keys.times[0] - before(q * stride + 0.15);
  return [landing(1.5), landing(0.5)];
}

/** The style's event times (s from release), for frame sheets and tests. */
export function actionTimes(id) {
  const keys = keysOf(id);
  return Object.fromEntries(EVENTS.map((e, i) => [e, keys.times[i]]));
}

export { RAD };
