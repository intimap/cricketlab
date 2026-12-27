/**
 * Landmarks that give a home ground its look, for the parts kit (venue-parts.js):
 *   ridge       { from, to, radius, height, colour, peaks: [[bearing, height, width, flat?]], seed }
 *               hills on the skyline: a long seeded ridge far off, with peaks (a flat one is a tabletop)
 *   spire       { bearing, radius, height }                  a stone church tower and its spire over the trees
 *   rampart     { from, to, radius, height, bastions }       an old fort's stone wall round the arc, crenellated
 *   arcade      { bearing, radius, width, depth, height, colour, roof }   a stand behind a front of arches
 *   lighthouse  { bearing, radius, height, base }            a white tower with a red band and a lantern
 *   (and the palm, a kind of tree: venue-palm.js)
 */

/** A peak's shape across its width: a tabletop has a level top and steep sides, the rest a rounded cone. */
function peakShape(t, isFlat) {
  const a = Math.abs(t);
  if (isFlat) return a < 0.62 ? 1 : a > 1.2 ? 0 : Math.cos(((a - 0.62) / 0.58) * (Math.PI / 2)) ** 0.6;
  return a >= 1 ? 0 : (1 - a) ** 1.4;
}

/** The ridge's height (m) at a bearing: rolling hills plus its peaks. */
export function ridgeHeight(p, bearing) {
  const s = p.seed ?? 5;
  const k = (bearing * Math.PI) / 180;
  const roll = 0.62 + 0.2 * Math.sin(k * 7 + s) + 0.12 * Math.sin(k * 17 + s * 3) + 0.06 * Math.sin(k * 41 + s * 5);
  let h = p.height * roll;
  for (const [at, height, width, isFlat] of p.peaks ?? []) {
    const d = ((bearing - at + 540) % 360) - 180;
    h = Math.max(h, height * peakShape(d / width, isFlat) + (isFlat ? 0 : h * 0.3 * peakShape(d / width, false)));
  }
  return h;
}
