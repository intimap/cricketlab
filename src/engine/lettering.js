/**
 * The printed looks' lettering (engine/print.js), all under the SIL Open Font Licence (assets/fonts/). Each set has a
 * face for words and one for the big headings, whose capitals are `caps` of the type size tall. The words' face runs
 * about as wide as the pixel font, so they take the same room in any look.
 */
const JOST = { family: "Jost", caps: 0.7 };
const SETS = {
  /** A geometric face after the 1920s posters'. */
  jost: { words: JOST, big: JOST },
  /**
   * An early-2000s console's: wide squared-off letters, heavy for headings. Michroma's words would run two fifths wider
   * than the rest, so they're set a little small and narrowed (`squeeze`), and its thin strokes are thickened (`bolder`,
   * as a share of the type size). Its own space is too narrow to part words this small, so a `gap` is two. Orbitron's
   * figures run into a score's slash, so its letters are set one by one, a little `apart` (a share of the type size).
   */
  console: {
    words: { family: "Michroma", caps: 0.82, squeeze: 0.77, bolder: 0.055, gap: "  " },
    big: { family: "Orbitron", caps: 0.77, apart: 0.09 },
  },
};
/** The pixel fonts' capitals are this many rows tall: the size for scale 1. */
const ROWS = 7;
/** How heavy: small words, headings, and the big ones. */
const WEIGHTS = [540, 540, 680, 800];
export const HEAVY = 800;

const ready = new Set();
/**
 * Fetch the faces: `files` is { set: [[family, weight, url], ...] }. Until a set's here (or if it never comes) its look
 * is lettered in Jost, or without that in the pixel font.
 */
export async function loadLettering(files) {
  const fetchSet = async ([name, faces]) => {
    try {
      const loaded = await Promise.all(
        faces.map(([family, weight, url]) => new FontFace(family, `url("${url}")`, { weight }).load()),
      );
      loaded.forEach((face) => document.fonts.add(face));
      ready.add(name);
    } catch (err) {
      console.warn("Lettering unavailable:", name, err);
    }
  };
  await Promise.all(Object.entries(files).map(fetchSet));
}
export const letteringReady = () => ready.has("jost");

let set = SETS.jost;
/** Which set of faces words are drawn in from now on. */
export const setLettering = (name) => (set = ready.has(name) ? SETS[name] : SETS.jost);

const faceOf = (weight) => (weight >= HEAVY ? set.big : set.words);
/** (Jost has the odd sign the others lack.) */
const fontOf = (size, weight) => `${weight} ${size}px "${faceOf(weight).family}", Jost`;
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
export const sizeForCaps = (caps) => caps / set.big.caps;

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
