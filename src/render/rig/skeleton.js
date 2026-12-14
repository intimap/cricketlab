import { add3, sub3, mul3, unit3, dot3, v3 } from "./vec3.js";
import { twoBone } from "./limbs.js";
import { CHEST_SHARE } from "./body.js";
import { footOf, fingersOf, turnY } from "./extremities.js";

/**
 * The shared skeleton: the trunk from the pelvis and how the hips and shoulders are turned, the legs down to
 * where the feet are, the arms out to where the hands go, in metres. Every figure's joints have the same names
 * (JOINTS), so one drawing and one set of checks serve them all. A figure's own module (the bowler's
 * render/bowler/bowler-skeleton.js) says where the feet and hands go; this works out the rest.
 *
 * The finer parts: the spine bends in two (pelvis to chest, chest to neck), rounding as he leans over and
 * arching as he leans back; the neck takes back some of that lean so his head stays up, and the head can turn
 * and nod; each shoulder rides up and forward on its collarbone as its arm goes overhead or reaches out; the
 * fingers go on past the wrists, and each foot has a heel, a ball and toes (rig/extremities.js).
 *
 * The frame: `x` to the figure's right when he faces 0, `y` up, `z` down the pitch; a turn of `deg` faces
 * him (sin, 0, -cos), so 0 faces the batter's end and 90 is side-on.
 */
export const JOINTS = [
  "pelvis",
  "hipL",
  "hipR",
  "chest",
  "neck",
  "head",
  "shoulderL",
  "shoulderR",
  "kneeL",
  "ankleL",
  "heelL",
  "ballL",
  "toeL",
  "kneeR",
  "ankleR",
  "heelR",
  "ballR",
  "toeR",
  "elbowL",
  "handL",
  "fingersL",
  "elbowR",
  "handR",
  "fingersR",
];

export const RAD = Math.PI / 180;
/** Facing at a turn of `deg`: forward, and to his right. */
export const forwardAt = (deg) => v3(Math.sin(deg * RAD), 0, -Math.cos(deg * RAD));
export const rightAt = (deg) => v3(Math.cos(deg * RAD), 0, Math.sin(deg * RAD));
/** An offset given as (right, up, forward) in the frame, scaled by `k`. */
export const offset = (o, k) => v3(o.r * k, o.up * k, -o.fwd * k);

/** How much the back rounds between its two parts for each degree he leans forward, and the most it bends. */
const ROUND = 0.4;
const MOST_ROUND = 24;
const MOST_ARCH = 10;
/** How much of the upper back's lean the neck takes back (his eyes stay up as he bends), and the head after it. */
const NECK_KEEP = 0.5;
const HEAD_KEEP = 0.75;

/**
 * The trunk: pelvis (its height scaled to the body), hips turned `hips`, shoulders turned `shoulders`, the
 * spine leaning forward `pitch` over the shoulders' facing and bent sideways `roll` (degrees). The back rounds
 * with the lean, or by `curl` (degrees between its two parts, minus to arch); the head turns `look[0]` from
 * the shoulders and nods `look[1]` (degrees, chin down); `hipRoll` rolls the hips over with a body on its side.
 */
