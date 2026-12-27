import { WIDTH } from "./frame-size.js";

/**
 * The picture past the frame's sides. Everything's placed in the 640 x 360 frame, but a screen wider than that (a
 * phone on its side) shows this much more of the ground either way (frame px), so the picture reaches its edges.
 * Only scenery and full-width strips go out there: nothing the player has to read.
 */
export let bleed = 0;

/** The widest there's a use for: a 21:9 phone's. */
const MOST = 104;

/** How much a w x h space has room for. */
export const bleedFor = (w, h) => Math.max(0, Math.min(MOST, Math.floor(((w / h) * 360 - WIDTH) / 2)));

export function setBleed(px) {
  bleed = px;
}

/** The whole picture's left edge and width, for whatever covers all of it. */
export const span = () => ({ x: -bleed, w: WIDTH + 2 * bleed });
