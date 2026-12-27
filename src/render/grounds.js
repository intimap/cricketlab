import { PARKLANDS_MAP } from "./venue/parklands-map.js";
import { CITY_BOWL_MAP } from "./venue/city-bowl-map.js";
import { BAYSIDE_MAP } from "./venue/bayside-map.js";
import { NETS_MAP } from "./venue/nets-map.js";
import { HOME_GROUNDS } from "./home-grounds.js";
import { tvWideCamera } from "./venue/venue-cameras.js";

/** The middle, the same at every ground: the grass round the pitch, the creases and the stumps. */
const SQUARE = {
  // Worn, lighter grass in a band round the pitch (flecked with bare earth), with a dark line on its outer edge.
  surround: { colour: "#8aa630", fleck: "#a1a839", edge: "#5a7224", width: 0.26 },
  crease: "#efeedd",
  stumps: { wood: "#9a6a2c", shade: "#5e3d17", bail: "#c8955a" },
};

/** A ground from its map (render/venue/): every view is drawn from the map, and turns with the bowling each over. */
const fromMap = (map, extra = {}) => ({
  ...SQUARE,
  name: map.name,
  // The two ends the commentators name the bowler running in from.
  ends: map.ends,
  venue: map,
  wide: { camera: tvWideCamera() },
  ...extra,
});

/** Grounds as data, by id: Parklands, the City Bowl, Bayside and each team's home ground (home-grounds.js). */
export const GROUNDS = {
  parklands: fromMap(PARKLANDS_MAP, { name: "PARKLANDS OVAL" }),
  cityBowl: fromMap(CITY_BOWL_MAP),
  bayside: fromMap(BAYSIDE_MAP),
};
for (const { id, map, pitch } of Object.values(HOME_GROUNDS)) GROUNDS[id] = fromMap(map, pitch ? { defaultPitch: pitch } : {});

/** The grounds the menu offers, in order. */
export const GROUND_CHOICES = Object.keys(GROUNDS);
export const DEFAULT_GROUND = "parklands";

/** Where practice is: not one of the grounds to choose, as there's no match to play on it. */
export const NETS_GROUND = fromMap(NETS_MAP);

/** The ground for a menu's or a match's choices: the nets for practice (and the lessons that say so), else the one chosen. */
export const groundFor = (cfg) =>
  cfg.format === "nets" || cfg.inNets ? NETS_GROUND : (GROUNDS[cfg.ground] ?? GROUNDS[DEFAULT_GROUND]);

/**
 * How each pitch type looks: base colour, its specks, how wear changes it,
 * and whether it's cracked.
 */
export const PITCH_LOOKS = {
  green: { base: "#6f974a", speck: "#5d8a3c", worn: "#9a9a5c", cracks: 0 },
  road: { base: "#cbbb88", speck: "#bcab78", worn: "#d2c494", cracks: 0 },
  dust: { base: "#b98250", speck: "#a06c40", worn: "#c7905e", cracks: 0 },
  cracked: { base: "#a19a86", speck: "#8a8472", worn: "#b0a994", cracks: 26 },
};
