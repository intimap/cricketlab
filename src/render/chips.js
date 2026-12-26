import { bleed } from "../engine/bleed.js";
import { ctx } from "../engine/screen.js";
import { tapZone } from "../engine/taps.js";
import { drawText, textWidth } from "../engine/text.js";
import { TEXT, touchScreen } from "./text-styles.js";

/**
 * The see-through buttons over the picture, for a thumb, a mouse and (by the small letter on them) a key alike. Each is
 * where it's told: { x, y, w, h, round, label, note (small, under it), does (what a tap means: engine/taps.js),
 * letter (its key), on (picked), pressed, point (a lesson's pointing at it), meter (0..1, a thin bar along its foot) }.
 */

const GLASS = "rgba(3,8,30,0.5)";
const RIM = "rgba(223,234,255,0.75)";
const LIT = "#e06a10";

/** How far past the frame's sides a control may go: short of a phone's rounded corners and its camera. */
export const reach = () => Math.max(0, bleed - 46);

function outline({ x, y, w, h, round }) {
  ctx.beginPath();
  if (round) ctx.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2);
  else ctx.roundRect(x, y, w, h, Math.min(9, h / 2));
}

export function drawChip(chip) {
  const { x, y, w, h, label, note, letter, on, pressed, point, meter, does } = chip;
  ctx.save();
  if (point) {
    ctx.shadowColor = "#fff23c";
    ctx.shadowBlur = 8 + 8 * Math.sin(performance.now() / 160) ** 2;
  }
  outline(chip);
  ctx.fillStyle = on || pressed ? LIT : GLASS;
  ctx.fill();
  ctx.lineWidth = point ? 2.4 : 1.2;
  ctx.strokeStyle = point ? "#fff23c" : RIM;
  ctx.stroke();
  ctx.restore();
  // (The key's in the corner, and the words make room for a long one.)
  const keyed = letter && !touchScreen();
  const key = keyed && !chip.round && h < 40 ? textWidth(letter) + 7 : 0;
  const mid = x + w / 2 + Math.max(0, key + 4 + textWidth(label) / 2 - w / 2);
  const centre = y + h / 2;
  const scale = h >= 60 && textWidth(label, 2) <= w - 12 ? 2 : 1;
  const words = { align: "center", ...TEXT.value, ...TEXT.overPlay };
  drawText(label, mid, centre - 3.5 * scale - (note ? 5 : 0), { ...words, scale });
  if (note) drawText(note, mid, centre + (scale === 2 ? 9 : 3), { ...words, ...TEXT.secondary });
  // (A thumb has no use for the key.)
  if (keyed) {
    if (chip.round || h >= 40) drawText(letter, mid, y + h - 14, { ...words, ...TEXT.highlight });
    else drawText(letter, x + 7, y + 4, { ...TEXT.highlight, ...TEXT.overPlay });
  }
  if (meter !== undefined) {
    ctx.fillStyle = "rgba(3,8,30,0.8)";
    ctx.fillRect(x + 8, y + h - 5, w - 16, 2.4);
    ctx.fillStyle = meter < 0.35 ? "#ff3048" : "#ffb020";
    ctx.fillRect(x + 8, y + h - 5, (w - 16) * meter, 2.4);
  }
  // A little more than what's drawn: thumbs aren't exact.
  if (does) tapZone(x - 3, y - 3, w + 6, h + 6, does);
}

export const drawChips = (chips) => chips.forEach(drawChip);
