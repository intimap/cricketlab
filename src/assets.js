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

/** The poster look's typeface (engine/lettering.js). */
export const FONT_URLS = {
  "poster-face": new URL("../assets/fonts/jost.woff2", import.meta.url),
};

/** Load them all: resolves to { id: HTMLImageElement }. */
export async function loadAssets(loadImage) {
  const entries = await Promise.all(Object.entries(ASSET_URLS).map(async ([id, url]) => [id, await loadImage(url)]));
  return Object.fromEntries(entries);
}
