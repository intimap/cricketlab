import { ridgeHeight } from "../venue/venue-landmarks.js";
import { polar } from "../venue/venue-map.js";
import { frame } from "../venue/venue-geometry.js";
import { hash } from "../venue/venue-materials.js";
import { at, rim, round, spotAt } from "./scenery.js";
import { PAINT, colour } from "./solids.js";

/**
 * What gives each ground its own skyline, in solid shapes: hills and mountains, a church spire, a fort's wall, a
 * lighthouse, and by the water the pier, the yachts and the bathing boxes. (A `shore` is only marked on the
 * ground: the turf's sheet prints its sand and sea, shaders.js.)
 */

/** The hills stand this much taller than life, as a poster's do. */
const TALLER = 1.7;

/** Smooth noise along the skyline, -0.5 to 0.5, changing about every `every` degrees. */
function wander(b, every, seed) {
  const at = b / every;
  const [i, f] = [Math.floor(at), at - Math.floor(at)];
  const k = f * f * (3 - 2 * f);
  return hash(i, 1, seed) * (1 - k) + hash(i + 1, 1, seed) * k - 0.5;
}

/**
 * Far hills: tall slabs round the arc, each leaning so the folds between them slant. The side falling away to the
 * right is in the shade, as the sun's always on the left. Their colour's three numbers tell the shader that (1 in
 * the shade), where the snow starts (0 if none) and how pale the distance makes them.
 */
function ridge(s, p) {
  const top = Math.max(p.height, ...(p.peaks ?? []).map((q) => q[1])) * TALLER;
  const pale = Math.min(1, Math.max(0, (p.radius - 600) / 3000));
  const [rock] = colour(p.rock ?? "#000000");
  const snow = p.rocky && rock > 0.8 ? (top * 0.6) / 400 : 0;
  const height = (b) => ridgeHeight(p, b) * TALLER * (1 + 0.1 * wander(b, 1.7, 61));
  // The folds: the lie of the land, broken up by gullies of all widths.
  const fold = (b) => height(b) + top * (0.3 * wander(b, 3.1, 62) + 0.12 * wander(b, 1.2, 63));
  const lean = 1.4;
  round(p, 0.3, (a, b) => {
    const c = [fold(b) < fold(a) ? 1 : 0, snow, pale];
    s.quad(
      rim(a + lean, p.radius, -6),
      rim(b + lean, p.radius, -6),
      rim(b, p.radius, height(b)),
      rim(a, p.radius, height(a)),
      PAINT.hill,
      c,
    );
  });
}

function spire(s, p, c, way) {
  const f = frame(c, way);
  const h = p.height ?? 40;
  const tower = h * 0.45;
  const w = 6;
  s.block(c, way, w, w, 0, tower, PAINT.stone);
  s.block(f.point(0, -0.1), way, 2.4, 0.1, tower - 4, tower - 1.2, PAINT.dark);
  // The spire: four sides to a point.
  const tip = at(f.point(0, w / 2), h);
  const feet = [f.point(-w / 2, 0), f.point(w / 2, 0), f.point(w / 2, w), f.point(-w / 2, w)].map((q) => at(q, tower));
  feet.forEach((q, i) => s.quad(q, feet[(i + 1) % 4], tip, tip, PAINT.brick));
  s.block(f.point(0, w), way, 9, 22, 0, 9, PAINT.stone);
  s.roof(f.point(0, w), way, 9, 22, 9, 14);
}

/** An old fort's wall, with its teeth along the top and its bastions. */
function rampart(s, p) {
  const h = p.height ?? 8;
  round(p, 1.2, (a, b) => {
    s.quad(rim(a, p.radius, 0), rim(b, p.radius, 0), rim(b, p.radius, h - 0.9), rim(a, p.radius, h - 0.9), PAINT.stone);
    const c = a + (b - a) * 0.55;
    s.quad(rim(a, p.radius, h - 0.9), rim(c, p.radius, h - 0.9), rim(c, p.radius, h), rim(a, p.radius, h), PAINT.stone);
  });
  for (const b of p.bastions ?? []) {
    const way = (b + 180) % 360;
    const c = polar(b, p.radius - 3);
    s.block(c, way, 12, 6, 0, h + 0.6, PAINT.stone);
    for (let x = -5.2; x < 6; x += 2.6) s.block(frame(c, way).point(x, 0), way, 1.4, 0.6, h + 0.6, h + 1.6, PAINT.stone);
  }
}

