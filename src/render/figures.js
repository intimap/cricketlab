import { bodyFor } from "./rig/body.js";
import { figureSkeleton, turned } from "./rig/figure-poses.js";
import { mixJoints, overOrigin } from "./rig/figure-blend.js";
import { strideOf } from "./rig/figure-gait.js";
import { bowlerSkeleton } from "./bowler/bowler-skeleton.js";

// The wide view's tiny figures live in tiny-figures.js; older callers import them from here.
export { fielderPose } from "./tiny-figures.js";

/** Everyone but the striker: keeper, fielders, umpires, the non-striker and runners, close up and zoomed in. */

/**
 * His joints in the pose `opts` asks for (see drawFigure), turned to face `facing` degrees. A bowler breaking out of
 * his action (opts.from: { rig, k }, render/bowler-motion.js) is `k` of the way from it, his run-up's way `ahead`.
 */
export function figureJoints(opts, facing, ahead = 0) {
  const { kit, from } = opts;
  const body = bodyFor(kit.height ?? 1.82, kit.build ?? "average");
  const joints = figureSkeleton(
    opts.pose,
    opts.phase ?? 0,
    body,
    facing,
    opts.side ?? 1,
    opts.tweak,
    opts.own ?? strideOf(kit),
    opts.rest,
  );
  if (!from) return joints;
  const { action, arm } = from.rig;
  const before = overOrigin(bowlerSkeleton(action, kit.height, kit.build), action.pelvis, arm);
  return { ...joints, ...mixJoints(turned(before, ahead), joints, from.k) };
}
