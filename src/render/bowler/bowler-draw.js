import { drawRigFigure } from "../rig/figure-draw.js";

/**
 * The bowler drawn from his skeleton (bowler-skeleton.js) in the close view: the shared figure drawing
 * (render/rig/figure-draw.js), bare-headed, with the ball in his bowling hand when opts.ball is given.
 *
 * view: { root: screen point under his pelvis, ppm: pixels per metre, line: his run line's world x,
 *         sx: screen x per metre of world x (+1 or -1), away: +1 if farther down the pitch is larger z
 *         (the camera behind the striker), -1 from the bowler's end, mirror: -1 for a left-armer }.
 */
export function drawBowlerRig(skeleton, kit, view, opts = {}) {
  drawRigFigure(skeleton, kit, view, { ball: opts.ball });
}
