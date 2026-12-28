// Compose the additional poses without growing the existing three-clip module.
import { extendDriveShots } from "./batter-shots/drive.js";
import { extendBackFootShots } from "./batter-shots/back-foot.js";
import { extendSweeps } from "./batter-shots/sweeps.js";
import { extendRamps } from "./batter-shots/ramps.js";
import { extendTouchShots } from "./batter-shots/touch.js";
import { extendPulls } from "./batter-shots/pulls.js";
import { extendCuts } from "./batter-shots/cuts.js";
import { extendBigHits } from "./batter-shots/big-hits.js";
import { extendScoop } from "./batter-shots/scoop.js";
import { extendVariantShots } from "./batter-shots/variants.js";
export function extendBatterShots(context) {
  const built = Object.assign(
    {},
    extendDriveShots(context),
    extendBackFootShots(context),
    extendSweeps(context),
    extendRamps(context),
    extendTouchShots(context),
    extendCuts(context),
    extendPulls(context),
    extendScoop(context),
  );
  // Strokes built on those (the whipped clip on the clip off the pads, the sway on the leave...).
  const withClips = { ...context, clips: { ...context.clips, ...built } };
  return Object.assign(built, extendBigHits(withClips), extendVariantShots(withClips));
}
