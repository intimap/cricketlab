/**
 * The striker in the close view: his key poses, the projected 3D skeleton solved from a pose and the drawing
 * of him in kit (batter-figure.js, the shared figure drawing).
 */

export { BATTER_POSES, lerpPose, reachPose } from "./batter-poses.js";
export { solveBatterSkeleton, batterJointToWorld } from "./batter-skeleton.js";
export { solveBatterRig } from "./batter-projection.js";

/**
 * Two-bone inverse kinematics: where the middle joint (knee or elbow) sits so
 * bones of length l1 and l2 join `from` to `to`. `prefer` picks between the
 * two mirror-image solutions.
 */
export function joint(from, to, l1, l2, prefer) {
  const { mx, my, nx, ny, out } = bendOf(from, to, l1, l2);
  return prefer({ x: mx + nx * out, y: my + ny * out }, { x: mx - nx * out, y: my - ny * out });
}

/**
 * The pieces of a two-bone solve: the point on the line from `from` to `to` level with the middle
 * joint, the unit normal to that line, and how far off it the joint sits. The limb never quite
 * locks straight (96% of its length), so a joint at full stretch doesn't snap from side to side.
 */
function bendOf(from, to, l1, l2) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 0.01;
  // Nor fully folds: a hand passing right by its shoulder would fling the elbow about.
  const d = Math.max(Math.abs(l1 - l2) + 4, Math.min(dist, (l1 + l2) * 0.96));
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const ux = dx / dist;
  const uy = dy / dist;
  return { mx: from.x + ux * along, my: from.y + uy * along, nx: -uy, ny: ux, out };
}
