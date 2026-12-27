/**
 * A stadium's parts (the City Bowl), for the parts kit (venue-parts.js):
 *   bowl        { from, to, r0, full, seat, roof }                 a run of the bowl round the arc: a lower tier, a level of
 *                                                      glass-fronted boxes, an upper tier and a roof with lamps
 *                                                      along its edge. `members: true` makes it the members'
 *                                                      pavilion instead: its own seats, and storeys of glass
 *                                                      where the upper tier would be.
 *   scoreboard  { style: "screen", bearing, radius, base, width }   a video screen (the live scoreboard's face)
 * and the advertising boards round the outfield (map.fence.style "boards").
 *
 * The TV camera looks down over the near side of the bowl, which would hide the field: nothing here is
 * drawn on a pixel whose line of sight goes on to land inside the fence (clearOfField), so the near stands
 * and roof are cut away along the edge of the outfield and the far side is whole.
 */

/** A bowl's shape (m): each level's depth back from the front wall and its heights. */
export const BOWL = Object.freeze({
  wall: 1.3,
  lower: { depth: 12, top: 5.2 },
  boxes: { top: 8.2 },
  upper: { front: 10, parapet: 9.3, depth: 30, top: 28 },
  roof: { front: 8, back: 43, edge: 32, ridge: 35.5 },
});
