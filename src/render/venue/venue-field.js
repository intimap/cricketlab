import { RING } from "../../sim/powerplay.js";

/**
 * The ground itself in a map's frame: the outfield's mowing stripes across the pitch, the rope, the
 * fielding circle, the pitch, its worn surround and creases at true size, and beyond the fence a gravel
 * path and rougher grass. The wide view draws all of it through its camera; the close view only what's
 * beyond the fence (its own field is drawn where the game's close camera widens the stumps: ground.js).
 * Lines are held to at least about a pixel wide, from the ground each pixel covers (venue-raster.js).
 */

/** The fielding circle: the ring the fielders are held to in limited overs, two half-circles joined by straights. */
export const CIRCLE = RING;
