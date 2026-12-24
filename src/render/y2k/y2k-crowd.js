import { CAPSULE_FLOATS, PAINT } from "../poster/solids.js";
import { rim, spanOf } from "../poster/scenery.js";
import { BOWL } from "../venue/venue-stadium.js";

/** How much fuller the seats are than in the poster look. */
export const PACKED = 1.6;

/** Where people are sitting (some of them), for their cameras' flashes: { x, y, z } with the bowling from end 0. */
export function seatsIn(map, capsules, people = []) {
  const seats = people.filter((_, i) => i % 5 === 0);
  const { data, count } = capsules;
  // Each person is two shapes, his head the second (poster/scenery.js person).
  for (let i = 0; i < count; i++) {
    const d = i * CAPSULE_FLOATS;
    if (data[d + 11] === PAINT.kit && data[d + 3] === Math.fround(0.13) && i % 5 === 0)
      seats.push({ x: data[d], y: data[d + 1], z: data[d + 2] });
  }
  for (const p of map.parts) {
    if (p.kind !== "bowl") continue;
    const { wall, lower } = BOWL;
    for (let i = 0; i < 90; i++) {
      const up = ((i * 37) % 90) / 90;
      const [x, y, z] = rim(p.from + spanOf(p) * ((i + 0.5) / 90), p.r0 + lower.depth * up, wall + (lower.top - wall) * up + 0.8);
      seats.push({ x, y, z });
    }
  }
  return seats;
}
