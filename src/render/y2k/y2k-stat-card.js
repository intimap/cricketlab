import { WIDTH, ctx } from "../../engine/screen.js";
import { drawText } from "../../engine/text.js";
import { clamp } from "../../math.js";
import { TEXT } from "../text-styles.js";
import { drawBox, drawStripe } from "./y2k-parts.js";

/** The card of figures that slides in beside a close-up of a player (sim/player-card.js says what's on it). */

const CARD = { w: 176, top: 132, row: 15 };

/** `t`: seconds since it came. `name` across the top, `rows` of [label, value], and `foot` along the bottom in orange. */
export function drawStatCard({ name, rows, foot = "" }, t) {
  if (t <= 0 || !rows.length) return;
  const k = 1 - (1 - clamp(t / 0.3)) ** 3;
  const { w, top, row } = CARD;
  const x = WIDTH - w - 14;
  const h = 24 + rows.length * row + (foot ? 16 : 4);
  ctx.save();
  ctx.globalAlpha = k;
  ctx.translate((1 - k) * 60, 0);
  drawBox(x, top, w, h);
  drawText(name.toUpperCase(), x + w / 2, top + 8, { align: "center", ...TEXT.value });
  rows.forEach(([label, value], i) => {
    const y = top + 22 + i * row;
    drawStripe(x + 4, y, w - 8, row - 1, i);
    drawText(label, x + 10, y + 3, { ...TEXT.secondary });
    drawText(value, x + w - 10, y + 3, { align: "right", ...TEXT.value });
  });
  if (foot) drawText(foot, x + w / 2, top + h - 13, { align: "center", ...TEXT.warning });
  ctx.restore();
}
