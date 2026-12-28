/**
 * What the scenery's surfaces are made of: each material is shade(u, v, ppm, x, y) for a face (venue-raster.js),
 * u along it and v up it in metres, ppm its pixels per metre there, (x, y) the pixel. Detail smaller than a
 * couple of pixels is drawn by the pixel instead (every other row or column), so nothing shimmers into moire.
 * Colours are the midday daylight look; venue-light.js relights them.
 */

/** Deterministic noise in [0, 1) for integers. */
export function hash(a, b, seed = 0) {
  let n = (a * 374761393 + b * 668265263 + seed * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
