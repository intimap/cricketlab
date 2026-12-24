import { BOWL } from "../venue/venue-stadium.js";
import { frame } from "../venue/venue-geometry.js";
import { at, glass, rim, round, spanOf } from "./scenery.js";
import { PAINT, colour } from "./solids.js";

/**
 * A stadium in solid shapes, to the pixel look's own sizes (render/venue/venue-stadium.js BOWL): the bowl and its
 * roof, a stand behind arches, the players' tunnel and the video screen. The crowd in them is drawn by the shader
 * on the slope of the seats (shaders.js, the `seats` paint), so a full house costs no more than an empty one.
 */

const SEAT = "#2c4a7a";
const SIGNS = ["#c83c34", "#ecece6", "#e8be3c", "#3c82c4"].map(colour);
const NAVY = colour("#1c2842");

/** The flat end of a run of bowl, where you see it side on: under each tier, down to the ground. */
function bowlEnd(s, p, b) {
  const { lower, upper, wall } = BOWL;
  const up = (d, y) => rim(b, p.r0 + d, y);
  s.quad(up(0, 0), up(lower.depth, 0), up(lower.depth, lower.top), up(0, wall), PAINT.paper);
  if (p.members) return;
  const back = upper.front + upper.depth;
  s.quad(up(lower.depth, 0), up(back, 0), up(back, upper.top), up(upper.front, upper.parapet), PAINT.paper);
}

function bowl(s, p) {
  const B = BOWL;
  const seat = colour(p.seat ?? SEAT);
  const R = (d) => p.r0 + d;
  const back = B.upper.front + B.upper.depth;
  round(p, 3, (a, b, i) => {
    /** A face between two rings: `d` m back from the front wall and `y` up, each. */
    const face = (d0, y0, d1, y1, paint, rgb) =>
      s.quad(rim(a, R(d0), y0), rim(b, R(d0), y0), rim(b, R(d1), y1), rim(a, R(d1), y1), paint, rgb);
    face(0, 0, 0, B.wall, p.members ? PAINT.paper : PAINT.dark);
    face(0, B.wall, B.lower.depth, B.lower.top, PAINT.seats, p.members ? colour("#d8c8a0") : seat);
    if (p.members) {
      // Cream storeys, a run of windows along each.
      face(B.lower.depth, B.lower.top, B.lower.depth, B.roof.edge, PAINT.paper);
      for (let y = B.lower.top + 1.4; y + 2.6 < B.roof.edge; y += 4.4) {
        const [c, d] = [a + (b - a) * 0.12, a + (b - a) * 0.88];
        const r = R(B.lower.depth - 0.15);
        s.quad(rim(c, r, y), rim(d, r, y), rim(d, r, y + 2.4), rim(c, r, y + 2.4), ...glass(i * 3 + Math.round(y)));
        // A balcony standing out in front, its rail in the roofs' colour.
        const rail = R(B.lower.depth - 1.4);
        s.quad(rim(a, rail, y - 1), rim(b, rail, y - 1), rim(b, rail, y + 0.1), rim(a, rail, y + 0.1), PAINT.brick);
        s.quad(rim(a, rail, y - 1), rim(b, rail, y - 1), rim(b, r, y - 1), rim(a, r, y - 1), PAINT.paper);
      }
    } else {
      // The boxes' glass, in the shade of the tier above.
      face(B.lower.depth, B.lower.top, B.lower.depth, B.boxes.top, ...glass(i));
      face(B.lower.depth - 0.1, B.lower.top, B.lower.depth - 0.1, B.lower.top + 0.7, PAINT.paper);
      face(B.upper.front, B.boxes.top, B.lower.depth, B.boxes.top, PAINT.dark);
      const sign = i % 3 === 1 ? SIGNS[Math.floor(s.dice() * SIGNS.length)] : NAVY;
      face(B.upper.front, B.boxes.top, B.upper.front, B.upper.parapet, PAINT.kit, sign);
      face(B.upper.front, B.upper.parapet, back, B.upper.top, PAINT.seats, seat);
      face(back, 0, back, p.roof === false ? B.upper.top + 1 : B.roof.ridge - 1, PAINT.paper);
    }
    if (p.roof === false) return;
    face(B.roof.front, B.roof.edge, B.roof.back, B.roof.ridge, PAINT.paper);
    // A rib over it at every bay.
    const [e, slim] = [a + (b - a) * 0.5, 0.12];
    const [r0, r1] = [R(B.roof.front), R(B.roof.back)];
    s.quad(rim(e - slim, r0, B.roof.edge + 0.25), rim(e + slim, r0, B.roof.edge + 0.25), rim(e + slim, r1, B.roof.ridge + 0.25), rim(e - slim, r1, B.roof.ridge + 0.25), PAINT.brick); // prettier-ignore
    face(B.roof.front, B.roof.edge - 2.2, B.roof.front, B.roof.edge, PAINT.paper);
    const [c, d] = [a + (b - a) * 0.15, a + (b - a) * 0.85];
    const r = R(B.roof.front - 0.15);
    if (i % 4 < 3)
      s.quad(rim(c, r, B.roof.edge - 1.9), rim(d, r, B.roof.edge - 1.9), rim(d, r, B.roof.edge - 0.4), rim(c, r, B.roof.edge - 0.4), PAINT.lamp); // prettier-ignore
  });
  if (spanOf(p) < 360) for (const b of [p.from, p.to]) bowlEnd(s, p, b);
}