const RED = colour("#c0402e");
function lighthouse(s, p) {
  const c = polar(p.bearing, p.radius);
  const y0 = p.base ?? 0;
  const h = p.height ?? 26;
  const up = (k) => spotAt(c, y0 + h * k);
  const wide = (k) => 3.4 - 1.3 * k;
  // Bigger than life, or it's lost on the horizon.
  for (const [from, to, paint, rgb] of [
    [0, 0.34, PAINT.paper],
    [0.34, 0.6, PAINT.kit, RED],
    [0.6, 0.86, PAINT.paper],
    [0.9, 0.98, PAINT.lamp],
    [1.03, 1.06, PAINT.kit, RED],
  ])
    s.capsules.add(up(from), wide(from), up(to), wide(to), paint, rgb);
}

/** A timber pier on its piles, a shed at the end. */
function pier(s, p, c) {
  const way = ((p.heading ?? p.bearing) + 180) % 360;
  const f = frame(c, way);
  const [w, len, deck] = [p.width, p.length, 2.1];
  s.block(c, way, w, len, deck - 0.4, deck, PAINT.wood);
  for (let d = 2; d < len; d += 7)
    for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) s.block(f.point(x, d), way, 0.45, 0.45, 0, deck - 0.4, PAINT.dark);
  for (const x of [-w / 2, w / 2]) s.block(f.point(x, 0), way, 0.12, len - 6, deck + 0.9, deck + 1.1, PAINT.paper);
  for (let d = 12; d < len - 8; d += 24) {
    s.block(f.point(w / 2 - 0.2, d), way, 0.18, 0.18, deck, deck + 4.2, PAINT.dark);
    s.block(f.point(w / 2 - 0.5, d), way, 0.7, 0.3, deck + 4.2, deck + 4.6, PAINT.lamp);
  }
  const shed = f.point(0, len - 5.5);
  s.block(shed, way, w + 1.5, 5, deck, deck + 2.7, PAINT.paper);
  s.roof(shed, way, w + 1.5, 5, deck + 2.7, deck + 4.3);
}

const HULLS = ["#f0f0e8", "#2c4678", "#f0f0e8", "#aa342e"].map(colour);
const SAILS = ["#ecd6a0", "#f6f6f0", "#f6f6f0"].map(colour);
/** Yachts at their moorings, laid out as the pixel look has them. */
function yachts(s, p) {
  const span = (p.to - p.from + 360) % 360;
  const seed = p.seed ?? 41;
  for (let i = 0; i < p.count; i++) {
    const c = polar(p.from + span * hash(i, 1, seed), p.r0 + (p.r1 - p.r0) * hash(i, 2, seed));
    const way = 250 + hash(i, 3, seed) * 30;
    const k = 0.8 + hash(i, 4, seed) * 0.5;
    const f = frame(c, way);
    s.capsules.add(
      spotAt(f.point(0, 0.4), 0.5),
      0.5 * k,
      spotAt(f.point(0, 7 * k), 0.6),
      0.9 * k,
      PAINT.kit,
      HULLS[i % 4],
      null,
      1,
    );
    s.capsules.add(spotAt(f.point(0, 2.8 * k), 0.6), 0.14, spotAt(f.point(0, 2.8 * k), 10.5 * k), 0.08, PAINT.paper);
    if (hash(i, 5, seed) >= 0.7) continue;
    const tip = at(f.point(0, 2.9 * k), 10.2 * k);
    s.quad(at(f.point(0, 2.9 * k), 1.8 * k), at(f.point(0, 7 * k), 1.8 * k), tip, tip, PAINT.kit, SAILS[i % 3]);
    s.quad(at(f.point(0, 2.6 * k), 1.6 * k), at(f.point(0, 0.2), 1.6 * k), tip, tip, PAINT.kit, SAILS[1]);
  }
}

const HUTS = ["#d8453e", "#f2c84a", "#3f8fc0", "#f4f1e6", "#58a878", "#e8834a", "#7a5aa8", "#f29ab0"].map(colour);
function bathingBoxes(s, p) {
  const seed = p.seed ?? 45;
  round(p, (3.3 * 180) / (Math.PI * p.radius), (a, b, i) => {
    const bearing = (a + b) / 2;
    const way = (bearing + 180) % 360;
    const c = polar(bearing, p.radius);
    const pick = (n) => HUTS[Math.floor(hash(i, n, seed) * HUTS.length)];
    s.block(c, way, 2.6, 3.2, 0, 2.3, PAINT.kit, pick(1));
    s.block(frame(c, way).point(0, -0.06), way, 0.9, 0.06, 0, 1.9, PAINT.kit, pick(2));
    // Gable to the field: a narrow roof turned side on.
    s.roof(frame(c, way).point(-1.3, 1.6), (way + 90) % 360, 3.2, 2.6, 2.3, 3.4, PAINT.paper);
  });
}

export const LANDMARKS = { ridge, spire, rampart, lighthouse, pier, yachts, bathingBoxes, shore: () => {} };
