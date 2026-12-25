import { ctx } from "../engine/screen.js";
import { WIDTH } from "../engine/screen.js";
import { CLOSE_Y_OFFSET, projectClose } from "../render/camera.js";

/**
 * The close camera tilting up after a skied ball: it follows the ball up so it doesn't vanish off the top,
 * and comes back down as it falls. The picture moves down the screen by the tilt (px), and the gap over the
 * scenery is filled with its own sky. On a spring, like the wide camera (scenes/wide-director.js).
 * Presentation only.
 */

/** Keep the ball at least this far (px) below the top of the screen, tilting at most MAX px. */
const HEADROOM = 34;
const MAX = 120;
/** The spring: stiffness (1/s) and damping (a little under 1, so it eases in without a bounce). */
const STIFF = 9;
const DAMPING = 0.9;

/** How far up (px) the camera wants to tilt for this ball, from where the ball is on screen. */
export function tiltWanted(scene) {
  const cur = scene.cur;
  // There's a net overhead.
  if (scene.ground?.venue?.lanes) return 0;
  const live = cur?.play?.live;
  if (!live || !cur.contactDone || live.dead || live.ball.held >= 0 || live.ball.throwing) return 0;
  const b = live.ball.pos;
  if (b.y < 3) return 0;
  const p = projectClose(b.x, b.y, b.z);
  if (!p) return 0;
  return Math.max(0, Math.min(MAX, HEADROOM - p.y));
}

/** Move the tilt on (call each frame before drawing). */
export function stepTilt(scene, dt) {
  const t = (scene.tilt ??= { px: 0, v: 0 });
  const want = scene.view === "close" ? tiltWanted(scene) : 0;
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    t.v += (STIFF * STIFF * (want - t.px) - 2 * DAMPING * STIFF * t.v) * h;
    t.px = Math.max(0, t.px + t.v * h);
  }
  if (scene.view !== "close") Object.assign(t, { px: 0, v: 0 });
}

/** How far down (whole px) the close picture is moved just now. */
export const tiltPx = (scene) => Math.round(scene.tilt?.px ?? 0);

/**
 * Before the close picture is drawn moved down by `px`: fill the strip it leaves at the top with the
 * scenery's own sky (its top row, stretched), so the tilt shows more sky rather than a gap.
 */
export function fillTiltSky(art, px) {
  const gap = px + CLOSE_Y_OFFSET + 1;
  if (gap <= 0) return;
  ctx.drawImage(art, 0, 0, art.width, 1, 0, 0, WIDTH, gap);
}
