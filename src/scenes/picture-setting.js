import { load, save } from "../engine/storage.js";

/**
 * The PICTURE setting, from the menu: AUTO keeps the picture as sharp as this machine can draw smoothly
 * (poster-press.js); SHARP always draws it in full; SMOOTH draws a plainer one, which is quicker and saves a battery.
 */
export const PICTURES = ["auto", "full", "simple"];
export const PICTURE_NAMES = { auto: "AUTO", full: "SHARP", simple: "SMOOTH" };

/**
 * What AUTO last settled on (px wide), kept by the browser. (Not "pictureWidth": an older AUTO got stuck on the smallest and
 * left that there.)
 */
export const KEPT_AS = "pictureFits";

/** (Kept under its old name; anyone who had it OFF wanted the lightest.) */
export function pictureSetting() {
  const kept = load("effects", "auto");
  return kept === "off" ? "simple" : PICTURES.includes(kept) ? kept : "auto";
}

/** Choosing AUTO again has it find its size afresh. */
export function choosePicture(picture) {
  save("effects", picture);
  save(KEPT_AS, null);
}
