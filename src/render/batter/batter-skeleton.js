import { add3, sub3, mul3, unit3, length3, mix3, withinReach3 } from "../rig/vec3.js";
import { twoBone } from "../rig/limbs.js";
import { bodyFor } from "../rig/body.js";
import { batterShoulders, batterTrunk, clearOfBody, elbowWays, facingAt, frontSideAt } from "./batter-trunk.js";

// Local rig units retain the pixel-art proportions. All joints have real depth;
// divide by UNITS_PER_METRE when placing them in the match's metre-based world.
export const UNITS_PER_METRE = 94 / 1.8;

/**
 * The striker's sizes in rig units, from the shared body (render/rig/body.js), 1.8 m tall: his build
 * broadens or narrows his hips and shoulders, as the bowler's does. Cached per build.
 */
const sized = {};
function sizesFor(build = "average") {
  if (sized[build]) return sized[build];
  const body = bodyFor(undefined, build, "batter");
  const units = (m) => m * UNITS_PER_METRE;
  sized[build] = {
    thigh: units(body.thigh),
    shin: units(body.shin),
    upperArm: units(body.upperArm),
    forearm: units(body.forearm),
    spine: units(body.spine),
    neck: units(body.neck),
    hipHalf: units(body.hipHalf),
    shoulderHalf: units(body.shoulderHalf),
    metre: units(body.k),
  };
  return sized[build];
}
/** An average build's bone lengths in rig units (thigh 23.4, shin 24.4, upper arm 15.8, forearm 17.8, spine 28, neck 10.2). */
export const BATTER_BONES = (({ thigh, shin, upperArm, forearm, spine, neck }) => ({
  thigh,
  shin,
  upperArm,
  forearm,
  spine,
  neck,
}))(sizesFor());
const RAD = Math.PI / 180;
export const RIG_DEPTH_RISE = 0.25;
export const BOOT_TOE = 7;
export const HEEL_ANKLE_RISE = 0.35;

/** Convert the older compact poses into the same authored targets as the shot clips. */
function targets(p) {
  if (p.rig === 1) return p;
  const stride = -7 * p.step + 3 * p.back;
  const drop = p.drop ?? 0;
  const reach = p.reach ?? 0;
  const pelvisX = -1 + p.lean * 0.5 + reach * 0.22;
  const pelvisY = -47 + drop + stride * 0.5 + p.back;
  const chestX = pelvisX + 7 + p.lean * 0.9 + reach * 0.18;
  const chestY = pelvisY - 29 + Math.abs(p.lean) * 0.25;
  return {
    ...p,
    frontFootX: 4 + 2 * p.step,
    frontFootY: -9 + stride,
    backFootX: -3 - 2 * p.back - (drop > 8 ? 5 : 0),
    backFootY: -3,
    // A foot off the ground mid-step (scenes/batter-pose.js).
    frontLift: p.frontLift ?? 0,
    backLift: p.backLift ?? 0,
    pelvisX,
    pelvisY,
    chestX,
    chestY,
    headX: chestX + p.lean * 0.4 + 3 + reach * 0.15,
    headY: chestY - 12,
    px: p.px,
    py: p.py + stride * 0.5,
    hipTurn: 80,
    shoulderTurn: 76,
    crouch: drop,
  };
}

function foot(p, name) {
  return {
    x: p[`${name}FootX`],
    // A raised heel lifts the ankle with it, so the toes stay on the turf.
    y: 3 + Math.max(p[`${name}Lift`] ?? 0, (p[`${name}Heel`] ?? 0) * HEEL_ANKLE_RISE),
    z: p[`${name}FootZ`] ?? -(p[`${name}FootY`] + 3) / RIG_DEPTH_RISE,
  };
}

// Existing clips author screen-height targets. Lift those into 3D once;
// camera choice never changes these canonical body positions.
const lifted = (x, screenY, z) => ({ x, y: -screenY - z * RIG_DEPTH_RISE, z });

/** How far apart along the pitch (rig units) his feet are in his stance, and how much further in a full stride. */
const STANCE_WIDTH = 32;
const FULL_STRIDE = 28;

