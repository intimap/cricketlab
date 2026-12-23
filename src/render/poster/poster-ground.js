import { treePlacement } from "../venue/venue-parts.js";
import { polar } from "../venue/venue-map.js";
import { frame } from "../venue/venue-geometry.js";
import { MID_PITCH } from "../../sim/geometry.js";
import { Capsules, PAINT, colour } from "./solids.js";

/**
 * A ground's scenery in solid shapes, from its map (render/venue/venue-map.js): the pavilion, stands, banks,
 * trees, floodlights and the crowd. Built once; the poster then prints it once for each view (poster.js).
 */

/** Floats per corner of a face: where it is, the way it faces, its colour and paint. */
export const CORNER_FLOATS = 10;

const SHIRTS = ["#efe8d4", "#c8433a", "#2f6fb0", "#f2c230", "#3a8a4a", "#efe8d4", "#d88a5a"].map(colour);
const FACE = colour("#c89070");

/** Can the poster build all of a map's parts? A ground with any others keeps the pixel look for now. */
export const canBuild = (map) => !!map && map.parts.every((p) => !!PARTS[p.kind]);

class Scenery {
  faces = [];
  capsules = new Capsules(6000);
  seed = 1;

  /** Seeded, so the crowd sits in the same seats every time. */
  dice() {
    return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647;
  }

