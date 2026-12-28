import { ctx } from "../engine/screen.js";
import { HEAVY, lineWidth, sizeForCaps } from "../engine/lettering.js";
import { drawChrome } from "./y2k/chrome-text.js";

/**
 * The game's big lettering (the title, the announcements), in polished metal (render/y2k/chrome-text.js). A `scale` is a
 * seventh of its capitals' height (px).
 */
const ROWS = 7;

/** The palette for a banner's text colour (engine/screen.js COLORS), so a banner keeps its colour in this font. */
const PALETTE_OF = {
  "#e8b931": "gold",
  "#c8302e": "out",
  "#f4ecd0": "cream",
  "#ffffff": "lbw",
  "#66d890": "notOut",
  "#9fd0ff": "four",
};
export const bannerPalette = (color) => PALETTE_OF[color] ?? "cream";

/** Whether it has every character of `text` (lower case counts as upper): longer lines and other signs are for the text font. */
export const displayHas = (text) => /^[A-Z0-9 !?:.'-]*$/i.test(text);

/** The text's size on screen (px) at `scale`, its edge and glow included. */
export const displaySize = (text, scale = 4) => ({
  w: lineWidth(text.toUpperCase(), sizeForCaps(ROWS * scale), HEAVY) + 2 * scale,
  h: (ROWS + 3) * scale,
});

/** Draw `text` with its top left at (x, y), or centred on x, or ending at x. opts: { scale, palette (a metal's name), align }. */
export function drawDisplayText(text, x, y, { scale = 4, palette = "title", align = "left" } = {}) {
  const { w } = displaySize(text, scale);
  const left = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  drawChrome(ctx, text.toUpperCase(), left + scale, y + (ROWS + 1) * scale, ROWS * scale, palette);
}