/** How far (rig units) his hands work in front of his chest, and how far back past it the backlift takes them. */
const HANDS_AHEAD = 15;
const HANDS_BACK = 9;

/**
 * How far up the pitch his hands are, where a pose doesn't say: in front of his chest whichever way it's turned,
 * and drawn back towards the keeper as the bat goes up behind him.
 */
function handDepth(p, chest, angle) {
  const turn = p.shoulderTurn * RAD;
  const ahead = Math.cos(turn) * (HANDS_AHEAD - (p.px - chest.x) * Math.sin(turn));
  return chest.z + ahead - HANDS_BACK * Math.max(0, Math.sin(angle));
}

function goalsFor(pose) {
  const p = targets(pose);
  const frontFoot = foot(p, "front");
  const backFoot = foot(p, "back");
  // His weight goes with his stride: hips a little, chest more, head most, out over the front knee (or back).
  const press = Math.max(-1, Math.min(1, (frontFoot.z - backFoot.z - STANCE_WIDTH) / FULL_STRIDE));
  const pelvis = lifted(p.pelvisX, p.pelvisY, p.pelvisZ ?? (frontFoot.z + backFoot.z) * 0.5 + 3 * press);
  const chest = lifted(p.chestX, p.chestY, p.chestZ ?? pelvis.z + 1 + 7 * press);
  const head = lifted(p.headX, p.headY, p.headZ ?? chest.z + 1.5 + 4 * press);
  const angle = p.angle * RAD;
  const plane = Math.max(0, Math.min(1, p.plane ?? 0.85));
  // The plane only swings the bat from the off side behind him through to leg; `toOff` turns it on round to the off side.
  const azimuth = Math.atan2(plane, 1 - plane) + (p.toOff ?? 0) * RAD;
  const batDir = { x: Math.sin(angle) * Math.cos(azimuth), y: -Math.cos(angle), z: -Math.sin(angle) * Math.sin(azimuth) };
  const handZ = p.handZ ?? handDepth(p, chest, angle);
  return {
    pelvis,
    chest,
    head,
    frontFoot,
    backFoot,
    topHand: lifted(p.px, p.py, handZ),
    batDir,
    hipTurn: p.hipTurn * RAD,
    shoulderTurn: p.shoulderTurn * RAD,
    face: p.batFace ?? 1,
    angle,
    azimuth,
    lean: p.lean ?? 0,
    drop: p.drop ?? 0,
    frontToeYaw: (p.frontToeYaw ?? 0) * RAD,
    backToeYaw: (p.backToeYaw ?? 0) * RAD,
    frontHeel: p.frontHeel ?? 0,
    backHeel: p.backHeel ?? 0,
  };
}

/** Supply depth keyframes for existing clips; authored Z values take precedence. */
export function withBatterDepth(pose) {
  const g = goalsFor(pose);
  return {
    ...pose,
    frontFootZ: g.frontFoot.z,
    backFootZ: g.backFoot.z,
    pelvisZ: g.pelvis.z,
    chestZ: g.chest.z,
    headZ: g.head.z,
    handZ: g.topHand.z,
  };
}

/**
 * Opened up to a ball on his legs, `k` (0..1) of the way: hips and shoulders round towards the bowler, never less open
 * than the stroke has them, the front foot stepped across to leg (`lift` off the ground on the way) and pointing up the pitch, the back one turned after it.
 */
const OPEN = { hips: 22 * RAD, shoulders: 36 * RAD, frontToe: 60 * RAD, backToe: 25 * RAD, step: 20, hipStep: 4 };
function opened(g, k, lift = 0) {
  if (!(k > 0)) return g;
  const round = (turn, to) => turn - k * Math.max(0, turn - to);
  const point = (yaw, to) => yaw + k * Math.max(0, to - yaw);
  const leg = (at, by) => ({ ...at, x: at.x - k * by });
  return {
    ...g,
    hipTurn: round(g.hipTurn, OPEN.hips),
    shoulderTurn: round(g.shoulderTurn, OPEN.shoulders),
    frontToeYaw: point(g.frontToeYaw, OPEN.frontToe),
    backToeYaw: point(g.backToeYaw, OPEN.backToe),
    frontFoot: { ...leg(g.frontFoot, OPEN.step), y: g.frontFoot.y + lift },
    pelvis: leg(g.pelvis, OPEN.hipStep),
    // His weight goes with the step: chest and head stay over his hips. His hands stay on the ball's line.
    chest: leg(g.chest, OPEN.hipStep),
    head: leg(g.head, OPEN.hipStep),
  };
}

