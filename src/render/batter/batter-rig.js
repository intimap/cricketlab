import { drawLine, fillEllipse, fillPolygon } from "../../engine/screen.js";
import { groundShadow } from "../kit.js";
import { drawBat } from "./bat.js";
import { drawBatterFigure } from "./batter-figure.js";
import { UNITS_PER_METRE } from "./batter-skeleton.js";

/**
 * The striker in the close view: his key poses, the projected 3D skeleton solved from a pose and the drawing
 * of him in kit (batter-figure.js, the shared figure drawing).
 */

export { BATTER_POSES, lerpPose, reachPose } from "./batter-poses.js";
export { solveBatterSkeleton, batterJointToWorld } from "./batter-skeleton.js";
export { solveBatterRig } from "./batter-projection.js";
import { solveBatterRig } from "./batter-projection.js";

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

/**
 * The striker in the close view, feet at (x, y). (`number` is no longer drawn.) A
 * jointed skeleton (hips, knees, shoulders, elbows) is solved from the pose's
 * feet, hips and hands, then fleshed out with kit, pads, gloves and helmet.
 * Seen from behind, unless `front` (from the bowler's end): then mirrored, face on.
 * `parts`: "all", or "shadow" / "body" to draw his ground shadows and the rest of him separately.
 */
export function drawBatter(x, y, scale, pose, kit, number = 0, front = false, parts = "all") {
  // Face-on is mirrored; so is a left-hander, so a left-hander face-on isn't. Mirrored here, point by point,
  // rather than by flipping the canvas, so his shading still comes from the sun's side.
  const mx = front !== (kit.hand === "left") ? -1 : 1;
  const at = (p) => ({ x: x + p.x * scale * mx, y: y + p.y * scale });
  const rig = solveBatterRig({ ...pose, build: kit.build }, front);
  if (parts !== "body") {
    groundShadow(x + 1 * scale * mx, y - 2 * scale, 15 * scale, 5 * scale, 0.28);
    for (const shadow of [rig.frontFootShadow, rig.backFootShadow]) {
      const foot = at(shadow);
      fillEllipse(foot.x, foot.y, 6 * scale, 1.6 * scale, "rgba(0,0,0,0.24)");
    }
  }
  if (parts === "shadow") return;
  const poly = (points, color) => fillPolygon(points.map(at), color);
  const line = (a, b, w, color) => {
    const p = at(a);
    const q = at(b);
    drawLine(p.x, p.y, q.x, q.y, Math.max(1, Math.round(w * scale)), color);
  };
  const bat = {
    draw: () => drawBat({ bat: rig.bat }, poly, line, kit.grip, kit.batGlow ?? 0),
    depth: rig.batDepth / UNITS_PER_METRE,
    points: rig.bat.faces.flatMap((face) => face.points.map(at)),
  };
  drawBatterFigure(rig.skeleton, { ...kit, number: front ? 0 : number }, { x, y, scale, mx, away: front ? -1 : 1 }, bat);
}
