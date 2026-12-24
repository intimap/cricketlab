import { polar } from "../venue/venue-map.js";
import { frame } from "../venue/venue-geometry.js";
import { MID_PITCH } from "../../sim/geometry.js";
import { Capsules, PAINT, colour } from "./solids.js";

/** What a ground's scenery is put together with (poster-ground.js and the kinds of part it calls on). */

/** Floats per corner of a face: where it is, the way it faces, its colour and paint. */
export const CORNER_FLOATS = 10;

const SHIRTS = ["#efe8d4", "#c8433a", "#2f6fb0", "#f2c230", "#3a8a4a", "#efe8d4", "#d88a5a"].map(colour);
const FACE = colour("#c89070");

export class Scenery {
  faces = [];
  capsules = new Capsules(14000);
  /** Where a look's own people sit: { x, y, z } in the world. */
  seats = [];
  seed = 1;
  /** A look's own crowd (render/y2k/y2k-crowd.js), and the slopes of seats, kept apart if its people move. */
  fans = [];
  slopes = this.faces;
  /** How much fuller the seats are than each part asks for. */
  packed = 1;
  /** A look's own way of drawing somebody in the crowd, if it has one. */
  own = null;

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
    const into = paint === PAINT.seats ? this.slopes : this.faces;
    for (const p of [a, b, c, a, c, d]) into.push(...p, ...n, ...rgb, paint);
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

  /** Somebody watching from plan point `p`, `y` up; `grass`: on a bank, not in a seat. */
  person(p, y, grass = false) {
    if (this.own) return this.own(this, p, y, grass);
    const spot = (h) => ({ x: p.x, y: y + h, z: p.z + MID_PITCH });
    const shirt = SHIRTS[Math.floor(this.dice() * SHIRTS.length)];
    this.capsules.add(spot(0.2), 0.22, spot(0.62), 0.2, PAINT.kit, shirt);
    this.capsules.add(spot(0.98), 0.13, spot(1.02), 0.13, PAINT.kit, FACE);
  }

  /** Rows of seats rising away from the field, `full` of people (0..1). */
  terrace(c, bearing, w, d, y0, rise, rows, full) {
    const f = frame(c, bearing);
    full = Math.min(0.95, full * this.packed);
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

/** Plan point `p` at height y, in the world with the bowling from end 0: as a corner, and as a capsule's end. */
export const at = (p, y) => [p.x, y, p.z + MID_PITCH];
export const spotAt = (p, y = 0) => ({ x: p.x, y, z: p.z + MID_PITCH });

/** How far round (degrees, clockwise) it is from one bearing to another: all the way if they're the same. */
export const spanOf = (p) => (p.to - p.from + 360) % 360 || 360;

/** Call `each(a, b, i)` for stretches of an arc about `step` degrees long: a and b are their bearings. */
export function round(p, step, each) {
  const span = spanOf(p);
  const n = Math.max(1, Math.round(span / step));
  for (let i = 0; i < n; i++) each(p.from + (span * i) / n, p.from + (span * (i + 1)) / n, i);
}

/** A corner at a bearing, a radius and a height. */
export const rim = (bearing, r, y) => at(polar(bearing, r), y);

/** A window's paint: somebody's in behind about half of them, seen at night. */
export const glass = (n) => [PAINT.window, (n * 7 + (n >> 2)) % 5 < 2 ? [1, 1, 1] : [0, 0, 0]];