/**
 * Blend targets before IK, rather than lerping solved knees/elbows and shortening their bones. The bat turns the short
 * way round, or through `turn` (radians) when the caller has kept track of it: mid-swing the short way can change sides.
 */
function blendGoals(a, b, k, turn = null) {
  const result = {};
  for (const key of Object.keys(b)) {
    result[key] = typeof b[key] === "number" ? a[key] + (b[key] - a[key]) * k : mix3(a[key], b[key], k);
  }
  const delta = turn ?? Math.atan2(Math.sin(b.angle - a.angle), Math.cos(b.angle - a.angle));
  result.angle = a.angle + delta * k;
  result.batDir = {
    x: Math.sin(result.angle) * Math.cos(result.azimuth),
    y: -Math.cos(result.angle),
    z: -Math.sin(result.angle) * Math.sin(result.azimuth),
  };
  return result;
}

function poseGoals(pose) {
  const current = goalsFor(pose);
  if (!pose.from) return current;
  return blendGoals(
    current,
    poseGoals(pose.from),
    Math.max(0, Math.min(1, pose.fromK)),
    pose.fromTurn === undefined ? null : (pose.fromTurn * Math.PI) / 180,
  );
}

function hipsAt(pelvis, turn, half) {
  const offset = mul3(frontSideAt(turn), half);
  return { backHip: sub3(pelvis, offset), frontHip: add3(pelvis, offset) };
}

/** Which way a knee bends: between the way his hips face and the way that boot points, and up a little. */
function kneeWay(hipTurn, toeYaw) {
  const toe = { x: Math.cos(toeYaw), y: 0, z: Math.sin(toeYaw) };
  return add3(unit3(add3(facingAt(hipTurn), toe), toe), { x: 0, y: 0.3, z: 0 });
}

/** A wrist this near its own shoulder (rig units) is eased away, never closer than half as far: the elbow would whip round. */
const ROOM = 14;

/** From his top hand to the toe of the bat, and how near the turf the toe goes (rig units). */
const BAT_LENGTH = 36;
const TOE_FLOOR = 1;

/** How near the turf (rig units) a knee goes: resting on it in a sweep, never through it. */
const KNEE_FLOOR = 4;

/** A leg, its knee swung up and round as far as it must be to stay out of the ground. */
function legOf(hip, foot, thigh, shin, way) {
  const at = (k) => limb(hip, foot, thigh, shin, add3(mul3(way, 1 - k), { x: 0, y: 1.2 * k, z: 0 }));
  const straight = at(0);
  if (straight.joint.y >= KNEE_FLOOR) return straight;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 14; i++) {
    const k = (lo + hi) / 2;
    if (at(k).joint.y < KNEE_FLOOR) lo = k;
    else hi = k;
  }
  return at(hi);
}

/** A limb of two bones from `root` to `target`, bending `way` (a direction). */
const limb = (root, target, upper, lower, way) =>
  twoBone(root, target, upper, lower, add3(root, mul3(way, upper + lower)), 0.985);

/**
 * Canonical XYZ skeleton. It is independent of the camera and never changes match physics. `pose.build`
 * (slim, average, stocky) sizes his hips and shoulders; `pose.open` (0..1) turns him to a ball on his legs, `openLift` lifts the foot that steps.
 */
