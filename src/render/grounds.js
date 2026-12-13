import { MCG_CAMERA } from "./stadium-camera.js";
import { PARKLANDS_MAP } from "./venue/parklands-map.js";
import { CITY_BOWL_MAP } from "./venue/city-bowl-map.js";
import { BAYSIDE_MAP } from "./venue/bayside-map.js";
import { addHomeGrounds, HOME_GROUND_IDS } from "./home-grounds.js";
import { tvWideCamera } from "./venue/venue-cameras.js";
/**
 * Grounds as data. Each view is built from layers (see ground.js):
 *   - scenery: the hand-made parts (sky, clouds, trees, stands, fence) -
 *     either one painting or a stack of art layers, by asset id (assets.js);
 *   - everything the game's geometry touches (outfield, pitch, creases,
 *     stumps, rope) is drawn in code from these numbers, so it always
 *     lines up with the camera and can vary from ground to ground.
 *
 * Colours are base shades; the builder adds pixel jitter and specks so the
 * surfaces read as grass and earth rather than flat fills.
 */
export const GROUNDS = {
  oval: {
    name: "THE OVAL",
    // The two ends the commentators name the bowler running in from.
    ends: ["PAVILION END", "SCOREBOARD END"],
    // Not offered on the menu for now (Parklands is built on it, so it stays). Drop this to bring it back.
    hidden: true,
    grass: { light: "#60a72e", dark: "#448f31" },
    // Worn, lighter grass in a band round the pitch (flecked with bare earth), with a dark line on its outer edge.
    surround: { colour: "#8aa630", fleck: "#a1a839", edge: "#5a7224", width: 0.26 },
    crease: "#efeedd",
    stumps: { wood: "#9a6a2c", shade: "#5e3d17", bail: "#c8955a" },
    close: {
      scenery: "ground-close",
      // First row of the painting (file rows) drawn in code: just below the fence.
      groundFrom: 124,
      // Mowing stripes as distances down the ground (m) where light and dark swap,
      // matched to the original painting. The band from the first edge to the next is light.
      stripes: { edges: [0, 0.89, 2.86, 5.2, 7.92, 11.6, 15.2, 18.97, 21.96, 25.67, 28.4], firstLight: true },
      // Rows nearest the fence fade towards this light haze.
      haze: { colour: "#7cbc3c", rows: 14, amount: 0.35 },
    },
    wide: {
      scenery: "ground-wide",
      perimeter: "wide/parklands-perimeter",
      grass: { light: "#5d9c3f", dark: "#4a8c3d" },
      // Stripes across the wide view: screen rows where light and dark swap.
      stripes: { edgesY: [125, 137, 149, 161, 174, 187, 201, 215, 230, 245, 260, 274, 288], firstLight: true },
      innerCircle: { cx: 318, cy: 190, rx: 133, ry: 56, colour: "#35723d" },
      rope: { colour: "#f4f1c6", shade: "#cbcda9" },
      // The strip as painted from up here (px): half its width at the far and near ends,
      // the worn rim round it, and how tall the stumps stand.
      pitch: { halfFar: 16, halfNear: 19, rim: 5, stumps: 8 },
    },
  },
};

