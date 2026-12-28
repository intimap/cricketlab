import { polar } from "./venue-map.js";
import { hash } from "./venue-materials.js";

/**
 * The parts kit: each kind of thing round a ground, drawn into a picture from its entry in the map
 * (venue-map.js). Positions are bearings and radii, or plan points; a part faces the middle unless it says.
 *   pavilion     { bearing, radius, width, depth }        two storeys, verandahs, a clock gable, a flag
 *   terrace      { bearing, radius, width, depth, rise }   open seating rising away from the field
 *   stand        { bearing, radius, width, depth, roof }   covered seating (the Old Stand, the members')
 *   bank         { from, to, r0, r1, height, top, people } a grass bank round the arc, with spectators
 *   scoreboard   { bearing, radius, base, width }          a hand-turned board on its own building
 *   tents        { from, to, radius, colours }             marquees
 *   floodlight   { bearing, radius, height }               a lattice tower with a head of lamps
 *   sightscreen  { bearing, radius, width, height }        white, or black for the white ball
 *   trees        { from, to, r0, r1, count, height, kinds } a stand of trees, seeded
 *   fence        the map's picket fence (map.fence), or advertising boards (style "boards")
 *   bowl         a stadium's tiers and roof round the arc, and its video screen (venue-stadium.js)
 *   shore, pier, yachts, bathingBoxes   a ground by the water (venue-bay.js)
 *   ridge, spire, rampart, arcade, lighthouse   landmarks that give a home ground its look (venue-landmarks.js)
 *   tunnel       { bearing, radius, width, depth, height } the players' tunnel out of a stand (the walk-outs' gate)
 */

/** Where tree `i` of a stand of trees grows, how tall and what kind (also for its shadow: venue-light.js). */
export function treePlacement(p, i) {
  const span = (p.to - p.from + 360) % 360;
  const seed = (p.seed ?? 51) * 1000 + i;
  const pt = polar(p.from + span * hash(i, 1, seed), p.r0 + (p.r1 - p.r0) * hash(i, 2, seed));
  const height = p.height[0] + (p.height[1] - p.height[0]) * hash(i, 3, seed);
  return { x: pt.x, z: pt.z, height, base: p.base ?? 0, kind: p.kinds[Math.floor(hash(i, 4, seed) * p.kinds.length)], seed };
}
