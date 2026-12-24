import { HEAVY, setLine, sizeForCaps } from "../../engine/lettering.js";

/**
 * The Y2K look's big lettering: leaning letters of polished metal, a sky in their top half, a dark horizon across the
 * middle and light coming back up from below, with a bright rim, a dark edge and a soft glow behind.
 */

/** Each of the display font's palettes in metal: the sky down to the horizon, then below it, and the glow. */
const METALS = {
  title: { sky: ["#ffffff", "#7db4f4"], land: ["#123a86", "#bfe0ff"], glow: "#2f86ff" },
  four: { sky: ["#ffffff", "#6adcff"], land: ["#045a9c", "#b4f4ff"], glow: "#00b4ff" },
  six: { sky: ["#ffffff", "#ff9cf0"], land: ["#7a1498", "#ffd0fa"], glow: "#e040ff" },
  out: { sky: ["#fff4f0", "#ff8a78"], land: ["#98101c", "#ffc0b0"], glow: "#ff2038" },
  notOut: { sky: ["#ffffff", "#c4f470"], land: ["#3a7a08", "#ecffc0"], glow: "#90f020" },
  gold: { sky: ["#fffbe8", "#ffc860"], land: ["#a04c04", "#ffe8a8"], glow: "#ff9010" },
  silver: { sky: ["#ffffff", "#b4c2dc"], land: ["#46547c", "#eaf0ff"], glow: "#80a0e0" },
};
/** How far they lean, as a share of their height. */
const LEAN = 0.2;

/** `words` on `g` with their left end at x, their feet at `base` and capitals `caps` px tall. */
export function drawChrome(g, words, x, base, caps, palette) {
  const { sky, land, glow } = METALS[palette] ?? METALS.silver;
  const line = { size: sizeForCaps(caps), weight: HEAVY };
  const metal = g.createLinearGradient(0, -caps, 0, 0);
  metal.addColorStop(0, sky[0]);
  metal.addColorStop(0.5, sky[1]);
  metal.addColorStop(0.54, land[0]);
  metal.addColorStop(1, land[1]);
  const edge = Math.max(0.9, caps * 0.07);
  g.save();
  g.transform(1, 0, -LEAN, 1, x + caps * LEAN * 0.5, base);
  g.shadowColor = glow;
  g.shadowBlur = caps * 0.9;
  setLine(g, words, 0, 0, { ...line, outline: "#040a20", edge: edge * 1.7 });
  g.shadowBlur = 0;
  g.shadowColor = "transparent";
  setLine(g, words, edge * 0.7, edge * 0.9, { ...line, outline: "#040a20", edge: edge * 1.5 });
  setLine(g, words, 0, 0, { ...line, color: metal, outline: "#dfeaff", edge: edge * 0.6 });
  g.restore();
}
