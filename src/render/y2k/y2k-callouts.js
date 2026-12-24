import { WIDTH, ctx } from "../../engine/screen.js";
import { drawText, textWidth, wrapText } from "../../engine/text.js";
import { TEXT } from "../text-styles.js";
import { ORANGE, down, glass, leaning } from "./y2k-hud.js";
import { opened, settle, spring } from "./y2k-motion.js";
import { drawCells } from "./y2k-parts.js";

/** What pops up over play in the Y2K look: the speed gun's reading, and what someone in the middle says. */

const LIME = "#b6ff3a";
const RED = "#ff3048";
const AMBER = "#ffa51e";
const NAVY = "#0a1a4c";

/** How fast (km/h) fills the speed gun's cells. */
const FLAT_OUT = 160;

/** The speed gun: the figure in metal, a row of cells like a rev counter's, and what the ball did under it. */
export function drawY2kSpeed(kmh, lines, x, y, w, h) {
  // It comes in from the side and the needle climbs, as if it had just been read.
  const t = opened(`speed ${kmh}`);
  const read = settle(t, 0.5);
  ctx.save();
  ctx.translate((w + 12) * (1 - settle(t, 0.22)), 0);
  glass(x, y, w, h, 7, 0);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(x + 1, y + h, w - 1, 1.6);
  drawText(`${Math.round(kmh * (0.6 + 0.4 * read))} KM/H`, x + w / 2 + 2, y + 3, {
    align: "center",
    ...TEXT.highlight,
    scale: 2,
  });
  drawCells(x + 9, y + 19, w - 16, 4, Math.max(0.04, ((kmh - 40) / (FLAT_OUT - 40)) * read), {
    cells: 18,
    color: kmh > 140 ? RED : kmh > 110 ? AMBER : LIME,
  });
  lines.forEach((line, i) => drawText(line, x + w / 2 + 2, y + 26 + i * 9, { align: "center", ...TEXT.body }));
  ctx.restore();
}

/** What someone in the middle says: a lit caption with its tail on him. */
export function drawY2kSaying(text, x, y) {
  const lines = wrapText(text, 28, "field");
  const w = Math.max(...lines.map((l) => textWidth(l, 1, "field"))) + 18;
  const h = lines.length * 9 + 6;
  const left = Math.max(3, Math.min(WIDTH - w - 3, x - w / 2));
  const top = Math.max(3, y - h - 6);
  const tail = Math.max(left + 12, Math.min(left + w - 14, x));
  // It springs up out of whoever said it.
  const grown = Math.max(0.05, spring(opened(`saying ${text}`), 0.28));
  ctx.save();
  ctx.translate(tail, top + h + 5);
  ctx.scale(grown, grown);
  ctx.translate(-tail, -top - h - 5);
  ctx.beginPath();
  ctx.moveTo(left + 5, top);
  ctx.lineTo(left + w, top);
  ctx.lineTo(left + w - 5, top + h);
  ctx.lineTo(tail + 4, top + h);
  ctx.lineTo(tail, top + h + 5);
  ctx.lineTo(tail - 4, top + h);
  ctx.lineTo(left, top + h);
  ctx.closePath();
  ctx.fillStyle = down(top, h, [
    [0, "rgba(240,246,255,0.96)"],
    [0.5, "rgba(206,220,246,0.94)"],
    [0.52, "rgba(182,200,236,0.94)"],
    [1, "rgba(226,236,255,0.95)"],
  ]);
  ctx.fill();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  leaning(left + 1.5, top + 1, 6, h - 2, 4.6, 3);
  ctx.fillStyle = ORANGE;
  ctx.fill();
  lines.forEach((line, i) => drawText(line, left + 11, top + 3.5 + i * 9, { color: NAVY, shadow: null, font: "field" }));
  ctx.restore();
}