/** A stand behind an arcade: a wall of arches, seats rising over it and a flat roof (or none). */
function arcade(s, p, c, way) {
  const f = frame(c, way);
  const { width: w, depth: d } = p;
  const h = p.height ?? 5;
  const wall = colour(p.colour ?? "#e0d2b0");
  s.block(c, way, w, 1, 0, h, PAINT.kit, wall);
  const bays = Math.floor(w / 4);
  for (let i = 0; i < bays; i++) {
    // Each opening: straight sides, then a half circle in a few steps.
    const x = -w / 2 + ((i + 0.5) * w) / bays;
    const p0 = (dx, y) => at(f.point(x + dx, -0.12), y);
    s.quad(p0(-1.1, 0), p0(1.1, 0), p0(1.1, 2.1), p0(-1.1, 2.1), PAINT.dark);
    const steps = 4;
    for (let k = 0; k < steps; k++) {
      const [a0, a1] = [k, k + 1].map((n) => (n / steps) * (Math.PI / 2));
      const [x0, y0, x1, y1] = [Math.cos(a0) * 1.1, 2.1 + Math.sin(a0) * 1.1, Math.cos(a1) * 1.1, 2.1 + Math.sin(a1) * 1.1];
      s.quad(p0(-x0, y0), p0(x0, y0), p0(x1, y1), p0(-x1, y1), PAINT.dark);
    }
  }
  s.block(f.point(0, -0.1), way, w + 0.4, 0.3, h - 0.5, h, PAINT.paper);
  // The seats, from the top of the arches to the back wall.
  const up = h + d * 0.5;
  const top = up + 4;
  const corner = (x, z, y) => at(f.point(x, z), y);
  s.quad(
    corner(-w / 2, 1, h),
    corner(w / 2, 1, h),
    corner(w / 2, d, up),
    corner(-w / 2, d, up),
    PAINT.seats,
    colour(p.seat ?? "#7a4a34"),
  );
  s.block(f.point(0, d), way, w, 0.6, 0, top, PAINT.kit, wall);
  for (const x of [-w / 2, w / 2]) s.quad(corner(x, 0, 0), corner(x, d, 0), corner(x, d, up), corner(x, 1, h), PAINT.kit, wall);
  if (p.roof === false) return;
  const roof = colour(p.roof ?? "#e8e4da");
  const x = w / 2 + 0.6;
  s.quad(
    corner(-x, d * 0.2, top - 0.6),
    corner(x, d * 0.2, top - 0.6),
    corner(x, d + 0.6, top),
    corner(-x, d + 0.6, top),
    PAINT.kit,
    roof,
  );
  s.block(f.point(0, d * 0.2), way, w + 1.2, 0.2, top - 1.3, top - 0.6, PAINT.kit, roof);
  for (let i = 0; i <= 6; i++) s.block(f.point(-w / 2 + (w * i) / 6, d * 0.25), way, 0.25, 0.25, h, top - 0.8, PAINT.paper);
}

/** The players' tunnel: a dark mouth in a pale frame. */
function tunnel(s, p, c, way) {
  const f = frame(c, way);
  s.block(c, way, p.width, p.depth, 0, p.height, PAINT.paper);
  s.block(f.point(0, -0.1), way, p.width - 1.6, 0.1, 0, p.height - 0.9, PAINT.dark);
}

/** The video screen on its legs. */
function screen(s, p, c, way) {
  const f = frame(c, way);
  const top = p.base + 7.2;
  s.block(c, way, p.width, 1.4, p.base, top, PAINT.paper);
  s.block(f.point(0, -0.1), way, p.width - 1.2, 0.1, p.base + 1.3, top - 0.6, PAINT.dark);
  for (const x of [-p.width / 2 + 0.6, p.width / 2 - 0.6]) s.block(f.point(x, 0.3), way, 0.6, 0.8, 0, p.base, PAINT.dark);
}

export const STADIUM = { bowl, arcade, tunnel, screen };
