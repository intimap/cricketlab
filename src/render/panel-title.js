import { HEAVY, lineWidth, sizeForCaps } from "../engine/lettering.js";
import { ctx } from "../engine/screen.js";
import { drawChrome } from "./y2k/chrome-text.js";

/** A panel's title, its top at y: in gold metal. */
export function drawPanelTitle(words, x, y, { align = "center" } = {}) {
  const caps = 12;
  const wide = lineWidth(words.toUpperCase(), sizeForCaps(caps), HEAVY);
  drawChrome(ctx, words.toUpperCase(), align === "center" ? x - wide / 2 : x, y + 13.5, caps, "gold");
  return wide;
}
