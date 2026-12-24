import { bodyFor } from "./rig/body.js";
import { figureSkeleton } from "./rig/figure-poses.js";
import { drawRigFigure } from "./rig/figure-draw.js";

// The wide view's tiny figures live in tiny-figures.js; older callers import them from here.
export { drawTinyFigure, fielderPose } from "./tiny-figures.js";
// The scene sets the sun's side for every figure's shading (rig/figure-light.js).
export { setFigureLight } from "./rig/figure-light.js";

/** Everyone but the striker: keeper, fielders, umpires, the non-striker and runners, close up and zoomed in. */

/** Poses seen side-on, facing the way he's going across the screen. */
const SIDE_ON = new Set(["sprint"]);

/** His joints in the pose `opts` asks for (see drawFigure), turned to face `facing` degrees. */
export function figureJoints(opts, facing) {
  const { kit } = opts;
  const body = bodyFor(kit.height ?? 1.82, kit.build ?? "average");
  return figureSkeleton(opts.pose, opts.phase ?? 0, body, facing, opts.side ?? 1, opts.tweak);
}

/**
 * A full-size figure on the shared skeleton (render/rig/), feet at (x, y), `height` pixels tall, facing the
 * camera unless `back` (seen from behind) or a side-on pose.
 * opts: { kit, pose (render/rig/figure-poses.js), phase (a gait's cycles, or 0..1 through a move), umpire?,
 *         bat? (a batter: pads, helmet, his bat), keeper?, back?, flip? (a side-on pose facing left),
 *         side? (-1: a dive to his left), lookAt? (a screen point his eyes follow), facing? (degrees: 0 to the
 *         camera, 180 away, -90 facing right on screen; the walk-outs), tweak? (a change to the pose's spec:
 *         render/walk-out-poses.js), headwear? ("bare", "cap", "hat" or "helmet" in place of the usual) }
 */
export function drawFigure(x, y, height, opts) {
  const kit = opts.kit;
  const metres = kit.height ?? 1.82;
  const back = !!opts.back;
  // Side-on he faces right on screen (-90), or left when flipped; seen from behind it's the other way.
  // A batter diving along the pitch is turned a little, so he isn't all foreshortened.
  const turn = opts.pose === "dive" ? 35 : 0;
  const facing = opts.facing ?? (SIDE_ON.has(opts.pose) ? (back !== !!opts.flip ? 90 : -90) : back ? 180 - turn : turn);
  const skeleton = figureJoints(opts, facing);
  drawRigFigure(
    skeleton,
    kit,
    { root: { x, y }, ppm: height / metres, line: 0, sx: 1, away: 1, anchor: { x: 0, z: 0 } },
    {
      umpire: opts.umpire,
      bat: opts.bat,
      keeper: opts.keeper,
      headwear: opts.headwear ?? (opts.umpire ? "hat" : opts.bat ? "helmet" : "cap"),
      finger: opts.pose === "outFinger",
      lookAt: opts.lookAt,
    },
  );
}
