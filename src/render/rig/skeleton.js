import { add3, sub3, mul3, unit3, dot3, v3 } from "./vec3.js";
import { twoBone } from "./limbs.js";

/**
 * The shared skeleton: the trunk from the pelvis and how the hips and shoulders are turned, the legs down to
 * where the feet are, the arms out to where the hands go, in metres. Every figure's joints have the same names
 * (JOINTS), so one drawing and one set of checks serve them all. A figure's own module (the bowler's
 * render/bowler/bowler-skeleton.js) says where the feet and hands go; this works out the rest.
 *
 * The frame: `x` to the figure's right when he faces 0, `y` up, `z` down the pitch; a turn of `deg` faces
 * him (sin, 0, -cos), so 0 faces the batter's end and 90 is side-on.
 */
export const JOINTS = [
  "pelvis",
  "hipL",
  "hipR",
  "neck",
  "head",
  "shoulderL",
  "shoulderR",
  "kneeL",
  "ankleL",
  "kneeR",
  "ankleR",
  "elbowL",
  "handL",
  "elbowR",
  "handR",
];

export const RAD = Math.PI / 180;
/** Facing at a turn of `deg`: forward, and to his right. */
export const forwardAt = (deg) => v3(Math.sin(deg * RAD), 0, -Math.cos(deg * RAD));
export const rightAt = (deg) => v3(Math.cos(deg * RAD), 0, Math.sin(deg * RAD));
/** An offset given as (right, up, forward) in the frame, scaled by `k`. */
export const offset = (o, k) => v3(o.r * k, o.up * k, -o.fwd * k);

/**
 * The trunk: pelvis (its height scaled to the body), hips turned `hips`, shoulders turned `shoulders`, the
 * spine leaning forward `pitch` over the shoulders' facing and bent sideways `roll` (degrees).
 */
export function trunk({ pelvis: at, hips, shoulders, pitch = 0, roll = 0 }, body) {
  const k = body.k;
  const pelvis = v3(at.x, at.y * k, at.z);
  const hipRight = rightAt(hips);
  const hipFacing = forwardAt(hips);
  const hipR = add3(pelvis, mul3(hipRight, body.hipHalf));
  const hipL = sub3(pelvis, mul3(hipRight, body.hipHalf));
  const facing = forwardAt(shoulders);
  const flatRight = rightAt(shoulders);
  const up = unit3(add3(add3(v3(0, 1, 0), mul3(facing, Math.tan(pitch * RAD))), mul3(flatRight, -Math.tan(roll * RAD))));
  const neck = add3(pelvis, mul3(up, body.spine));
  const across = unit3(sub3(flatRight, mul3(up, dot3(flatRight, up))));
  return {
    pelvis,
    hipL,
    hipR,
    hipRight,
    hipFacing,
    neck,
    up,
    across,
    facing,
    shoulderR: add3(neck, mul3(across, body.shoulderHalf)),
    shoulderL: sub3(neck, mul3(across, body.shoulderHalf)),
    head: add3(add3(neck, mul3(up, body.neck)), mul3(facing, 0.03 * k)),
  };
}

/** How much of a leg's reach eases in as it straightens (rig/limbs.js twoBone), so a knee never pops out. */
const LEG_SOFT = 0.06;
/** How high (m) a foot is before it counts as fully off the ground. */
const LIFTED = 0.15;
/** The most of a leg's reach a planted foot is held to, and the most (m) the pelvis drops to give it. */
const PLANT_REACH = 0.97;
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

/**
 * A leg from its hip to the foot at `foot` (its height scaled to the body): the ankle over the foot, the knee
 * bending forward (and up when the foot swings forward, so the bend never lines up with the leg and flips), a
 * little out to his `side` (-1 left, 1 right).
 */
export function leg(t, hip, foot, side, body) {
  const ankle = v3(foot.x, foot.y * body.k + body.ankle, foot.z);
  const middle = mul3(add3(hip, ankle), 0.5);
  const pole = add3(add3(add3(middle, mul3(t.hipFacing, 0.5)), v3(0, 0.25, 0)), mul3(t.hipRight, 0.08 * side));
  // Soft only off the ground: a planted foot is met exactly (plantedPelvis makes sure it can be).
  const soft = LEG_SOFT * Math.min(1, Math.max(0, foot.y / LIFTED));
  const { joint, end } = twoBone(hip, ankle, body.thigh, body.shin, pole, 0.998, soft);
  return { knee: joint, ankle: end };
}

/** An arm from its shoulder towards `target`, the elbow bending towards `pole`. */
export function arm(shoulder, target, pole, body) {
  const { joint, end } = twoBone(shoulder, target, body.upperArm, body.forearm, pole);
  return { elbow: joint, hand: end };
}

/** The named joints (JOINTS) from the trunk, legs and arms, with the trunk's directions. */
export function skeletonOf(t, legs, arms) {
  return {
    pelvis: t.pelvis,
    hipL: t.hipL,
    hipR: t.hipR,
    neck: t.neck,
    head: t.head,
    shoulderL: t.shoulderL,
    shoulderR: t.shoulderR,
    kneeL: legs.left.knee,
    ankleL: legs.left.ankle,
    kneeR: legs.right.knee,
    ankleR: legs.right.ankle,
    elbowL: arms.left.elbow,
    handL: arms.left.hand,
    elbowR: arms.right.elbow,
    handR: arms.right.hand,
    up: t.up,
    facing: t.facing,
    hipFacing: t.hipFacing,
  };
}
