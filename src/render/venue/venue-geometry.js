/**
 * Building blocks for the parts kit (venue-parts.js), in the map's frame. Plan points are { x, z } on
 * the ground; a part's front faces the way of its `facing` bearing (degrees). Every face is given its
 * points bottom-left first as seen from outside, so its material's u runs left to right and v upwards.
 */

/** The frame of a part whose front centre is at plan point `c`, facing `bearing`: front and right unit vectors. */
export function frame(c, bearing) {
  const a = (bearing * Math.PI) / 180;
  const front = { x: Math.sin(a), z: Math.cos(a) };
  // Its right as seen from in front of it, looking back at it.
  const right = { x: -Math.cos(a), z: Math.sin(a) };
  /** Plan point `across` m to the right of the front centre and `back` m behind the front. */
  const point = (across, back) => ({ x: c.x + right.x * across - front.x * back, z: c.z + right.z * across - front.z * back });
  return { front, right, point };
}