export function trunk({ pelvis: at, hips, shoulders, pitch = 0, roll = 0, hipRoll = 0, curl = null, look = null }, body) {
  const k = body.k;
  const pelvis = v3(at.x, at.y * k, at.z);
  // Lying on his side, his hips roll over with him (hipRoll, degrees, as roll), so his legs leave them square.
  const r = hipRoll * RAD;
  const hipRight = add3(mul3(rightAt(hips), Math.cos(r)), v3(0, Math.sin(r), 0));
  const hipFacing = forwardAt(hips);
  const hipR = add3(pelvis, mul3(hipRight, body.hipHalf));
  const hipL = sub3(pelvis, mul3(hipRight, body.hipHalf));
  const facing = forwardAt(shoulders);
  const flatRight = rightAt(shoulders);
  const up = unit3(add3(add3(v3(0, 1, 0), mul3(facing, Math.tan(pitch * RAD))), mul3(flatRight, -Math.tan(roll * RAD))));
  // The two parts of the spine either side of its line: the lower more upright, the upper further over as
  // the back rounds (the other way as it arches), meeting at the chest.
  const bend = Math.max(-MOST_ARCH, Math.min(MOST_ROUND, curl ?? pitch * ROUND)) * RAD;
  const ahead = unit3(sub3(facing, mul3(up, dot3(facing, up))), facing);
  const tilt = (a) => unit3(add3(mul3(up, Math.cos(a)), mul3(ahead, Math.sin(a))));
  const lowUp = tilt(-bend / 2);
  const chestUp = tilt(bend / 2);
  const chest = add3(pelvis, mul3(lowUp, body.spine * CHEST_SHARE));
  const neck = add3(chest, mul3(chestUp, body.spine * (1 - CHEST_SHARE)));
  const across = unit3(sub3(flatRight, mul3(chestUp, dot3(flatRight, chestUp))));
  // The neck comes back towards upright and the head further, so he looks ahead, not at the turf; then the
  // head turns and nods as the pose asks.
  const level = v3(0, 1, 0);
  const neckUp = unit3(add3(mul3(chestUp, 1 - NECK_KEEP), mul3(level, NECK_KEEP)));
  const [turn, nod] = look ?? [0, 0];
  const headUp0 = unit3(add3(mul3(neckUp, 1 - HEAD_KEEP), mul3(level, HEAD_KEEP)));
  const looking = forwardAt(shoulders + turn);
  const headAhead = unit3(sub3(looking, mul3(headUp0, dot3(looking, headUp0))), looking);
  const n = nod * RAD;
  const headFacing = unit3(sub3(mul3(headAhead, Math.cos(n)), mul3(headUp0, Math.sin(n))));
  const headUp = unit3(add3(mul3(headUp0, Math.cos(n)), mul3(headAhead, Math.sin(n))));
  return {
    pelvis,
    hipL,
    hipR,
    hipRight,
    hipFacing,
    chest,
    neck,
    up,
    chestUp,
    neckUp,
    headUp,
    headFacing,
    across,
    facing,
    shoulderR: add3(neck, mul3(across, body.shoulderHalf)),
    shoulderL: sub3(neck, mul3(across, body.shoulderHalf)),
    head: add3(add3(neck, mul3(neckUp, body.neck)), mul3(headFacing, 0.03 * k)),
  };
}

/** How far (m, a reference-height body) a shoulder rides up with its arm overhead, forward reaching out, back drawn behind. */
const SHRUG = 0.05;
const REACH = 0.035;
const DRAW_BACK = 0.02;
const ease = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Where a shoulder (side -1 left, 1 right) sits for its hand going to `target`: up on its collarbone as the
 * arm goes overhead, forward as it reaches out in front or across him, back as it's drawn behind. It swings
 * about the base of the neck, so the collarbone keeps its length.
 */
export function shoulderFor(t, side, target, body) {
  const base = side < 0 ? t.shoulderL : t.shoulderR;
  const dir = unit3(sub3(target, base));
  const out = mul3(t.across, side);
  const raise = ease(0.15, 0.95, dot3(dir, t.chestUp)) * SHRUG;
  const forward =
    Math.max(ease(0.3, 0.95, dot3(dir, t.facing)), ease(0.15, 0.8, -dot3(dir, out))) * REACH -
    ease(0.3, 0.95, -dot3(dir, t.facing)) * DRAW_BACK;
  const moved = add3(base, add3(mul3(t.chestUp, raise * body.k), mul3(t.facing, forward * body.k)));
  return add3(t.neck, mul3(unit3(sub3(moved, t.neck)), body.shoulderHalf));
}

/** How much of a leg's reach eases in as it straightens (rig/limbs.js twoBone), so a knee never pops out. */
const LEG_SOFT = 0.06;
/** How high (m) a foot is before it counts as fully off the ground. */
const LIFTED = 0.15;
/** The most of a leg's reach a planted foot is held to, and the most (m) the pelvis drops to give it. */
const PLANT_REACH = 0.985;
const MAX_DROP = 0.15;

/**
 * The pelvis height (in the trunk's unscaled units, as trunk() takes it) lowered just enough that every foot on
 * the ground is within reach, so a planted foot stays put instead of hanging in the air. A foot counts less
 * the higher it is, so the pelvis eases down and back up.
 */