/** A ground built from layered art (tools/art/make_scenery.py and make_scenery_wide.py), with a choice of fence. */
function parklands(name, fence) {
  const oval = GROUNDS.oval;
  return {
    ...oval,
    hidden: false,
    name,
    close: {
      ...oval.close,
      // Layers in the painting's rows: sky, clouds, trees, stands, fence; the ground starts at row 124.
      scenery: [
        { image: "close/sky", y: 0, sky: true },
        // Rows 0-23 are above the top of the screen, so the clouds and trees start below that.
        { clouds: "close/clouds", count: 5, top: 25, bottom: 62 },
        { image: "close/treeline", y: 40 },
        // Lamps: the floodlight heads on each layer ([x, y, w, h] in its own pixels), lit at night.
        { image: "close/stands", y: 58, lamps: [[412, 1, 26, 8]] },
        { image: `close/${fence}`, y: 112 },
      ],
    },
    wide: {
      ...oval.wide,
      // Sky, trees, stands and fence above the field; the fence's foot meets the top of the rope (row 107).
      scenery: [
        { image: "wide/sky", y: 0, sky: true },
        { clouds: "close/clouds", count: 4, top: 0, bottom: 26 },
        { image: "wide/treeline", y: 9 },
        { image: "wide/stands", y: 51, lamps: [[467, 2, 17, 4]] },
        { image: `wide/${fence}`, y: 93 },
      ],
      // Base turf starts here; the generated perimeter covers the area beyond the rope.
      groundFrom: 107,
      // The painted scoreboard's face below its clock (screen px), written over with the real score.
      scoreboard: { x: 526, y: 64, w: 57, h: 21, colour: "#1c2b25", top: "#ffd23a", bottom: "#f4f4ee" },
      perimeter: fence === "fence-ads" ? "wide/parklands-boards-perimeter" : "wide/parklands-perimeter",
    },
  };
}

GROUNDS.parklands = parklands("PARKLANDS OVAL", "fence-picket");

/**
 * Parklands rebuilt from a map of the ground (render/venue/): both views drawn through their cameras from
 * the same place, at true scale, turning with the bowling each over. Beside the old one until it's signed
 * off (TODO.md, Grounds). Its colours for the pitch, creases and stumps are the Oval's.
 */
GROUNDS.parklandsNew = {
  ...GROUNDS.oval,
  hidden: false,
  name: "PARKLANDS (NEW)",
  ends: PARKLANDS_MAP.ends,
  venue: PARKLANDS_MAP,
  close: { ...GROUNDS.oval.close },
  wide: { camera: tvWideCamera() },
};

/**
 * Once Parklands (new) is signed off it replaces the old Parklands: the same id (so settings, high scores
 * and the commentary carry on), the old name, and no second entry on the menu. Turn on PARKLANDS_SIGNED_OFF.
 */
export function signOffParklands(grounds) {
  grounds.parklands = { ...grounds.parklandsNew, name: grounds.parklands.name, hidden: false };
  grounds.parklandsNew = { ...grounds.parklandsNew, hidden: true };
}
const PARKLANDS_SIGNED_OFF = true;
if (PARKLANDS_SIGNED_OFF) signOffParklands(GROUNDS);
GROUNDS.parklandsBoards = parklands("PARKLANDS (BOARDS)", "fence-ads");

/** The City Bowl: a stadium drawn from its map (render/venue/city-bowl-map.js), as Parklands is. */
GROUNDS.cityBowl = {
  ...GROUNDS.parklandsNew,
  hidden: false,
  name: CITY_BOWL_MAP.name,
  ends: CITY_BOWL_MAP.ends,
  venue: CITY_BOWL_MAP,
  close: { ...GROUNDS.oval.close },
  wide: { camera: tvWideCamera() },
};

/** The G: afternoon stadium composition in wide view; the close composition stays separate. */
function theG() {
  const oval = GROUNDS.oval;
  return {
    ...oval,
    name: "THE MCG",
    ends: ["MEMBERS END", "GREAT SOUTHERN STAND END"],
    hidden: false,
    light: "afternoon",
    grass: { light: "#4c9438", dark: "#38782a" },
    close: {
      ...oval.close,
      groundFrom: 124,
      scenery: [
        { image: "theg/close/sky", y: 0, sky: true },
        { image: "theg/close/skyline", y: 15 },
        {
          image: "theg/close/stands",
          y: 49,
          lamps: [
            [66, 8, 28, 7],
            [226, 8, 28, 7],
            [386, 8, 28, 7],
            [546, 8, 28, 7],
          ],
        },
        { image: "theg/close/fence-ads", y: 112 },
      ],
      haze: { colour: "#4a7838", rows: 12, amount: 0.2 },
    },
    wide: {
      ...oval.wide,
      stadium: "theg/wide/afternoon-stadium",
      // The five floodlight towers' heads in the painting (screen px), lit at night.
      lamps: [
        [58, 10, 18, 12],
        [161, 23, 16, 10],
        [312, 4, 16, 10],
        [465, 24, 14, 10],
        [563, 10, 20, 12],
      ],
      camera: MCG_CAMERA,
      perimeter: null,
      scenery: [],
      scoreboard: null,
      grass: { light: "#5c963e", dark: "#4f8738" },
    },
  };
}

