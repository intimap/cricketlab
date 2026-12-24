import { COLORS, fillRect } from "../engine/screen.js";
import { drawText } from "../engine/text.js";

/**
 * STEP AND SWING's gauge (scenes/step-swing.js), beside him: a bar that fills as the bat goes back, notched at a poke
 * and the usual shot, and the swing it made underneath. `g`: { size (0..1), name, colour, marks (0..1) }.
 */
const W = 6;
const H = 46;

export function drawStepGauge(x, y, { size, name, colour, marks }) {
  fillRect(x - 3, y - H - 3, W + 6, H + 6, "rgba(10, 30, 18, 0.55)");
  fillRect(x, y - H, W, H, "#2c6b45");
  const filled = Math.round(H * size);
  fillRect(x, y - filled, W, filled, colour);
  for (const m of marks) fillRect(x - 2, y - Math.round(H * m), W + 4, 1, COLORS.cream);
  if (name) drawText(name, x + W / 2, y + 8, { align: "center", color: colour, outline: COLORS.shade });
}
