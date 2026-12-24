import { load, save } from "../engine/storage.js";

/**
 * The LOOK setting, from the menu and the pause menu: PIXEL (the painted pixel art) POSTER (flat inks from
 * solid shapes, like a 1930s railway poster: render/poster/) or Y2K (the same shapes as a turn-of-the-century console
 * drew them: render/raw/). Remembered in this browser.
 */
const LOOKS = ["PIXEL", "POSTER", "Y2K"];

let look = LOOKS.includes(load("look", "PIXEL")) ? load("look", "PIXEL") : "PIXEL";

/** False once a browser has turned out not to be able to print it (scenes/poster-press.js): pixels, then. */
let able = true;
export const posterFailed = () => (able = false);

/** Is the world drawn from solid shapes (either look that isn't pixels)? */
export const posterWanted = () => look !== "PIXEL" && able;
/** Are the words and panels printed too (engine/print.js)? */
export const printWanted = () => look === "POSTER" && able;
export const rawWanted = () => look === "Y2K" && able;
/** For the menus. */
export const lookLabel = () => look;

/** Change over to the other look and remember it. */
export function cycleLook() {
  look = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length];
  save("look", look);
  return look;
}
