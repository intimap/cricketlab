import { COLORS, drawPanel, fillPolygon, fillRect } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";

/** A control drawn as a key: its name on a raised cap, sunk and lit while it's pressed. An arrow is drawn as one. */

const ARROWS = {
  UP: [
    [0, -3.5],
    [4, 3],
    [-4, 3],
  ],
  DOWN: [
    [0, 3.5],
    [4, -3],
    [-4, -3],
  ],
};

/** How wide a cap is at this scale. */
export const capWidth = (label, scale = 1) => (ARROWS[label] ? 16 * scale : Math.max(16 * scale, textWidth(label, scale) + 10));
export const capHeight = (scale = 1) => 9 + 7 * scale;

/** The cap with its top left at (x, y). `down`: pressed now; `done`: it's been tried. */
export function drawKeyCap(label, x, y, { scale = 1, down = false, done = false } = {}) {
  const [w, h] = [capWidth(label, scale), capHeight(scale)];
  const top = y + (down ? 2 : 0);
  if (!down) fillRect(x + 1, y + h - 1, w - 2, 3, COLORS.shade);
  drawPanel(x, top, w, h, down ? COLORS.gold : done ? "#24563a" : "#14301f", down || done ? COLORS.cream : COLORS.gold2);
  const color = down ? COLORS.black : done ? COLORS.mint : COLORS.cream;
  const arrow = ARROWS[label];
  if (arrow) {
    const points = arrow.map(([dx, dy]) => ({ x: x + w / 2 + dx * scale, y: top + h / 2 + dy * scale }));
    return void fillPolygon(points, color);
  }
  drawText(label, x + w / 2, top + (h - 7 * scale) / 2, { align: "center", scale, color, shadow: null });
}
