import { drawText } from "../engine/text.js";
import { HEAVY, letteringReady, lineWidth, sizeForCaps } from "../engine/lettering.js";
import { ctx } from "../engine/screen.js";
import { skinned } from "../engine/print.js";
import { TEXT } from "./text-styles.js";
import { drawChrome } from "./y2k/chrome-text.js";

/** A panel's title, its top at y: in gold, or in the Y2K look in metal. */
export function drawPanelTitle(words, x, y, { align = "center" } = {}) {
  if (!skinned() || !letteringReady()) return drawText(words, x, y, { align, ...TEXT.panelTitle });
  const caps = 12;
  const wide = lineWidth(words.toUpperCase(), sizeForCaps(caps), HEAVY);
  drawChrome(ctx, words.toUpperCase(), align === "center" ? x - wide / 2 : x, y + 13.5, caps, "gold");
  return wide;
}
