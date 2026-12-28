import { drawText, textWidth } from "../engine/text.js";
import { TEXT } from "./text-styles.js";
import { drawY2kBalls } from "./y2k/y2k-hud.js";

const DIAMETER = 15;
const STEP = 17;
const MAX_VISIBLE = 8;

/** Keep extras as separate deliveries; empty spheres represent balls still to come. */
export function overBallLayout(symbols) {
  const played = symbols.map((symbol) => String(symbol).toUpperCase());
  const legal = played.filter((symbol) => symbol !== "WD" && symbol !== "NB").length;
  const entries = played.slice(-MAX_VISIBLE).map((symbol) => (symbol === "0" ? "." : symbol));
  const remaining = Math.min(Math.max(0, 6 - legal), MAX_VISIBLE - entries.length);
  for (let i = 0; i < remaining; i++) entries.push("");
  const hidden = Math.max(0, played.length - MAX_VISIBLE);
  const prefix = hidden ? `+${hidden}` : "";
  const width = (prefix ? textWidth(prefix) + 5 : 0) + Math.max(0, entries.length * STEP - (STEP - DIAMETER));
  return { entries, prefix, width };
}

/** Shaded pixel spheres keep two-letter extras legible without emoji or image assets. */
export function drawOverBalls(layout, right, y) {
  let x = right - layout.width;
  if (layout.prefix) x += drawText(layout.prefix, x, y, { ...TEXT.secondary }) + 5;
  return drawY2kBalls(layout.entries, x, y, STEP);
}
