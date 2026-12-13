import { add3, sub3, mul3, unit3, length3, cross3, dot3, v3 } from "./vec3.js";

/**
 * Elbows and knees: two bones from a root (shoulder, hip) to an end (hand, ankle), solved in 3D. Neither bone
 * ever stretches, and the joint never quite locks straight, so nothing snaps or hyperextends. Two ways to say
 * which way the joint bends:
 *   twoBone          towards a pole, a point in space (the knee forward, the elbow out and back)
 *   solveTwoBone3    by a hinge direction carried along the limb, which can't flip as the hand crosses a pole
 */

/** Two bones from `origin` towards `target`, bending towards `pole`; never stretched, `lock` of full reach at most. */
export function twoBone(origin, target, upper, lower, pole, lock = 0.998) {
  const delta = sub3(target, origin);
  const dist = Math.max(Math.abs(upper - lower) + 0.01, Math.min(length3(delta), (upper + lower) * lock));
  const axis = unit3(delta);
  const end = add3(origin, mul3(axis, dist));
  const toPole = sub3(pole, origin);
  let side = sub3(toPole, mul3(axis, dot3(toPole, axis)));
  if (length3(side) < 1e-6) side = cross3(axis, v3(0, 0, 1));
  const along = (upper * upper - lower * lower + dist * dist) / (2 * dist);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along));
  return { joint: add3(add3(origin, mul3(axis, along)), mul3(unit3(side), out)), end };
}

/**
 * Two-bone IK in a 3D hinge plane. Unreachable goals are clamped before solving,
 * so neither bone stretches. Hinge coordinates pick a bend in a transported
 * frame, keeping elbows and knees from flipping between two 2D solutions.
 */
export function solveTwoBone3(origin, target, upper, lower, hinge) {
  const delta = sub3(target, origin);
  const axis = unit3(delta, { x: 0, y: -1, z: 0 });
  const distance = Math.max(Math.abs(upper - lower) + 0.01, Math.min(length3(delta), (upper + lower) * 0.985));
  const end = add3(origin, mul3(axis, distance));
  // Transport a hinge frame from -Z onto the limb axis. Projecting a fixed
  // pole directly onto the limb would flip it when the hand crosses that pole.
  const denominator = 1 - axis.z;
  const across =
    denominator > 1e-6
      ? { x: 1 - (axis.x * axis.x) / denominator, y: (-axis.x * axis.y) / denominator, z: axis.x }
      : { x: 1, y: 0, z: 0 };
  const up =
    denominator > 1e-6
      ? { x: (-axis.x * axis.y) / denominator, y: 1 - (axis.y * axis.y) / denominator, z: axis.y }
      : { x: 0, y: -1, z: 0 };
  const bend = unit3(add3(mul3(across, hinge.x), mul3(up, hinge.y)));
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const height = Math.sqrt(Math.max(0, upper * upper - along * along));
  return { joint: add3(add3(origin, mul3(axis, along)), mul3(unit3(bend), height)), end };
}
