/**
 * The printed look's lettering (engine/print.js): Jost, a geometric face after the 1920s posters' (assets/fonts/, SIL Open
 * Font Licence). Its capitals run as wide as the pixel font's, so words take the same room in either look.
 */
const FACE = "Jost";
/** Its capitals' height, as a share of the type size. */
const CAPS = 0.7;
/** The pixel fonts' capitals are this many rows tall: the size for scale 1. */
const ROWS = 7;
/** How heavy: small words, headings, and the big ones. */
const WEIGHTS = [540, 540, 680, 800];
export const HEAVY = 800;

let ready = false;
/** Fetch the typeface; until it's here (or if it never comes) words are drawn in the pixel font. */
export async function loadLettering(url) {
  try {
    const face = new FontFace(FACE, `url("${url}")`, { weight: "100 900" });
    document.fonts.add(await face.load());
    ready = true;
  } catch (err) {
    console.warn("Poster lettering unavailable:", err);
  }
}
export const letteringReady = () => ready;

const fontOf = (size, weight) => `${weight} ${size}px ${FACE}`;
export const typeFor = (scale) => ({
  size: (ROWS / CAPS) * scale,
  weight: WEIGHTS[Math.min(3, Math.round(scale))],
});
/** The type size whose capitals are `caps` px tall. */
export const sizeForCaps = (caps) => caps / CAPS;

let ruler = null;
const widths = new Map();
/** How wide `text` is set, in the frame's px. */
export function lineWidth(text, size, weight) {
  const key = `${weight}|${text}`;
  let w = widths.get(key);
  if (w === undefined) {
    ruler ??= document.createElement("canvas").getContext("2d");
    // Measured big, so small type isn't rounded.
    ruler.font = fontOf(100, weight);
    w = ruler.measureText(text).width / 100;
    if (widths.size > 3000) widths.clear();
    widths.set(key, w);
  }
  return w * size;
}

/**
 * Set a line on `g` with its left end at x and its foot at `base`. opts: { size, weight, color, outline (colour),
 * edge (the outline's width) }.
 */
export function setLine(g, text, x, base, { size, weight, color, outline, edge = 1.1 }) {
  g.font = fontOf(size, weight);
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  if (text === "•" && color) {
    // The mark by the batter on strike: the typeface's own is too small to see.
    g.fillStyle = color;
    g.beginPath();
    g.arc(x + size * 0.18, base - size * 0.34, size * 0.19, 0, Math.PI * 2);
    return g.fill();
  }
  if (outline) {
    g.strokeStyle = outline;
    g.lineWidth = edge * 2;
    g.lineJoin = "round";
    g.strokeText(text, x, base);
  }
  if (!color) return;
  g.fillStyle = color;
  g.fillText(text, x, base);
}
