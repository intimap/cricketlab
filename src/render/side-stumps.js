import { drawLine, fillRect } from "../engine/screen.js";
import { projectWide } from "./camera.js";
import { STUMP_HEIGHT } from "./ground-paint.js";

/**
 * The stumps through the side-on replay camera (render/venue/venue-cameras.js sideWideCamera), drawn live
 * rather than baked into the picture so a broken wicket shows as it happens. Side on, the three stumps
 * stand one behind another: a single post with the bails on top, or knocked back after a wicket.
 */

const DEFAULT_COLOURS = { wood: "#9a6a2c", shade: "#5e3d17", bail: "#c8955a" };
const STUMP_WIDTH = 0.036;

/** The stumps at world z: standing, or (broken) leaning away from the pitch with the bails off. */
export function drawSideStumps(z, broken, colours = DEFAULT_COLOURS) {
  const base = projectWide(0, 0, z);
  const tip = projectWide(0, STUMP_HEIGHT, z);
  const len = base.y - tip.y;
  if (len < 2) return;
  const ppm = len / STUMP_HEIGHT;
  const w = Math.max(1, Math.round(STUMP_WIDTH * ppm));
  if (!broken) {
    fillRect(Math.round(base.x - w / 2), Math.round(tip.y), w, Math.round(len), colours.wood);
    fillRect(Math.round(base.x + w / 2) - 1, Math.round(tip.y), 1, Math.round(len), colours.shade);
    // The bails, a touch wider than the stump, along the top.
    fillRect(Math.round(base.x - w / 2 - 1), Math.round(tip.y) - 1, w + 2, Math.max(1, Math.round(0.016 * ppm)), colours.bail);
    return;
  }
  // Knocked back away from the pitch: which way that is on screen.
  const away = Math.sign(projectWide(0, 0, z < 10 ? z - 1 : z + 1).x - base.x) || 1;
  for (const [angle, shift] of [
    [0.32, 0],
    [0.55, 0.06],
    [0.15, -0.05],
  ]) {
    const foot = base.x + shift * ppm * away;
    drawLine(foot, base.y, foot + Math.sin(angle) * len * away, base.y - Math.cos(angle) * len, w, colours.wood);
  }
  // A bail flying off behind.
  const bx = Math.round(base.x + away * len * 0.9);
  fillRect(
    bx,
    Math.round(base.y - len * 0.5),
    Math.max(2, Math.round(0.11 * ppm)),
    Math.max(1, Math.round(0.016 * ppm)),
    colours.bail,
  );
}
