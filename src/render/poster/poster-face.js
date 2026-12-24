import { colour, mix } from "./solids.js";

/**
 * A face near enough to be looked at (the Y2K look's teams page): eyes, brows, a mouth and ears. Everywhere else a
 * player's too small for more than the two dark dots poster-figure.js gives him.
 *
 * at(up, forward, side) is a point by the head's middle (m), put(a, ra, b, rb, colour) a capsule between two.
 */
const WHITE = colour("#f4f0e8");
const DARK = colour("#1c120c");
const LIPS = colour("#7c2c28");

export function addFace(at, put, { skin, hair }) {
  const shade = blend(skin, DARK, 0.25);
  for (const s of [-1, 1]) {
    put(at(0.006, 0.079, 0.026 * s), 0.0125, at(0.006, 0.077, 0.038 * s), 0.0115, WHITE);
    put(at(0.006, 0.0895, 0.031 * s), 0.0068, at(0.006, 0.0895, 0.031 * s), 0.0068, DARK);
    put(at(0.03, 0.084, 0.016 * s), 0.0062, at(0.034, 0.076, 0.048 * s), 0.005, hair);
    put(at(0.012, -0.004, 0.09 * s), 0.016, at(-0.018, 0.002, 0.084 * s), 0.011, shade);
  }
  put(at(-0.056, 0.082, -0.021), 0.0048, at(-0.056, 0.082, 0.021), 0.0048, blend(skin, LIPS, 0.75));
}

/** One colour part of the way to another: solids.js colours are three numbers in a list. */
function blend(a, b, k) {
  const m = mix({ x: a[0], y: a[1], z: a[2] }, { x: b[0], y: b[1], z: b[2] }, k);
  return [m.x, m.y, m.z];
}