GROUNDS.theG = theG();

/** Lord's: Victorian brickwork and the white Media Centre over an English summer outfield. */
GROUNDS.lords = {
  ...GROUNDS.oval,
  name: "LORD'S",
  ends: ["PAVILION END", "NURSERY END"],
  hidden: false,
  light: "midday",
  grass: { light: "#488c2c", dark: "#357321" },
  surround: { colour: "#6d9c2a", fleck: "#8a9a34", edge: "#41601a", width: 0.26 },
  crease: "#f2f1e6",
  stumps: { wood: "#b2853c", shade: "#6e4a1a", bail: "#d4a558" },
  close: {
    ...GROUNDS.oval.close,
    groundFrom: 124,
    scenery: [
      { image: "close/lords-sky", y: 0, sky: true },
      { clouds: "close/clouds", count: 4, top: 20, bottom: 55 },
      { image: "close/lords-stands", y: 58 },
      { image: "close/lords-fence", y: 112 },
    ],
    stripes: { edges: [0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30], firstLight: true },
    haze: { colour: "#6fa84a", rows: 14, amount: 0.3 },
  },
  wide: {
    ...GROUNDS.oval.wide,
    perimeter: "wide/lords-perimeter",
    grass: { light: "#488c2c", dark: "#357321" },
    groundFrom: 107,
    scenery: [
      { image: "wide/lords-sky", y: 0, sky: true },
      { clouds: "close/clouds", count: 3, top: 0, bottom: 22 },
      { image: "wide/lords-stands", y: 51 },
      { image: "wide/lords-fence", y: 93 },
    ],
    scoreboard: { x: 565, y: 67, w: 57, h: 21, colour: "#162a1e", top: "#f8f6e2", bottom: "#ded8c4" },
    rope: { colour: "#f8f6e2", shade: "#d2d0b0" },
  },
};

/** Sydney: green-roofed Victorian pavilions backed by steep stands tight to the ads. */
GROUNDS.scg = {
  ...GROUNDS.oval,
  name: "SYDNEY (SCG)",
  ends: ["MEMBERS END", "RANDWICK END"],
  hidden: false,
  light: "midday",
  grass: { light: "#529c2e", dark: "#3a8428" },
  surround: { colour: "#7a9c2c", fleck: "#96a232", edge: "#486a20", width: 0.28 },
  crease: "#f0efdd",
  stumps: { wood: "#9e6e2a", shade: "#604018", bail: "#cc985a" },
  close: {
    ...GROUNDS.oval.close,
    groundFrom: 124,
    scenery: [
      { image: "close/scg-sky", y: 0, sky: true },
      { clouds: "close/clouds", count: 3, top: 12, bottom: 42 },
      {
        image: "close/scg-stands",
        y: 32,
        lamps: [
          [8, 1, 16, 3],
          [616, 1, 16, 3],
        ],
      },
      { image: "close/scg-fence", y: 112 },
    ],
    stripes: { edges: [0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30], firstLight: true },
    haze: { colour: "#72b040", rows: 12, amount: 0.2 },
  },
  wide: {
    ...GROUNDS.oval.wide,
    perimeter: "wide/scg-perimeter",
    grass: { light: "#529c2e", dark: "#3a8428" },
    groundFrom: 107,
    scenery: [
      { image: "wide/scg-sky", y: 0, sky: true },
      { clouds: "close/clouds", count: 2, top: 0, bottom: 18 },
      {
        image: "wide/scg-stands",
        y: 40,
        lamps: [
          [19, 1, 7, 2],
          [611, 1, 9, 3],
        ],
      },
      { image: "wide/scg-fence", y: 93 },
    ],
  },
};

