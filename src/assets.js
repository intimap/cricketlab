/**
 * Every file the game loads. Keep to this exact `"id": new URL(...)` form: tools/build-single.py rewrites it to build
 * them into one file. (The dashes keep the quotes, which it looks for.)
 */

/** The models (built by tools/blender/). */
export const MODEL_URLS = {
  "y2k-people": new URL("../assets/models/y2k-people.glb", import.meta.url),
  "y2k-heads": new URL("../assets/models/y2k-heads.glb", import.meta.url),
  "y2k-ground": new URL("../assets/models/y2k-ground.glb", import.meta.url),
};

/** The typefaces: family, weight and file (engine/lettering.js). Jost has the odd sign the others lack. */
const FONT_URLS = {
  "jost-face": new URL("../assets/fonts/jost.woff2", import.meta.url),
  "michroma-face": new URL("../assets/fonts/michroma.woff2", import.meta.url),
  "orbitron-900": new URL("../assets/fonts/orbitron-900.woff2", import.meta.url),
};
export const FONTS = [
  ["Jost", "100 900", FONT_URLS["jost-face"]],
  ["Michroma", "100 900", FONT_URLS["michroma-face"]],
  ["Orbitron", "900", FONT_URLS["orbitron-900"]],
];
