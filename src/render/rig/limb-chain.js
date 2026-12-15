import { fillCircle } from "../../engine/screen.js";

/**
 * A limb drawn as one piece through its joints (hip, knee, ankle; shoulder, elbow, hand): a run of dots
 * whose radius tapers smoothly from joint to joint, so a knee or elbow bends round instead of showing
 * where one segment stops and the next starts. With a shade, the whole chain's shade goes down first and
 * its colour over it, nudged towards the light, so the rim runs unbroken round the bend.
 *
 * points: screen points; radii: px at each point; light: { off, offY?, trim } px the colour pass is nudged
 * across (lit from the left: off < 0) and up (offY < 0), and thinned by.
 */
export function drawLimbChain(points, radii, colour, shade = null, light = { off: -0.35, trim: 0.35 }) {
  const passes = shade
    ? [
        [shade, 0, 0],
        [colour, light.off, light.trim, light.offY ?? 0],
      ]
    : [[colour, 0, 0, 0]];
  for (const [c, off, trim, offY = 0] of passes) {
    for (let s = 0; s < points.length - 1; s++) {
      const a = points[s];
      const b = points[s + 1];
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)) + 1;
      // The first dot of each segment after the first is the joint, already drawn.
      for (let i = s === 0 ? 0 : 1; i <= n; i++) {
        const t = i / n;
        const r = radii[s] + (radii[s + 1] - radii[s]) * t;
        fillCircle(a.x + (b.x - a.x) * t + off, a.y + (b.y - a.y) * t + offY, Math.max(0.5, r - trim), c);
      }
    }
  }
}

/**
 * The same limb in bands (rig/figure-light.js limbBands): each { colour, off, offY, trim } laid along the whole
 * chain in turn, so every band runs unbroken round the bends.
 */
export function drawLimbBands(points, radii, bands) {
  for (const band of bands) drawBand(points, radii, band);
}

/**
 * Several chains shaded as one shape: each band laid over all of them before the next, so where they meet
 * there's no rim between them. pieces: [{ points, radii }], all in the same `bands`.
 */
export function drawMergedBands(pieces, bands) {
  for (const band of bands) {
    for (const { points, radii } of pieces) drawBand(points, radii, band);
  }
}

function drawBand(points, radii, { colour, off, offY, trim }) {
  for (let s = 0; s < points.length - 1; s++) {
    const a = points[s];
    const b = points[s + 1];
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)) + 1;
    for (let i = s === 0 ? 0 : 1; i <= n; i++) {
      const t = i / n;
      const r = radii[s] + (radii[s + 1] - radii[s]) * t;
      if (r - trim < 0.5 && trim > 0) continue;
      fillCircle(a.x + (b.x - a.x) * t + off, a.y + (b.y - a.y) * t + offY, Math.max(0.5, r - trim), colour);
    }
  }
}
