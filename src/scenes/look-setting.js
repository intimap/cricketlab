import { load, save } from "../engine/storage.js";

/**
 * The LOOK setting, from the menu and the pause menu: Y2K (solid shapes as an early-2000s console drew them:
 * render/y2k/) or POSTER (the same shapes in flat inks, like a 1930s railway poster: render/poster/). Remembered in
 * this browser.
 *
 * The first look, PIXEL (the painted pixel art), is parked: it's what a browser that can't draw the others gets, but
 * it isn't offered. To bring it back, add "PIXEL" to LOOKS.
 */
const LOOKS = ["Y2K", "POSTER"];

// Anyone who had PIXEL, or hasn't chosen, gets the first.
const saved = load("look", LOOKS[0]);
let look = LOOKS.includes(saved) ? saved : LOOKS[0];

/** False once a browser has turned out not to be able to print it (scenes/poster-press.js): pixels, then. */
let able = true;
export const posterFailed = () => (able = false);

/** Is the world drawn from solid shapes (either look that isn't pixels)? */
export const posterWanted = () => look !== "PIXEL" && able;
export const y2kWanted = () => look === "Y2K" && able;
/** For the menus. */
export const lookLabel = () => look;

/** Change over to the other look and remember it. */
export function cycleLook() {
  look = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length];
  save("look", look);
  return look;
}
