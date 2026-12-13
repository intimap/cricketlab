import { IRONBARK_MAP } from "./venue/ironbark-map.js";
import { ABBEYFIELD_MAP } from "./venue/abbeyfield-map.js";
import { GULMOHAR_MAP } from "./venue/gulmohar-map.js";
import { TUSSOCK_MAP } from "./venue/tussock-map.js";
import { FIVE_RIVERS_MAP } from "./venue/five-rivers-map.js";
import { KLOOF_MAP } from "./venue/kloof-map.js";
import { FORT_GREEN_MAP } from "./venue/fort-green-map.js";
import { TRADEWINDS_MAP } from "./venue/tradewinds-map.js";

/**
 * Each team's home ground, built from its map (render/venue/<name>-map.js) like Parklands. The menu offers
 * them all, and choosing your team takes you to its home ground (scenes/menu-teams.js; still changeable).
 *   team id -> { id (in GROUNDS), map, pitch: the pitch the ground usually has }
 */
export const HOME_GROUNDS = {
  AUS: { id: "ironbark", map: IRONBARK_MAP },
  ENG: { id: "abbeyfield", map: ABBEYFIELD_MAP },
  NZ: { id: "tussock", map: TUSSOCK_MAP },
  SA: { id: "kloof", map: KLOOF_MAP },
  IND: { id: "gulmohar", map: GULMOHAR_MAP, pitch: "dust" },
  PAK: { id: "fiveRivers", map: FIVE_RIVERS_MAP },
  SL: { id: "fortGreen", map: FORT_GREEN_MAP, pitch: "dust" },
  WI: { id: "tradewinds", map: TRADEWINDS_MAP },
};

/** The ground ids in team order, for the menu. */
export const HOME_GROUND_IDS = Object.values(HOME_GROUNDS).map((h) => h.id);

/** A team's home ground id, or null. */
export const homeGroundOf = (team) => HOME_GROUNDS[team]?.id ?? null;

/** Each home ground into GROUNDS, made from a map-built ground (`base`: the setup they share) and the TV camera. */
export function addHomeGrounds(grounds, base, close, wideCamera) {
  for (const { id, map, pitch } of Object.values(HOME_GROUNDS))
    grounds[id] = {
      ...base,
      hidden: false,
      name: map.name,
      ends: map.ends,
      venue: map,
      close: { ...close },
      wide: { camera: wideCamera },
      ...(pitch ? { defaultPitch: pitch } : {}),
    };
}
