import { MID_PITCH } from "../../sim/geometry.js";
import { CAPSULE_FLOATS } from "./solids.js";
import { CORNER_FLOATS } from "./scenery.js";

/**
 * A ground's scenery cut into slices, like a cake's, so a camera is only drawn those it can see: most look at a small part
 * of what's all round them, and the wide one mostly at grass.
 */

const SLICES = 24;
/** Which of `n` slices a point of the world is in. */
export const sliceOf = (x, z, n = SLICES) => Math.floor((Math.atan2(x, z - MID_PITCH) / (2 * Math.PI) + 0.5) * n) % n;

/** Is any of `box` ([low, high] corners) in the picture? `turned` is -1 with the bowling from the other end. */
export function inPicture([low, high], matrix, turned) {
  const outside = [0, 0, 0, 0, 0];
  for (let i = 0; i < 8; i++) {
    const x = (i & 1 ? high : low)[0] * turned;
    const y = (i & 2 ? high : low)[1];
    const z = MID_PITCH + ((i & 4 ? high : low)[2] - MID_PITCH) * turned;
    const cx = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
    const cy = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
    const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
    if (cx < -w) outside[0]++;
    if (cx > w) outside[1]++;
    if (cy < -w) outside[2]++;
    if (cy > w) outside[3]++;
    if (w < 0) outside[4]++;
  }
  return outside.every((n) => n < 8);
}

/**
 * `data`, things of `size` floats each, sorted into slices, in the same order within each: { data, slices: [{ first, count,
 * box }] }. `spots(at)` gives the points a thing starting at float `at` reaches, each [x, y, z, how far round it].
 */
function sorted(data, size, spots) {
  const lots = Array.from({ length: SLICES }, () => ({
    list: [],
    box: [
      [1e9, 1e9, 1e9],
      [-1e9, -1e9, -1e9],
    ],
  }));
  for (let at = 0; at < data.length; at += size) {
    const points = spots(at);
    const mean = (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length;
    const { list, box } = lots[sliceOf(mean(0), mean(2))];
    list.push(at);
    for (const p of points)
      for (let k = 0; k < 3; k++) {
        box[0][k] = Math.min(box[0][k], p[k] - p[3]);
        box[1][k] = Math.max(box[1][k], p[k] + p[3]);
      }
  }
  const out = new Float32Array(data.length);
  const slices = [];
  let first = 0;
  for (const { list, box } of lots) {
    if (!list.length) continue;
    list.forEach((at, i) => out.set(data.subarray(at, at + size), (first + i) * size));
    slices.push({ first, count: list.length, box });
    first += list.length;
  }
  return { data: out, slices };
}

/** Capsules (solids.js), however wide they're drawn. */
export const slicedCapsules = (data) =>
  sorted(data, CAPSULE_FLOATS, (at) => {
    const wide = Math.max(1, data[at + 15]);
    return [at, at + 4].map((i) => [data[i], data[i + 1], data[i + 2], data[i + 3] * wide]);
  });

/** Flat faces, three corners each. */
export const slicedFaces = (data) =>
  sorted(data, CORNER_FLOATS * 3, (at) =>
    [0, 1, 2].map((k) => at + k * CORNER_FLOATS).map((i) => [data[i], data[i + 1], data[i + 2], 0]),
  );

/** The runs [first, count] of things to draw for a camera, neighbours joined up. */
export function runsSeen(slices, matrix, turned) {
  const runs = [];
  for (const { first, count, box } of slices) {
    if (!inPicture(box, matrix, turned)) continue;
    const last = runs.at(-1);
    if (last && last[0] + last[1] === first) last[1] += count;
    else runs.push([first, count]);
  }
  return runs;
}
