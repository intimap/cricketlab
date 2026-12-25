/**
 * Every image the game loads, by id. Grounds refer to their art by these ids
 * (see render/grounds.js). Keep to this exact `"id": new URL(...)` form:
 * tools/build-single.py rewrites it into inline imports for one-file builds.
 */
export const ASSET_URLS = {
  "menu-backdrop": new URL("../assets/menu-backdrop.png", import.meta.url),
  "close/clouds": new URL("../assets/close/clouds.png", import.meta.url),
  "venues/bayside/close-1-ground": new URL("../assets/venues/bayside/close-1-ground.png", import.meta.url),
  "venues/bayside/close-1-buildings": new URL("../assets/venues/bayside/close-1-buildings.png", import.meta.url),
  "venues/bayside/close-0-buildings": new URL("../assets/venues/bayside/close-0-buildings.png", import.meta.url),
  "venues/bayside/close-0-crowd": new URL("../assets/venues/bayside/close-0-crowd.png", import.meta.url),
  "venues/bayside/close-0-ground": new URL("../assets/venues/bayside/close-0-ground.png", import.meta.url),
  "venues/bayside/close-0-trees": new URL("../assets/venues/bayside/close-0-trees.png", import.meta.url),
  "venues/bayside/wide-0-buildings": new URL("../assets/venues/bayside/wide-0-buildings.png", import.meta.url),
  "venues/bayside/wide-0-crowd": new URL("../assets/venues/bayside/wide-0-crowd.png", import.meta.url),
  "venues/bayside/wide-0-ground": new URL("../assets/venues/bayside/wide-0-ground.png", import.meta.url),
  "venues/bayside/wide-0-trees": new URL("../assets/venues/bayside/wide-0-trees.png", import.meta.url),
  "venues/bayside/wide-1-buildings": new URL("../assets/venues/bayside/wide-1-buildings.png", import.meta.url),
  "venues/bayside/wide-1-crowd": new URL("../assets/venues/bayside/wide-1-crowd.png", import.meta.url),
  "venues/bayside/wide-1-ground": new URL("../assets/venues/bayside/wide-1-ground.png", import.meta.url),
  "venues/bayside/wide-1-trees": new URL("../assets/venues/bayside/wide-1-trees.png", import.meta.url),
  "venues/bayside/near-0-buildings": new URL("../assets/venues/bayside/near-0-buildings.png", import.meta.url),
  "venues/bayside/near-0-crowd": new URL("../assets/venues/bayside/near-0-crowd.png", import.meta.url),
  "venues/bayside/near-0-ground": new URL("../assets/venues/bayside/near-0-ground.png", import.meta.url),
  "venues/bayside/near-1-buildings": new URL("../assets/venues/bayside/near-1-buildings.png", import.meta.url),
  "venues/bayside/near-1-ground": new URL("../assets/venues/bayside/near-1-ground.png", import.meta.url),
  "venues/bayside/near-1-trees": new URL("../assets/venues/bayside/near-1-trees.png", import.meta.url),
};

/** The Y2K look's models (built by tools/blender/). (Dashes keep the quotes, which build-single.py looks for.) */
export const MODEL_URLS = {
  "y2k-people": new URL("../assets/models/y2k-people.glb", import.meta.url),
  "y2k-heads": new URL("../assets/models/y2k-heads.glb", import.meta.url),
  "y2k-ground": new URL("../assets/models/y2k-ground.glb", import.meta.url),
};

/** The printed looks' typefaces, by set: family, weight and file (engine/lettering.js). */
const FONT_URLS = {
  "jost-face": new URL("../assets/fonts/jost.woff2", import.meta.url),
  "michroma-face": new URL("../assets/fonts/michroma.woff2", import.meta.url),
  "orbitron-900": new URL("../assets/fonts/orbitron-900.woff2", import.meta.url),
};
export const FONT_SETS = {
  jost: [["Jost", "100 900", FONT_URLS["jost-face"]]],
  console: [
    ["Michroma", "100 900", FONT_URLS["michroma-face"]],
    ["Orbitron", "900", FONT_URLS["orbitron-900"]],
  ],
};

/** Load them all: resolves to { id: HTMLImageElement }. */
export async function loadAssets(loadImage) {
  const entries = await Promise.all(Object.entries(ASSET_URLS).map(async ([id, url]) => [id, await loadImage(url)]));
  return Object.fromEntries(entries);
}
