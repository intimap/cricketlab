import { load, save } from "../engine/storage.js";

/**
 * The LOOK setting, from the menu and the pause menu: PIXEL (the painted pixel art) or POSTER (flat inks from
 * solid shapes, like a 1930s railway poster: render/poster/). Remembered in this browser.
 */
const LOOKS = ["PIXEL", "POSTER"];

let look = LOOKS.includes(load("look", "PIXEL")) ? load("look", "PIXEL") : "PIXEL";

export const posterWanted = () => look === "POSTER";
/** For the menus: which grounds the poster can print so far (render/poster/poster-ground.js canBuild). */
export const lookLabel = () => (posterWanted() ? "POSTER (PARKLANDS)" : look);

/** Change over to the other look and remember it. */
export function cycleLook() {
  look = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length];
  save("look", look);
  return look;
}