export function plantedPelvis(pelvis, hips, feet, body) {
  const k = body.k;
  const reach = (body.thigh + body.shin) * PLANT_REACH;
  const right = rightAt(hips);
  let drop = 0;
  for (const [foot, side] of feet) {
    const grounded = 1 - Math.min(1, Math.max(0, foot.y / LIFTED));
    if (grounded <= 0) continue;
    const hip = add3(v3(pelvis.x, pelvis.y * k, pelvis.z), mul3(right, body.hipHalf * side));
    const ankleY = foot.y * k + body.ankle;
    const across = Math.hypot(hip.x - foot.x, hip.z - foot.z);
    const highest = ankleY + Math.sqrt(Math.max(0, reach * reach - across * across));
    // Past MAX_DROP the foot is too far to reach by bending, so it stops pulling him down.
    const need = Math.max(0, hip.y - highest);
    drop = Math.max(drop, Math.max(0, need <= MAX_DROP ? need : 2 * MAX_DROP - need) * grounded);
  }
  return { ...pelvis, y: pelvis.y - drop / k };
}

/** Feet turn out a little from the way the hips face (degrees). */
const TOE_OUT = 8;

/**
 * A leg from its hip to the foot at `foot` (its height scaled to the body): the ankle over the foot, the knee
 * bending forward (and up when the foot swings forward, so the bend never lines up with the leg and flips), a
 * little out to his `side` (-1 left, 1 right). Then the foot itself (rig/extremities.js), pointed `point`
 * degrees past relaxed.
 */
export function leg(t, hip, foot, side, body, point = 0) {
  const ankle = v3(foot.x, foot.y * body.k + body.ankle, foot.z);
  const middle = mul3(add3(hip, ankle), 0.5);
  const pole = add3(add3(add3(middle, mul3(t.hipFacing, 0.5)), v3(0, 0.25, 0)), mul3(t.hipRight, 0.08 * side));
  // Soft only off the ground: a planted foot is met exactly (plantedPelvis makes sure it can be).
  const soft = LEG_SOFT * Math.min(1, Math.max(0, foot.y / LIFTED));
  const { joint, end } = twoBone(hip, ankle, body.thigh, body.shin, pole, 0.998, soft);
  const heading = turnY(t.hipFacing, side * TOE_OUT);
  return { knee: joint, ankle: end, ...footOf(joint, end, heading, foot.y, point, body) };
}

/**
 * An arm from its shoulder towards `target`, the elbow bending towards `pole`, and the fingers on past the
 * wrist, drawn towards `bias` ([x, y, z, weight], rig/extremities.js: they droop when it's left out).
 */
export function arm(shoulder, target, pole, body, bias = null) {
  const { joint, end } = twoBone(shoulder, target, body.upperArm, body.forearm, pole);
  return { elbow: joint, hand: end, fingers: fingersOf(joint, end, bias, body), shoulder };
}

/** The named joints (JOINTS) from the trunk, legs and arms (each arm from the shoulder it moved), with the trunk's directions. */
export function skeletonOf(t, legs, arms) {
  const { left: l, right: r } = legs;
  return {
    pelvis: t.pelvis,
    hipL: t.hipL,
    hipR: t.hipR,
    chest: t.chest,
    neck: t.neck,
    head: t.head,
    shoulderL: arms.left.shoulder ?? t.shoulderL,
    shoulderR: arms.right.shoulder ?? t.shoulderR,
    kneeL: l.knee,
    ankleL: l.ankle,
    heelL: l.heel,
    ballL: l.ball,
    toeL: l.toe,
    kneeR: r.knee,
    ankleR: r.ankle,
    heelR: r.heel,
    ballR: r.ball,
    toeR: r.toe,
    elbowL: arms.left.elbow,
    handL: arms.left.hand,
    fingersL: arms.left.fingers,
    elbowR: arms.right.elbow,
    handR: arms.right.hand,
    fingersR: arms.right.fingers,
    up: t.up,
    chestUp: t.chestUp,
    neckUp: t.neckUp,
    headUp: t.headUp,
    headFacing: t.headFacing,
    across: t.across,
    facing: t.facing,
    hipFacing: t.hipFacing,
  };
}
