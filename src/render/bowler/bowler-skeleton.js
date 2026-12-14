import { add3, mul3, v3 } from "../rig/vec3.js";
import { BODY, REF_HEIGHT, bodyFor } from "../rig/body.js";
import { trunk, leg, arm, skeletonOf, offset, plantedPelvis, RAD } from "../rig/skeleton.js";

/**
 * The bowler's joints from a pose (bowler-action.js), on the shared skeleton (render/rig/): metres, `x` to the
 * bowler's right of his run line, `y` up, `z` down the pitch in the world. The body is his own height and build;
 * where the feet plant does not scale. What's his alone is the bowling arm: round its shoulder in the shoulders'
 * plane, straight through the delivery because its hand is placed on the arm's full reach.
 */

// The shared body's sizes and solver, under the names older callers and tests use.
export const BOWLER_BODY = BODY;
export { twoBone } from "../rig/limbs.js";

/** The ball hand while running in, when a pose gives none (from its shoulder: right, up, forward). */
const CARRY = { r: -0.08, up: -0.32, fwd: 0.16 };

/** Every joint of the bowler for `pose`, `height` metres tall, of `build` (render/skins.js BUILDS). */
export function bowlerSkeleton(pose, height = REF_HEIGHT, build = "average") {
  const body = bodyFor(height, build);
  const k = body.k;
  const pelvis = plantedPelvis(
    pose.pelvis,
    pose.hips,
    [
      [pose.left, -1],
      [pose.right, 1],
    ],
    body,
  );
  const t = trunk({ ...pose, pelvis }, body);
  const { up, across, facing } = t;
  const legs = { left: leg(t, t.hipL, pose.left, -1, body), right: leg(t, t.hipR, pose.right, 1, body) };

  // Front arm: the hand placed from its shoulder, the elbow down and back (a little out), as a runner's is.
  const frontTarget = add3(t.shoulderL, offset(pose.frontHand, k));
  const frontPole = add3(add3(t.shoulderL, mul3(across, -0.15)), v3(0, -0.4, 0.35));
  const front = arm(t.shoulderL, frontTarget, frontPole, body);

  // Bowling arm: round its shoulder in the shoulders' plane (0 down, 180 up), blended from the carried ball.
  const armLength = body.upperArm + body.forearm;
  const angle = pose.arm.angle * RAD;
  const round = add3(mul3(up, -Math.cos(angle)), mul3(across, Math.sin(angle)));
  const circle = add3(t.shoulderR, mul3(round, armLength * pose.arm.reach));
  const carried = add3(t.shoulderR, offset(pose.arm.hand ?? CARRY, k));
  const w = pose.arm.weight;
  const bowlTarget = add3(mul3(carried, 1 - w), mul3(circle, w));
  // The elbow points back and down while he carries the ball; round the circle it trails the hand, so it
  // bends the way the arm turns and never lines up with it.
  const carryPole = add3(t.shoulderR, add3(v3(0, -0.3, 0), mul3(facing, -0.35)));
  const trailing = add3(mul3(up, Math.sin(angle)), mul3(across, Math.cos(angle)));
  const circlePole = add3(add3(t.shoulderR, mul3(trailing, 0.4)), mul3(round, 0.2));
  const bowlPole = add3(mul3(carryPole, 1 - w), mul3(circlePole, w));
  const bowl = arm(t.shoulderR, bowlTarget, bowlPole, body);

  return skeletonOf(t, legs, { left: front, right: bowl });
}