  quad(a, b, c, d, paint, rgb = [0, 0, 0]) {
    const u = b.map((v, i) => v - a[i]);
    const v = d.map((w, i) => w - a[i]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    // Facing the middle of the ground, whichever way its corners were given (the shader turns it to the camera).
    const inward = -a[0] * n[0] + (6 - a[1]) * n[1] - (a[2] - MID_PITCH) * n[2] < 0 ? -1 : 1;
    n = n.map((k) => (k / l) * inward);
    for (const p of [a, b, c, a, c, d]) this.faces.push(...p, ...n, ...rgb, paint);
  }

  /** A box, its front's middle at plan point `c`, facing `bearing`. */
  block(c, bearing, w, d, y0, y1, paint, rgb) {
    const f = frame(c, bearing);
    const [A, B, C, D] = [f.point(-w / 2, 0), f.point(w / 2, 0), f.point(w / 2, d), f.point(-w / 2, d)];
    for (const [p, q] of [
      [A, B],
      [B, C],
      [C, D],
      [D, A],
    ])
      this.quad(at(p, y0), at(q, y0), at(q, y1), at(p, y1), paint, rgb);
    this.quad(at(A, y1), at(B, y1), at(C, y1), at(D, y1), paint, rgb);
  }

  roof(c, bearing, w, d, eave, ridge, paint = PAINT.brick, rgb) {
    const f = frame(c, bearing);
    const over = 0.8;
    const x = w / 2 + over;
    const [R, S] = [f.point(-x, d / 2), f.point(x, d / 2)];
    this.quad(at(f.point(-x, -over), eave), at(f.point(x, -over), eave), at(S, ridge), at(R, ridge), paint, rgb);
    this.quad(at(f.point(x, d + over), eave), at(f.point(-x, d + over), eave), at(R, ridge), at(S, ridge), paint, rgb);
  }

  person(p, y) {
    const spot = (h) => ({ x: p.x, y: y + h, z: p.z + MID_PITCH });
    const shirt = SHIRTS[Math.floor(this.dice() * SHIRTS.length)];
    this.capsules.add(spot(0.2), 0.22, spot(0.62), 0.2, PAINT.kit, shirt);
    this.capsules.add(spot(0.98), 0.13, spot(1.02), 0.13, PAINT.kit, FACE);
  }

  /** Rows of seats rising away from the field, `full` of people (0..1). */
  terrace(c, bearing, w, d, y0, rise, rows, full) {
    const f = frame(c, bearing);
    for (let i = 0; i < rows; i++) {
      const y = y0 + (rise * (i + 1)) / rows;
      this.block(f.point(0, (d * i) / rows), bearing, w, d / rows, 0, y, PAINT.paper);
      for (let x = -w / 2 + 0.6; x < w / 2 - 0.4; x += 0.95)
        if (this.dice() < full) this.person(f.point(x + this.dice() * 0.3, (d * (i + 0.6)) / rows), y);
    }
  }

  post(p, r0, y, r1, paint) {
    this.capsules.add({ x: p.x, y: 0, z: p.z + MID_PITCH }, r0, { x: p.x, y, z: p.z + MID_PITCH }, r1, paint);
  }
}

const at = (p, y) => [p.x, y, p.z + MID_PITCH];
const spotAt = (p) => ({ x: p.x, y: 0, z: p.z + MID_PITCH });

/** Each kind of part: (scenery, part, its front's middle, the way it faces). */
const PARTS = {
  sightscreen: (s, p, c, way) => s.block(c, way, p.width, 0.4, 0, p.height, PAINT.dark),
  terrace: (s, p, c, way) => s.terrace(c, way, p.width, p.depth, 0.6, p.rise, 6, 0.55),
  stand(s, p, c, way) {
    s.terrace(c, way, p.width, p.depth * 0.85, p.wall ?? 0.8, p.rise ?? 2.6, p.rise ? 8 : 4, 0.6);
    const f = frame(c, way);
    s.block(f.point(0, p.depth), way, p.width, 0.5, 0, p.eave, PAINT.brick);
    const bays = Math.round(p.width / 6);
    for (let i = 0; i <= bays; i++) s.post(f.point(-p.width / 2 + (p.width * i) / bays, 0.4), 0.12, p.eave, 0.12, PAINT.paper);
    s.roof(c, way, p.width, p.depth, p.eave, p.eave + 2.6);
  },
  pavilion(s, p, c, way) {
    const f = frame(c, way);
    s.block(c, way, p.width, p.depth, 0, 9, PAINT.paper);
    for (const y of [3.8, 7.2])
      for (let x = -p.width / 2 + 2.4; x < p.width / 2 - 1; x += 3.3)
        s.block(f.point(x, -0.08), way, 1.6, 0.1, y - 1, y + 0.9, PAINT.dark);
    s.block(f.point(0, -2.4), way, p.width, 2.4, 5.1, 5.4, PAINT.paper);
    s.roof(c, way, p.width, p.depth, 9, 13.2);
    // The clock gable in the middle, and a turret at each end.
    const middle = f.point(0, -1.2);
    s.block(middle, way, 8, 4, 0, 11.6, PAINT.paper);
    s.roof(middle, way, 8, 4, 11.6, 14.6);
    const clock = f.point(0, -1.35);
    const face = { x: clock.x, y: 10.2, z: clock.z + MID_PITCH };
    s.capsules.add(face, 0.95, face, 0.95, PAINT.dark);
    const dial = f.point(0, -2.05);
    const inner = { x: dial.x, y: 10.2, z: dial.z + MID_PITCH };
    s.capsules.add(inner, 0.6, inner, 0.6, PAINT.lamp);
    for (const side of [-1, 1]) {
      const q = f.point(side * (p.width / 2 - 3), 3);
      s.block(q, way, 5, 5, 9, 13, PAINT.paper);
      s.roof(q, way, 5, 5, 13, 15.8);
    }
  },
  scoreboard(s, p, c, way) {
    s.block(c, way, p.width, 1.5, p.base, p.base + 7.5, PAINT.dark);
    s.block(frame(c, way).point(0, -0.1), way, p.width * 0.8, 0.1, p.base + 4.5, p.base + 6.4, PAINT.paper);
  },
  tents(s, p) {
    p.colours.forEach((hex, i) => {
      const b = p.from + ((p.to - p.from) * (i + 0.5)) / p.colours.length;
      s.block(polar(b, p.radius), b + 180, 5, 5, 0, 2.4, PAINT.paper);
      s.roof(polar(b, p.radius), b + 180, 5, 5, 2.4, 4.6, PAINT.kit, colour(hex));
    });
  },
  bank(s, p) {
    const span = (p.to - p.from + 360) % 360;
    for (let i = 0; i < span; i += 6) {
      const [a, b] = [p.from + i, p.from + Math.min(span, i + 6)];
      const rim = (bearing, r, y) => at(polar(bearing, r), y);
      s.quad(rim(a, p.r0, 0), rim(b, p.r0, 0), rim(b, p.r1, p.height), rim(a, p.r1, p.height), PAINT.leaf);
      s.quad(rim(a, p.r1, p.height), rim(b, p.r1, p.height), rim(b, p.top, p.height), rim(a, p.top, p.height), PAINT.leaf);
      for (let k = 0; k < 12; k++) {
        const up = s.dice() * 0.9;
        s.person(polar(a + s.dice() * 6, p.r0 + (p.r1 - p.r0) * up), p.height * up - 0.15);
      }
    }
  },
  floodlight(s, p, c, way) {
    const f = frame(c, way);
    s.post(c, 0.55, p.height, 0.34, PAINT.dark);
    s.block(f.point(0, -0.5), way, 8.4, 0.6, p.height - 2, p.height + 4.4, PAINT.dark);
    for (let i = 0; i < 20; i++) {
      const q = f.point(-3.3 + (i % 5) * 1.65, -0.75);
      const lamp = { x: q.x, y: p.height - 1.1 + Math.floor(i / 5) * 1.5, z: q.z + MID_PITCH };
      s.capsules.add(lamp, 0.55, lamp, 0.55, PAINT.lamp);
    }
  },
  trees(s, p) {
    for (let i = 0; i < p.count; i++) {
      const t = treePlacement(p, i);
      const h = t.height;
      const spot = (y, dx = 0) => ({ x: t.x + dx * h, y: t.base + y * h, z: t.z + MID_PITCH });
      const crown = (y0, r0, y1, r1, dx0 = 0, dx1 = dx0) =>
        s.capsules.add(spot(y0, dx0), r0 * h, spot(y1, dx1), r1 * h, PAINT.leaf);
      if (t.kind === "bush") {
        crown(0.35, 0.45, 0.5, 0.4);
        continue;
      }
      s.capsules.add(spot(0), 0.4, spot(0.5), 0.25, PAINT.dark);
      if (t.kind === "pine") crown(0.25, 0.24, 0.95, 0.03);
      else {
        crown(0.5, 0.27, 0.72, 0.24);
        crown(0.45, 0.17, 0.6, 0.16, 0.2, 0.16);
        crown(0.42, 0.16, 0.56, 0.15, -0.2, -0.17);
      }
    }
  },
};

const CARS = ["#e8e8e4", "#b8bcc0", "#a83a32", "#2f4f8a", "#3e6a46", "#d8c070"].map(colour);
const GRAVEL = colour("#c9b48a");
/** The small things round the back, seen from the wide camera and the replays. */
Object.assign(PARTS, {
  carpark(s, p) {
    const span = (p.to - p.from + 360) % 360;
    for (let r = p.r0 + 3; r < p.r1 - 1; r += 6) {
      const bays = Math.floor((((span * Math.PI) / 180) * r) / 2.6);
      for (let k = 0; k < bays; k++) {
        if (s.dice() < 0.3) continue;
        const b = p.from + ((k + 0.5) * 2.6 * 180) / (Math.PI * r);
        const rgb = CARS[Math.floor(s.dice() * CARS.length)];
        s.block(polar(b, r - 2.1), b + 180, 1.8, 4.2, 0.1, 0.95, PAINT.kit, rgb);
        s.block(polar(b, r - 0.9), b + 180, 1.6, 2, 0.95, 1.45, PAINT.dark);
      }
    }
  },
  nets(s, p) {
    const lanes = p.lanes ?? 3;
    const span = (p.to - p.from + 360) % 360;
    for (let k = 0; k <= lanes; k++) {
      const b = p.from + (span * k) / lanes;
      for (let r = p.r0; r <= p.r1; r += 4) s.post(polar(b, r), 0.07, 3.2, 0.07, PAINT.dark);
      const rail = (r) => ({ ...spotAt(polar(b, r)), y: 3.2 });
      s.capsules.add(rail(p.r0), 0.07, rail(p.r1), 0.07, PAINT.dark);
    }
  },
  shed(s, p, c, way) {
    s.block(c, way, p.width, p.depth, 0, 2.6, PAINT.brick);
    s.roof(c, way, p.width, p.depth, 2.6, 4, PAINT.dark);
  },
  path(s, p) {
    const f = frame(polar(p.bearing, p.r0), p.bearing);
    const [w, d] = [p.width / 2, p.r1 - p.r0];
    s.quad(...[f.point(-w, 0), f.point(w, 0), f.point(w, -d), f.point(-w, -d)].map((q) => at(q, 0.03)), PAINT.kit, GRAVEL);
  },
});

/** The ground from its map: { faces, corners, capsules }, the way it lies when the bowling is from end 0. */
export function buildScenery(map) {
  const s = new Scenery();
  const wide = 420;
  // The turf, one sheet: the shader draws the mowing, the pitch and its lines on it.
  s.quad([-wide, 0, -wide], [wide, 0, -wide], [wide, 0, wide], [-wide, 0, wide], PAINT.turf);
  for (const p of map.parts) {
    const c = p.radius ? polar(p.bearing ?? 0, p.radius) : null;
    PARTS[p.kind]?.(s, p, c, ((p.bearing ?? 0) + 180) % 360);
  }
  // The fence: one pale band all the way round.
  const { radius, height } = map.fence;
  for (let b = 0; b < 360; b += 3) {
    const [p, q] = [polar(b, radius), polar(b + 3, radius)];
    s.quad(at(p, height * 0.2), at(q, height * 0.2), at(q, height), at(p, height), PAINT.paper);
  }
  return { faces: new Float32Array(s.faces), corners: s.faces.length / CORNER_FLOATS, capsules: s.capsules };
}
