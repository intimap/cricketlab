import { CREASE, PITCH_LENGTH, RUN_LENGTH } from "../sim/geometry.js";
import { drawY2kRuns } from "./y2k/y2k-meters.js";

/**
 * The run bar: the pitch laid on its side just above the score bar while the ball's in play, the
 * striker's end on the left, with each batter where he is along it (scenes/run-bar.js says when). The
 * stumps and popping creases are marked; a batter out of his ground has a red edge, in it a green one,
 * and an arrow shows which way he's going. When a throw's coming in, that end's stumps flash.
 *
 * A batter diving (or down after one) is drawn flat. Batting, "DIVE!" flashes over the bar while one is close
 * enough to dive, and "+1" (+2...) shows the runs asked for after this one.
 *
 * bar: { runners: [{ progress (0 at the striker's end's crease, 1 at the other), dir (-1, 0, 1), kit, down }],
 *        throwTo: 0, 1 or null, dive, queued }
 */

/** Along the foot, where the strip is between balls: between the two thumbs. */
export const RUN_BAR = Object.freeze({ x: 192, y: 336, w: 256, h: 16 });

/** Where the ends and the batters come on the bar (px). */
const placesOn = (bar, at) => ({
  ends: [
    { x: at(0), crease: at(CREASE), coming: bar.throwTo === 0 },
    { x: at(PITCH_LENGTH), crease: at(PITCH_LENGTH - CREASE), coming: bar.throwTo === 1 },
  ],
  runners: bar.runners.map(({ progress, dir, down, kit }) => ({
    x: at(CREASE + progress * RUN_LENGTH),
    dir,
    down,
    out: progress > 0.001 && progress < 0.999,
    shirt: kit.shirt,
    cap: kit.cap,
  })),
});

export function drawRunBar(bar, now = 0) {
  const { x, y, w, h } = RUN_BAR;
  const left = x + 12;
  const right = x + w - 12;
  const at = (z) => Math.round(left + ((z + 0.5) / (PITCH_LENGTH + 1)) * (right - left));
  return drawY2kRuns({ x, y, w, h, now, dive: bar.dive, queued: bar.queued, ...placesOn(bar, at) });
}