export function solveBatterSkeleton(pose) {
  const g = opened(poseGoals(pose), pose.open, pose.openLift);
  const size = sizesFor(pose.build);
  const originalPelvis = g.pelvis;
  let pelvis = { ...g.pelvis };
  // Move the pelvis into both legs' reach; planted ankle targets remain fixed.
  const legReach = (size.thigh + size.shin) * 0.98;
  for (let i = 0; i < 16; i++) {
    const previous = pelvis;
    for (const name of ["front", "back"]) {
      const hip = hipsAt(pelvis, g.hipTurn, size.hipHalf)[`${name}Hip`];
      const reached = withinReach3(g[`${name}Foot`], hip, legReach);
      pelvis = add3(pelvis, sub3(reached, hip));
    }
    if (length3(sub3(pelvis, previous)) < 1e-8) break;
  }
  const hips = hipsAt(pelvis, g.hipTurn, size.hipHalf);
  const shift = sub3(pelvis, originalPelvis);
  const trunk = batterTrunk(pelvis, unit3(sub3(g.chest, originalPelvis)), g.shoulderTurn, size);
  const chest = trunk.neck;
  const head = add3(chest, mul3(unit3(sub3(g.head, g.chest)), size.neck));
  const batDir = g.batDir;
  const grip = mul3(batDir, 4.5);
  let topHand = add3(g.topHand, shift);
  // Both wrists share one rigid grip. Constrain the grip as a whole to the
  // intersection of the two arms' reach spheres instead of separating hands.
  const { front: frontShoulder, back: backShoulder } = batterShoulders(trunk, topHand, add3(topHand, grip), size);
  const armReach = (size.upperArm + size.forearm) * 0.98;
  const keepWristClear = (shoulder, wrist) => {
    const delta = sub3(wrist, shoulder);
    const d = length3(delta);
    return d < ROOM ? add3(shoulder, mul3(unit3(delta), ROOM / 2 + (d * d) / (2 * ROOM))) : wrist;
  };
  topHand = keepWristClear(frontShoulder, topHand);
  topHand = sub3(keepWristClear(backShoulder, add3(topHand, grip)), grip);
  for (let i = 0; i < 16; i++) {
    const previous = topHand;
    topHand = clearOfBody(trunk, pelvis, topHand);
    topHand = sub3(clearOfBody(trunk, pelvis, add3(topHand, grip)), grip);
    topHand = withinReach3(frontShoulder, topHand, armReach);
    topHand = sub3(withinReach3(backShoulder, add3(topHand, grip), armReach), grip);
    // The toe of the bat rests on the turf at the lowest.
    const buried = TOE_FLOOR - (topHand.y + batDir.y * BAT_LENGTH);
    if (buried > 0) topHand = add3(topHand, { x: 0, y: buried, z: 0 });
    if (length3(sub3(topHand, previous)) < 1e-8) break;
  }
  const bottomHand = add3(topHand, grip);
  const { thigh, shin, upperArm, forearm } = size;
  const elbows = elbowWays(trunk, sub3(topHand, frontShoulder), sub3(bottomHand, backShoulder));
  const frontLeg = legOf(hips.frontHip, g.frontFoot, thigh, shin, kneeWay(g.hipTurn, g.frontToeYaw));
  const backLeg = legOf(hips.backHip, g.backFoot, thigh, shin, kneeWay(g.hipTurn, g.backToeYaw));
  const frontArm = limb(frontShoulder, topHand, upperArm, forearm, elbows.front);
  const backArm = limb(backShoulder, bottomHand, upperArm, forearm, elbows.back);
  return {
    pelvis,
    mid: trunk.mid,
    chest,
    head,
    chestUp: trunk.chestUp,
    chestFacing: trunk.facing,
    ...hips,
    frontShoulder,
    backShoulder,
    frontFoot: frontLeg.end,
    backFoot: backLeg.end,
    frontKnee: frontLeg.joint,
    backKnee: backLeg.joint,
    frontElbow: frontArm.joint,
    backElbow: backArm.joint,
    topHand,
    bottomHand,
    frontWrist: topHand,
    backWrist: bottomHand,
    batShoulder: add3(topHand, mul3(batDir, 9)),
    batToe: add3(topHand, mul3(batDir, BAT_LENGTH)),
    batDir,
    face: g.face,
    angle: g.angle,
    azimuth: g.azimuth,
    lean: g.lean,
    drop: g.drop,
    hipTurn: g.hipTurn,
    shoulderTurn: g.shoulderTurn,
    frontToeYaw: g.frontToeYaw,
    backToeYaw: g.backToeYaw,
    frontHeel: g.frontHeel,
    backHeel: g.backHeel,
  };
}

