import { ctx, COLORS, printed, shown } from "./screen.js";
import { inkFor } from "./print.js";
import { letteringReady, lineWidth, setLine, typeFor } from "./lettering.js";
import { GLYPHS, SMALL_GLYPHS, GAP, HEIGHT, CASED_HEIGHT } from "./font-glyphs.js";
import { FIELD_GLYPHS } from "./font-field.js";

/** The glyph for a character (capitals only; anything unknown is a question mark). */
const capital = (ch) => GLYPHS[ch.toUpperCase()] ?? GLYPHS[ch] ?? GLYPHS["?"];
/**
 * A glyph in a style: false, the text font in capitals however it's written; true ("cased"), keeping small
 * letters; "field", the field font (capitals, for words over the play).
 */
const glyphOf = (ch, style) =>
  style === "field" ? (FIELD_GLYPHS[ch.toUpperCase()] ?? capital(ch)) : (style && SMALL_GLYPHS[ch]) || capital(ch);

// Rendered strings are cached as small canvases, keyed by colour, scale and text.
const cache = new Map();

/** A hex colour mixed towards another by t (0..1). */
function mix(hex, toward, t) {
  const a = parseInt(hex.slice(1, 7), 16);
  const b = parseInt(toward.slice(1, 7), 16);
  const ch = (v, sh) => (v >> sh) & 255;
  const m = (sh) => Math.round(ch(a, sh) + (ch(b, sh) - ch(a, sh)) * t);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}

function renderText(text, color, scale, cased = false, bevel = false) {
  const key = `${color}|${scale}|${cased || 0}|${bevel ? 1 : 0}|${text}`;
  let canvas = cache.get(key);
  if (canvas) return canvas;
  canvas = document.createElement("canvas");
  canvas.width = Math.max(1, textWidth(text, scale, cased));
  canvas.height = (cased === true ? CASED_HEIGHT : HEIGHT) * scale;
  const c = canvas.getContext("2d");
  c.fillStyle = color;
  let x = 0;
  for (const ch of text) {
    const g = glyphOf(ch, cased);
    for (let row = 0; row < g.rows.length; row++) {
      for (let col = 0; col < g.w; col++) {
        if (g.rows[row] & (1 << (g.w - 1 - col))) c.fillRect(x + col * scale, row * scale, scale, scale);
      }
    }
    if (bevel) {
      bevelGlyph(c, g, x, scale, color);
      c.fillStyle = color;
    }
    x += (g.w + GAP) * scale;
  }
  if (cache.size > 600) cache.clear();
  cache.set(key, canvas);
  return canvas;
}

/**
 * Light the edges of a glyph's strokes that face up and left, shade those facing down and right, so big
 * words read as raised. Worked out per font pixel, so joins inside a letter stay seamless.
 */
function bevelGlyph(c, g, x, scale, color) {
  const lit = (row, col) => row >= 0 && row < g.rows.length && col >= 0 && col < g.w && !!(g.rows[row] & (1 << (g.w - 1 - col)));
  const t = Math.max(1, Math.round(scale / 3));
  const light = mix(color, "#ffffff", 0.6);
  const dark = mix(color, "#000000", 0.5);
  const lower = mix(color, "#000000", 0.14);
  const half = Math.ceil(g.rows.length / 2);
  for (let row = 0; row < g.rows.length; row++) {
    for (let col = 0; col < g.w; col++) {
      if (!lit(row, col)) continue;
      const px = x + col * scale;
      const py = row * scale;
      // The lower half a shade darker, as if lit from above.
      if (row >= half) {
        c.fillStyle = lower;
        c.fillRect(px, py, scale, scale);
      }
      c.fillStyle = light;
      if (!lit(row - 1, col)) c.fillRect(px, py, scale, t);
      if (!lit(row, col - 1)) c.fillRect(px, py, t, scale);
      c.fillStyle = dark;
      if (!lit(row + 1, col)) c.fillRect(px, py + scale - t, scale, t);
      if (!lit(row, col + 1)) c.fillRect(px + scale - t, py, t, scale);
    }
  }
}

/** In the printed look words are set in its typeface (engine/lettering.js); small letters only where the pixel font has them. */
const lettered = () => printed() && letteringReady();
const worded = (text, cased) => (cased === true ? text : text.toUpperCase());

/** How wide (px) `text` is drawn: each letter its own width, a pixel between them. */
export function textWidth(text, scale = 1, cased = false) {
  if (lettered()) {
    const { size, weight } = typeFor(scale);
    return lineWidth(worded(text, cased), size, weight);
  }
  let w = 0;
  for (const ch of text) w += glyphOf(ch, cased).w + GAP;
  return Math.max(0, (w - GAP) * scale);
}

const OUTLINE_OFFSETS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
];

/**
 * Draw text in the pixel font and return its width.
 * opts: scale, align ("left" | "center" | "right"), color, outline (colour), cased (keep small letters), font ("field": the field font),
 * shadow (colour, or null for none; ignored when outlined), bevel (raised edges and a drop under the outline, for big words).
 */
export function drawText(text, x, y, opts = {}) {
  const scale = opts.scale ?? 1;
  const cased = opts.font === "field" ? "field" : !!opts.cased;
  const width = textWidth(text, scale, cased);
  let left = x;
  if (opts.align === "center") left = x - width / 2;
  else if (opts.align === "right") left = x - width;
  if (lettered()) {
    setLine(ctx, worded(text, cased), left, Math.round(y) + 7.1 * scale, {
      ...typeFor(scale),
      color: inkFor(opts.color ?? COLORS.cream),
      outline: opts.outline && inkFor(opts.outline),
      edge: 0.7 + 0.5 * scale,
    });
    return width;
  }
  left = Math.round(left);
  const ink = shown(opts.color ?? COLORS.cream);
  y = Math.round(y);
  if (opts.outline) {
    const outline = renderText(text, shown(opts.outline), scale, cased);
    const d = Math.max(1, scale / 2);
    // A bevelled word sits on a one-step drop of its outline, as if raised off the screen.
    if (opts.bevel) for (const [dx, dy] of OUTLINE_OFFSETS) ctx.drawImage(outline, left + dx * d + d, y + dy * d + d * 2);
    for (const [dx, dy] of OUTLINE_OFFSETS) ctx.drawImage(outline, left + dx * d, y + dy * d);
  }
  if (opts.shadow !== null && !opts.outline) {
    ctx.drawImage(renderText(text, opts.shadow ?? "rgba(0,0,0,0.6)", scale, cased), left + 1, y + 1);
  }
  ctx.drawImage(renderText(text, ink, scale, cased, !!opts.bevel && scale >= 2), left, y);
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
