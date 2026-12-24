import { treePlacement } from "../venue/venue-parts.js";
import { spotAt } from "./scenery.js";
import { PAINT } from "./solids.js";

/** The poster's trees, each kind known by its outline: { x, z, base, height, kind, seed } from venue-parts.js. */

const TURN = Math.PI * 2;

/** A trunk leaning a little, and a burst of fronds arching out and down from its top. */
function palm(s, t) {
  const h = t.height;
  const lean = ((t.seed * 37) % 100) / 100 - 0.5;
  const spot = (y, dx = 0, dz = 0) => ({ x: t.x + dx, y: t.base + y, z: spotAt(t).z + dz });
  const bend = lean * h * 0.22;
  s.capsules.add(spot(0), 0.24, spot(h * 0.5, bend * 0.35), 0.17, PAINT.wood);
  s.capsules.add(spot(h * 0.5, bend * 0.35), 0.17, spot(h * 0.95, bend), 0.14, PAINT.wood);
  const fronds = 8;
  const reach = 1.6 + h * 0.1;
  for (let i = 0; i < fronds; i++) {
    const a = ((i + (t.seed % 7) / 7) / fronds) * TURN;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const side = { x: -z, y: 0, z: x };
    const out = (r, y) => spot(h * 0.95 + y, bend + x * r, z * r);
    const lift = i % 2 ? 0.75 : 0.25;
    s.capsules.add(out(0, 0), 0.1, out(reach * 0.55, lift), 0.16, PAINT.leaf, undefined, side, 3.2);
    s.capsules.add(out(reach * 0.55, lift), 0.16, out(reach, lift - 1.5), 0.04, PAINT.leaf, undefined, side, 3.2);
  }
}

export function trees(s, p) {
  for (let i = 0; i < p.count; i++) {
    const t = treePlacement(p, i);
    if (t.kind === "palm") {
      palm(s, t);
      continue;
    }
    const h = t.height;
    const at = spotAt(t);
    const spot = (y, dx = 0) => ({ x: at.x + dx * h, y: t.base + y * h, z: at.z });
    const crown = (y0, r0, y1, r1, dx0 = 0, dx1 = dx0) =>
      s.capsules.add(spot(y0, dx0), r0 * h, spot(y1, dx1), r1 * h, PAINT.leaf);
    if (t.kind === "bush") {
      crown(0.35, 0.45, 0.5, 0.4);
      continue;
    }
    if (t.kind === "gum") {
      // Pale and forked, its leaves in separate clouds high up with the sky between them.
      s.capsules.add(spot(0), 0.36, spot(0.42), 0.24, PAINT.paper);
      s.capsules.add(spot(0.42), 0.22, spot(0.7, 0.16), 0.1, PAINT.paper);
      s.capsules.add(spot(0.42), 0.22, spot(0.74, -0.13), 0.1, PAINT.paper);
      crown(0.72, 0.13, 0.76, 0.12, 0.2, 0.1);
      crown(0.78, 0.13, 0.84, 0.13, -0.2, -0.08);
      crown(0.93, 0.12, 0.95, 0.1, 0, 0.1);
      continue;
    }
    s.capsules.add(spot(0), 0.4, spot(0.5), 0.25, PAINT.dark);
    if (t.kind === "pine") crown(0.25, 0.24, 0.95, 0.03);
    else if (t.kind === "norfolk") {
      // Tier on tier of branches, up to a point.
      s.capsules.add(spot(0.4), 0.25, spot(0.98), 0.1, PAINT.dark);
      for (let k = 0; k < 6; k++) crown(0.2 + k * 0.135, 0.17 - k * 0.026, 0.27 + k * 0.135, 0.02);
    } else {
      crown(0.5, 0.27, 0.72, 0.24);
      crown(0.45, 0.17, 0.6, 0.16, 0.2, 0.16);
      crown(0.42, 0.16, 0.56, 0.15, -0.2, -0.17);
    }
  }
}
