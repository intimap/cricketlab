import { persist } from "./fetching.js";

/**
 * The game's lettering, all under the SIL Open Font Licence (assets/fonts/): wide squared-off letters as an
 * early-2000s console had, heavy for headings, whose capitals are `caps` of the type size tall.
 *
 * Michroma's words would run two fifths wider than there's room for, so they're set a little small and narrowed
 * (`squeeze`), and its thin strokes are thickened (`bolder`, as a share of the type size). Its own space is too narrow to
 * part words this small, so a `gap` is two. Orbitron's figures run into a score's slash, so its letters are set one by
 * one, a little `apart` (a share of the type size).
 */
const WORDS = { family: "Michroma", caps: 0.82, squeeze: 0.77, bolder: 0.055, gap: "  " };
const BIG = { family: "Orbitron", caps: 0.77, apart: 0.09 };
/** Capitals at scale 1 are this many px tall. */
const ROWS = 7;
/** How heavy: small words, headings, and the big ones. */
const WEIGHTS = [540, 540, 680, 800];
export const HEAVY = 800;

let ready = false;
/** Fetch the faces, [[family, weight, url], ...]. If one can't be had its words are in the browser's own lettering. */
export async function loadLettering(faces) {
  const fetched = await Promise.allSettled(
    faces.map(async ([family, weight, url]) =>
      document.fonts.add(await persist(() => new FontFace(family, `url("${url}")`, { weight }).load())),
    ),
  );
  for (const f of fetched) if (f.status === "rejected") console.warn("Lettering unavailable:", f.reason);
  ready = true;
  // Anything measured before they came was measured in another face.
  widths.clear();
}
export const letteringReady = () => ready;

const faceOf = (weight) => (weight >= HEAVY ? BIG : WORDS);
/** (Jost has the odd sign the others lack.) */
const fontOf = (size, weight) => `${weight} ${size}px "${faceOf(weight).family}", Jost, sans-serif`;
/** Small words are set this much bigger: a phone's screen during play (main.js). */
let smallWords = 1;
export const setSmallWords = (times) => (smallWords = times);
export const wordsBigger = () => smallWords > 1;
/** Draw something with no room for them bigger. */
export function snugly(draw) {
  const was = smallWords;
  smallWords = 1;
  draw();
  smallWords = was;
}
export function typeFor(scale) {
  const weight = WEIGHTS[Math.min(3, Math.round(scale))];
  return { size: (ROWS / faceOf(weight).caps) * scale * (scale <= 1 ? smallWords : 1), weight };
}
/** The type size whose capitals are `caps` px tall, in the big face. */
export const sizeForCaps = (caps) => caps / BIG.caps;

let ruler = null;
const widths = new Map();
/** `text` with the gaps between its words as the face needs them. */
const spaced = (text, { gap }) => (gap ? text.replaceAll(" ", gap) : text);

/** How wide `text` is set, in the frame's px. */
export function lineWidth(text, size, weight) {
  const key = `${faceOf(weight).family}|${weight}|${text}`;
  let w = widths.get(key);
  if (w === undefined) {
    ruler ??= document.createElement("canvas").getContext("2d");
    // Measured big, so small type isn't rounded.
    ruler.font = fontOf(100, weight);
    const face = faceOf(weight);
    const wide = (words) => ruler.measureText(words).width / 100;
    if (face.apart) w = [...text].reduce((sum, ch) => sum + wide(ch) + face.apart, -face.apart);
    else w = wide(spaced(text, face)) * (face.squeeze ?? 1);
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
  const { squeeze, bolder = 0, apart } = faceOf(weight);
  text = spaced(text, faceOf(weight));
  if (squeeze) {
    g.save();
    g.transform(squeeze, 0, 0, 1, x, base);
    x = base = 0;
  }
  // The line's pieces and where each starts: all of it, or a letter at a time.
  let at = x;
  const pieces = apart
    ? [...text].map((ch) => {
        const piece = [ch, at];
        at += lineWidth(ch, size, weight) + apart * size;
        return piece;
      })
    : [[text, x]];
  if (outline) {
    g.strokeStyle = outline;
    g.lineWidth = edge * 2 + size * bolder;
    g.lineJoin = "round";
    for (const [words, left] of pieces) g.strokeText(words, left, base);
  }
  if (color) {
    g.fillStyle = color;
    for (const [words, left] of pieces) g.fillText(words, left, base);
    if (bolder) {
      g.strokeStyle = color;
      g.lineWidth = size * bolder;
      for (const [words, left] of pieces) g.strokeText(words, left, base);
    }
  }
  if (squeeze) g.restore();
}
