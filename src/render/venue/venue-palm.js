import { hash } from "./venue-materials.js";

/**
 * A palm as a pixel sprite (for treeSprite, venue-sprites.js, kind "palm"): a slim ringed trunk with a
 * seeded lean, and a crown of fronds arching out and drooping, each a midrib with leaflets hanging off it,
 * lit from the upper left. Returns paint(put, x, y, ppm) like the other trees.
 */

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const TONES = ["#1d3a1c", "#2a5024", "#3a6a2c", "#4f8436", "#6c9e44"].map(hex);
const TRUNK = [hex("#7a6650"), hex("#958066"), hex("#5e4e3c")];
const NUTS = hex("#5a4a22");

export function palmSprite(height, seed) {
  const lean = (hash(1, 9, seed) - 0.5) * 0.34;
  const fronds = 8 + Math.floor(hash(2, 9, seed) * 4);
  const length = height * (0.3 + hash(3, 9, seed) * 0.06);
  return (put, x, y, ppm) => {
    const H = height * ppm;
    // The trunk, curving into its lean; rings every 0.45 m, a darker right side.
    const tw = Math.max(1, Math.round(0.32 * ppm));
    const steps = Math.max(2, Math.ceil(H));
    let topX = x;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x + lean * H * t ** 1.6;
      const py = y - H * t;
      const ring = Math.floor((t * height) / 0.45) % 2 === 0;
      for (let k = 0; k < tw; k++) put(px - (tw >> 1) + k, py, k === tw - 1 && tw > 1 ? TRUNK[2] : TRUNK[ring ? 0 : 1], 0.05);
      topX = px;
    }
    const topY = y - H;
    const L = length * ppm;
    // Fronds round the crown, the far ones first so the near ones cover them.
    const order = [];
    for (let i = 0; i < fronds; i++) {
      const a = ((i + hash(i, 4, seed) * 0.6) / fronds) * Math.PI * 2;
      order.push({ a, toward: Math.sin(a), droop: 0.7 + hash(i, 5, seed) * 0.5, len: 0.8 + hash(i, 6, seed) * 0.3 });
    }
    order.sort((p, q) => p.toward - q.toward);
    for (const f of order) {
      const across = Math.cos(f.a);
      const n = Math.max(3, Math.ceil(L * f.len * 1.3));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const fx = topX + across * L * f.len * t;
        // Up a little, then over and down.
        const fy = topY - L * (0.35 * t - f.droop * 0.7 * t * t) * (0.55 + 0.45 * Math.abs(across));
        const lift = f.toward * length * f.len * t * 0.8;
        const lit = (f.toward > 0 ? 1 : 0) + (across < 0 ? 1 : 0) + (t < 0.5 ? 1 : 0);
        put(fx, fy, TONES[Math.min(4, 1 + lit)], lift + 0.3);
        // Leaflets hanging off the midrib, longest mid-frond.
        const leaf = Math.round(Math.sin(Math.PI * t) * L * 0.2);
        for (let k = 1; k <= leaf; k++) {
          const side = (i + k) % 2 ? 1 : -1;
          put(fx + side * k * 0.35, fy + k, TONES[Math.max(0, lit - (k > leaf / 2 ? 1 : 0))], lift + 0.2);
        }
      }
    }
    // A cluster of nuts under the crown.
    if (ppm > 2) for (let k = 0; k < 3; k++) put(topX - 1 + k, topY + 1 + (k % 2), NUTS, 0.6);
  };
}
