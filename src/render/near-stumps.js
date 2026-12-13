import { fillRect, drawLine } from "../engine/screen.js";
import { projectClose } from "./camera.js";
import { STUMP_X, STUMP_HEIGHT } from "./ground-paint.js";

/**
 * The near stumps in the close view, drawn through the close camera (render/camera.js) so their spacing,
 * height and thickness match the pitch, the creases and the ball: standing, or broken after a wicket.
 * Colours are the ground's own (render/grounds.js `stumps`).
 */

// A stump is about 3.6 cm across; the camera widens everything near the stumps by 1.75 (warpLateral), so the
// line of the ball against them reads, and the stumps are widened with it.
const STUMP_WIDTH = 0.036 * 1.75;
const BAIL_DROP = 0.012;

const DEFAULT_COLOURS = { wood: "#9a6a2c", shade: "#5e3d17", bail: "#c8955a" };

/** One stump from base to tip on screen, lit from the left with a shaded right edge. */
function stump(base, tip, width, colours) {
  const w = Math.max(3, Math.round(width));
  const left = Math.round(base.x - w / 2);
  const top = Math.round(tip.y);
  const h = Math.round(base.y) - top;
  fillRect(left, top, w, h, colours.wood);
  fillRect(left + w - Math.max(1, Math.round(w / 3)), top, Math.max(1, Math.round(w / 3)), h, colours.shade);
  fillRect(left + 1, top, 1, h, colours.bail);
}

/** The near stumps standing at world z (0, or the pitch length when the camera is behind the bowler). */
export function drawNearStumps(z, colours = DEFAULT_COLOURS) {
  const tops = [];
  for (const x of STUMP_X) {
    const base = projectClose(x, 0, z);
    const tip = projectClose(x, STUMP_HEIGHT, z);
    stump(base, tip, STUMP_WIDTH * 880 * base.s, colours);
    tops.push(tip);
  }
  // Two bails, resting in the grooves along the tops.
  const y = Math.round(projectClose(0, STUMP_HEIGHT + BAIL_DROP, z).y);
  const h = Math.max(2, Math.round(0.016 * 700 * tops[0].s));
  for (const [a, b] of [
    [tops[0], tops[1]],
    [tops[1], tops[2]],
  ]) {
    fillRect(Math.round(a.x - 1), y, Math.round(b.x - a.x) + 2, h, colours.bail);
  }
}

/** The near stumps after a wicket: the outer two knocked back at angles, the middle one flat, bails gone. */
export function drawBrokenStumps(z, colours = DEFAULT_COLOURS) {
  const width = Math.max(3, STUMP_WIDTH * 880 * projectClose(0, 0, z).s);
  const lean = (x, angle) => {
    const base = projectClose(x, 0, z);
    const tip = projectClose(x, STUMP_HEIGHT, z);
    const len = base.y - tip.y;
    const end = { x: base.x + Math.sin(angle) * len, y: base.y - Math.cos(angle) * len };
    drawLine(base.x, base.y, end.x, end.y, width, colours.wood);
    drawLine(base.x + width / 3, base.y, end.x + width / 3, end.y, Math.max(1, width / 3), colours.shade);
  };
  lean(STUMP_X[0], -0.35);
  lean(STUMP_X[2], 0.28);
  // The middle stump out of the ground, lying across the crease.
  const a = projectClose(-0.06, 0, z + 0.25);
  const b = projectClose(0.3, 0, z + 0.05);
  drawLine(a.x, a.y, b.x, b.y, width, colours.wood);
}

/** The standing stumps' cast-shadow box for scenes/match-shadows.js: feet at z, 0.71 m tall. */
export const nearStumpsCast = (z) => ({ x: 0, z, height: STUMP_HEIGHT });
