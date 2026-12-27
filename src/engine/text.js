import { ctx, COLORS } from "./screen.js";
import { inkFor } from "./print.js";
import { letteringReady, lineWidth, setLine, typeFor } from "./lettering.js";
import { GLYPHS, SMALL_GLYPHS, GAP } from "./font-glyphs.js";
import { FIELD_GLYPHS } from "./font-field.js";

/** The glyph for a character (capitals only; anything unknown is a question mark). */
const capital = (ch) => GLYPHS[ch.toUpperCase()] ?? GLYPHS[ch] ?? GLYPHS["?"];
/**
 * A glyph in a style: false, the text font in capitals however it's written; true ("cased"), keeping small
 * letters; "field", the field font (capitals, for words over the play).
 */
const glyphOf = (ch, style) =>
  style === "field" ? (FIELD_GLYPHS[ch.toUpperCase()] ?? capital(ch)) : (style && SMALL_GLYPHS[ch]) || capital(ch);

/** Small letters only where `cased` asks for them. */
const worded = (text, cased) => (cased === true ? text : text.toUpperCase());

/** How wide (px) `text` is drawn. Before the typeface is here (and in the tests) it's reckoned from a table of letters. */
export function textWidth(text, scale = 1, cased = false) {
  if (letteringReady()) {
    const { size, weight } = typeFor(scale);
    return lineWidth(worded(text, cased), size, weight);
  }
  let w = 0;
  for (const ch of text) w += glyphOf(ch, cased).w + GAP;
  return Math.max(0, (w - GAP) * scale);
}

/**
 * Draw text and return its width.
 * opts: scale, align ("left" | "center" | "right"), color, outline (colour), cased (keep small letters), font ("field": over the play).
 */
export function drawText(text, x, y, opts = {}) {
  const scale = opts.scale ?? 1;
  const cased = opts.font === "field" ? "field" : !!opts.cased;
  const width = textWidth(text, scale, cased);
  const left = opts.align === "center" ? x - width / 2 : opts.align === "right" ? x - width : x;
  setLine(ctx, worded(text, cased), left, Math.round(y) + 7.1 * scale, {
    ...typeFor(scale),
    color: inkFor(opts.color ?? COLORS.cream),
    outline: opts.outline && inkFor(opts.outline),
    edge: 0.7 + 0.5 * scale,
  });
  return width;
}

/**
 * Greedy word wrap to lines that fit the room `maxChars` letters of the old fixed-width font took (6 px
 * each), measured in this font: so a box sized for that many characters is still filled, not overrun.
 */
export function wrapText(text, maxChars, cased = false) {
  const room = maxChars * 6;
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = (line + " " + word).trim();
    if (textWidth(next, 1, cased) > room) {
      if (line) lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}