/** A Himalayan terrace ground with an abrasive, turning pitch by default. */
GROUNDS.lakshmi = {
  ...GROUNDS.oval,
  ends: ["TEMPLE END", "VALLEY END"],
  hidden: false,
  light: "midday",
  name: "LAKSHMI BLUFF",
  defaultPitch: "dust", // Spinner's paradise dustbowl
  grass: { light: "#789242", dark: "#5f7532" }, // High-altitude alpine grass
  surround: { colour: "#a88e58", fleck: "#bf9e62", edge: "#5a6828", width: 0.32 }, // Dusty pitch surround
  crease: "#e2ddcc",
  stumps: { wood: "#7d5424", shade: "#4a3215", bail: "#a87842" },
  close: {
    ...GROUNDS.oval.close,
    groundFrom: 124,
    scenery: [
      { image: "close/lakshmi-sky", y: 0, sky: true },
      { clouds: "close/clouds", count: 4, top: 10, bottom: 45 },
      { image: "close/lakshmi-mountains", y: 15 },
      { image: "close/lakshmi-foothills", y: 44 },
      { image: "close/lakshmi-boundary", y: 94 },
    ],
    haze: { colour: "#a8c5e6", rows: 12, amount: 0.25 },
  },
  wide: {
    ...GROUNDS.oval.wide,
    perimeter: "wide/lakshmi-perimeter",
    grass: { light: "#728c3e", dark: "#59702e" },
    scenery: [
      { image: "wide/lakshmi-sky", y: 0, sky: true },
      { clouds: "close/clouds", count: 3, top: 0, bottom: 20 },
      { image: "wide/lakshmi-mountains", y: 4 },
      { image: "wide/lakshmi-foothills", y: 18 },
      { image: "wide/lakshmi-boundary", y: 88 },
    ],
    groundFrom: 107,
    rope: { colour: "#e0d9b4", shade: "#b8af8a" },
    innerCircle: { cx: 318, cy: 190, rx: 133, ry: 56, colour: "#4d6328" },
    scoreboard: { x: 522, y: 66, w: 56, h: 20, colour: "#24211d", top: "#ffd23a", bottom: "#f4f4ee" },
  },
};

/**
 * The grounds the menu offers, the first being the default. For now only Parklands, the ground built from
 * a map (TODO.md, Grounds); the others are kept and still work, and come back by adding them to ON_MENU.
 */
/** Bayside Oval: a club ground on the foreshore, drawn from its map (render/venue/bayside-map.js). */
GROUNDS.bayside = {
  ...GROUNDS.parklandsNew,
  hidden: false,
  name: BAYSIDE_MAP.name,
  ends: BAYSIDE_MAP.ends,
  venue: BAYSIDE_MAP,
  close: { ...GROUNDS.oval.close },
  wide: { camera: tvWideCamera() },
};

// The teams' home grounds (render/home-grounds.js).
addHomeGrounds(GROUNDS, GROUNDS.parklandsNew, GROUNDS.oval.close, tvWideCamera());

const ON_MENU = ["parklands", "cityBowl", "bayside", ...HOME_GROUND_IDS];
export const GROUND_CHOICES = Object.keys(GROUNDS).filter((id) => !GROUNDS[id].hidden && ON_MENU.includes(id));
export const DEFAULT_GROUND = "parklands";

/**
 * How each pitch type looks: base colour, its specks, how wear changes it,
 * and whether it's cracked.
 */
export const PITCH_LOOKS = {
  green: { base: "#6f974a", speck: "#5d8a3c", worn: "#9a9a5c", cracks: 0 },
  dust: { base: "#b59d64", speck: "#9c8350", worn: "#c7ae76", cracks: 0 },
  cracked: { base: "#a8955e", speck: "#8f7c4b", worn: "#b8a46c", cracks: 26 },
};
