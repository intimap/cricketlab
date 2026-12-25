import { treePlacement } from "../venue/venue-parts.js";
import { spotAt } from "../poster/scenery.js";
import { PAINT } from "../poster/solids.js";

/**
 * The Y2K look's trees: each crown a heap of leafy clumps round its own shape, where the poster's is two or three smooth
 * lumps. The shader (y2k-shaders.js) makes their edges ragged and mottles them. Pines and palms stay the poster's: their outlines
 * already read.
 */

const GOLDEN = 2.39996;
/** Crowns by kind: [across, up, how far round, how far up and down], as shares of the tree's height; and how many clumps. */
const CROWNS = {
  round: { heaps: [[0, 0.66, 0.27, 0.27]], clumps: 15, size: 0.125, trunk: [0.4, 0.22] },
  gum: {
    heaps: [
      [0.17, 0.72, 0.13, 0.08],
      [-0.17, 0.79, 0.14, 0.09],
      [0.03, 0.92, 0.13, 0.08],
    ],
    clumps: 5,
    size: 0.085,
  },
  bush: { heaps: [[0, 0.42, 0.4, 0.32]], clumps: 7, size: 0.26 },
};

/** Trees of the kinds above; the rest go to `usual`, one at a time. */
export function fullTrees(s, p, usual) {
  for (let i = 0; i < p.count; i++) {
    const t = treePlacement(p, i);
    const crown = CROWNS[t.kind] ?? (["palm", "pine", "norfolk"].includes(t.kind) ? null : CROWNS.round);
    if (!crown) {
      usual(s, t);
      continue;
    }
    const h = t.height;
    const at = spotAt(t);
    const spot = (x, y, z) => ({ x: at.x + x * h, y: t.base + y * h, z: at.z + z * h });
    const post = (a, ra, b, rb, paint) => s.capsules.add(spot(...a), ra, spot(...b), rb, paint);
    if (t.kind === "gum") {
      post([0, 0, 0], 0.36, [0, 0.42, 0], 0.24, PAINT.paper);
      post([0, 0.42, 0], 0.22, [0.16, 0.7, 0], 0.1, PAINT.paper);
      post([0, 0.42, 0], 0.22, [-0.13, 0.74, 0], 0.1, PAINT.paper);
    } else if (crown.trunk) post([0, 0, 0], crown.trunk[0], [0, 0.55, 0], crown.trunk[1], PAINT.dark);
    const turn = (t.seed % 97) * 0.7;
    for (const [x, y, wide, tall] of crown.heaps) {
      // A heart to fill it, then clumps spread evenly over it, no two the same size.
      post([x, y - tall * 0.25, 0], wide * 0.72 * h, [x, y + tall * 0.25, 0], wide * 0.62 * h, PAINT.leaf);
      for (let k = 0; k < crown.clumps; k++) {
        const up = 1 - (2 * (k + 0.5)) / crown.clumps;
        const out = Math.sqrt(1 - up * up) * wide * 0.82;
        const a = k * GOLDEN + turn;
        const r = crown.size * h * (0.8 + 0.4 * (((t.seed + k * 37) % 11) / 10));
        const c = [x + Math.cos(a) * out, y + up * tall * 0.85, Math.sin(a) * out];
        post(c, r, [c[0], c[1] + 0.015, c[2]], r * 0.92, PAINT.leaf);
      }
    }
  }
}