/** A boot's heel, ball and toe tip (rig units), as batter-surfaces.js draws it: turned by its toe yaw, the heel raised. */
export function footPoints(skeleton, name) {
  const ankle = skeleton[`${name}Foot`];
  const yaw = skeleton[`${name}ToeYaw`];
  const heel = skeleton[`${name}Heel`];
  const axis = { x: Math.cos(yaw), y: 0, z: Math.sin(yaw) };
  const base = ankle.y - 3 - heel * HEEL_ANKLE_RISE;
  const along = (d, y) => ({ ...add3(ankle, mul3(axis, d)), y });
  return { heel: along(-5, base + heel), ball: along(BOOT_TOE - 3, base), toe: along(BOOT_TOE, base) };
}

/** The fingers on from the wrist along the forearm (rig units), relaxed as the shared skeleton's are. */
const fingersAlong = (elbow, wrist) => add3(wrist, mul3(unit3(sub3(wrist, elbow)), 0.13 * UNITS_PER_METRE));

/** Convert one joint to match-world metres without making it a simulation collider. */
export function batterJointToWorld(joint, anchor, heightScale = 1) {
  return add3(anchor, mul3(joint, heightScale / UNITS_PER_METRE));
}

/**
 * The striker's joints under the shared skeleton's names (render/rig/skeleton.js JOINTS), in metres from his
 * stance origin: a right-hander's front side is his left, a left-hander's his right (and the world mirrored).
 * One set of names lets one drawing and one set of checks serve every figure.
 */
export function batterJoints(skeleton, hand = "right") {
  const left = hand === "left";
  const m = (p) => ({ x: (left ? -p.x : p.x) / UNITS_PER_METRE, y: p.y / UNITS_PER_METRE, z: p.z / UNITS_PER_METRE });
  const side = (front, back) => (left ? [back, front] : [front, back]);
  const [hipL, hipR] = side(skeleton.frontHip, skeleton.backHip);
  const [shoulderL, shoulderR] = side(skeleton.frontShoulder, skeleton.backShoulder);
  const [kneeL, kneeR] = side(skeleton.frontKnee, skeleton.backKnee);
  const [ankleL, ankleR] = side(skeleton.frontFoot, skeleton.backFoot);
  const [elbowL, elbowR] = side(skeleton.frontElbow, skeleton.backElbow);
  const [handL, handR] = side(skeleton.topHand, skeleton.bottomHand);
  // (His rig calls the top of his chest what the shared skeleton calls the neck.)
  const joints = { pelvis: skeleton.pelvis, chest: skeleton.mid, neck: skeleton.chest, head: skeleton.head };
  Object.assign(joints, { hipL, hipR, shoulderL, shoulderR, kneeL, kneeR, ankleL, ankleR, elbowL, elbowR, handL, handR });
  // Heel, ball and toes from his boots (batter-surfaces.js), the fingers on along each forearm.
  const feet = { front: footPoints(skeleton, "front"), back: footPoints(skeleton, "back") };
  const [footL, footR] = side(feet.front, feet.back);
  Object.assign(joints, {
    heelL: footL.heel,
    ballL: footL.ball,
    toeL: footL.toe,
    heelR: footR.heel,
    ballR: footR.ball,
    toeR: footR.toe,
  });
  const [gripL, gripR] = side(
    fingersAlong(skeleton.frontElbow, skeleton.topHand),
    fingersAlong(skeleton.backElbow, skeleton.bottomHand),
  );
  Object.assign(joints, { fingersL: gripL, fingersR: gripR });
  const out = Object.fromEntries(Object.entries(joints).map(([name, p]) => [name, m(p)]));
  out.up = unit3(sub3(out.neck, out.pelvis));
  return out;
}
