import { drawFace, LAYER } from "./venue-raster.js";
import { V, face, wall, frame, box, pyramidRoof, pitchedRoof, arc } from "./venue-geometry.js";
import { polar } from "./venue-map.js";
import { hash, noise, flat, seating, white } from "./venue-materials.js";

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

const front = (bearing) => (bearing + 180) % 360;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const shift = (c, d) => [c[0] + d, c[1] + d, c[2] + d * 0.9];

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

/** Far hills: a slab of the ridge round the arc facing in, darker low down, rock and scrub towards the top. */
function ridge(pic, p) {
  const base = hex(p.colour ?? "#5a7a52");
  const rock = hex(p.rock ?? "#8a8a7c");
  const top = Math.max(p.height, ...(p.peaks ?? []).map((q) => q[1]));
  const material = (u, v, ppm, x, y) => {
    const n = noise(x, y, 41) - 0.5;
    // Gullies: darker streaks down the slope.
    const gully = noise(x >> 1, y >> 3, 43) < 0.22 ? -12 : 0;
    // Bare rock showing more towards the tops, in fine streaks.
    const bare = p.rocky ? Math.max(0, (v - top * 0.45) / (top * 0.55)) : 0;
    if (bare && noise(x, y >> 1, 42) < bare * 0.85) return shift(rock, n * 10 + gully);
    return shift(base, n * 8 + gully + Math.min(14, v * 0.05));
  };
  const span = (p.to - p.from + 360) % 360 || 360;
  const step = Math.max(2, Math.ceil(span / 1.5));
  for (let i = 0; i < step; i++) {
    const a = p.from + (span * i) / step;
    const b = p.from + (span * (i + 1)) / step;
    const pa = polar(a, p.radius);
    const pb = polar(b, p.radius);
    const ha = ridgeHeight(p, a);
    const hb = ridgeHeight(p, b);
    const mid = polar((a + b) / 2, 1);
    drawFace(
      pic,
      face([V(pa.x, -4, pa.z), V(pb.x, -4, pb.z), V(pb.x, hb, pb.z), V(pa.x, ha, pa.z)], material, LAYER.trees, {
        outward: V(-mid.x, 0.4, -mid.z),
      }),
    );
  }
}

/** Dressed stone in courses, a little weathered. */
function stone(colour = "#c8b894", course = 0.6) {
  const c = hex(colour);
  return (u, v, ppm, x, y) => {
    const row = Math.floor(v / course);
    const joint = course * ppm >= 3 && (v % course) * ppm < 1;
    const block = Math.floor((u + (row % 2) * 0.6) / 1.2);
    const tone = (hash(block, row, 7) - 0.5) * 12 + (noise(x, y, 44) - 0.5) * 8;
    return joint ? shift(c, -26) : shift(c, tone);
  };
}

/** A church: a square stone tower with a slender spire on it, and the nave behind. */
function spire(pic, p) {
  const c = polar(p.bearing, p.radius);
  const facing = front(p.bearing);
  const f = frame(c, facing);
  const L = LAYER.buildings;
  const walls = stone(p.colour ?? "#b8ab90");
  const tower = (p.height ?? 40) * 0.45;
  const w = 6;
  // Louvred belfry openings near the top of the tower.
  const belfry = (u, v, ppm, x, y) =>
    v > tower - 4 && v < tower - 1.2 && Math.abs((u % 3) - 1.5) < 0.5 ? [40, 38, 36] : walls(u, v, ppm, x, y);
  box(pic, c, facing, w, w, 0, tower, { front: belfry, sides: belfry, back: walls }, L);
  // Pinnacles at the corners, then the spire.
  for (const [a, b] of [
    [-w / 2, 0],
    [w / 2, 0],
    [-w / 2, w],
    [w / 2, w],
  ])
    box(pic, f.point(a, b), facing, 0.6, 0.6, tower, tower + 2, { front: walls, sides: walls }, L);
  pyramidRoof(pic, f.point(0, 0.6), facing, w - 1.2, w - 1.2, tower, p.height ?? 40, flat(hex("#6e6a62"), 8, 45), L);
  // The nave, behind and lower.
  const nave = f.point(0, w);
  box(pic, nave, facing, 9, 22, 0, 9, { sides: walls, back: walls }, L);
  pitchedRoof(pic, nave, facing, 9, 22, 9, 14, flat(hex("#5e5a56"), 6, 46), walls, L, 0.4);
}

/** An old fort's wall: battered stone, crenellated along the top, with bastions jutting out. */
function rampart(pic, p) {
  const L = LAYER.buildings;
  const h = p.height ?? 8;
  const body = stone(p.colour ?? "#b0a080", 0.7);
  const crenel = (u, v, ppm, x, y) => (v > h - 0.9 && u % 2.4 < 1.1 ? null : body(u, v, ppm, x, y));
  arc(p.from, p.to, p.radius, p.radius, (a, b, _a1, _b1, u0) => wall(pic, a, b, 0, h, crenel, L, { u0, twoSided: true }), 3);
  for (const bearing of p.bastions ?? []) {
    const c = polar(bearing, p.radius - 3);
    box(pic, c, front(bearing), 12, 6, 0, h + 1, { front: crenel, sides: crenel }, L);
  }
}

/** A stand behind an arcade: a front wall of arches (dark openings), seats rising over it, a flat roof. */
function arcade(pic, p) {
  const c = polar(p.bearing, p.radius);
  const facing = front(p.bearing);
  const f = frame(c, facing);
  const L = LAYER.buildings;
  const { width: w, depth: d } = p;
  const h = p.height ?? 5;
  const colour = hex(p.colour ?? "#e0d2b0");
  const trimC = shift(colour, -40);
  const arches = (u, v, ppm, x, y) => {
    const a = (((u % 4) + 4) % 4) - 2;
    const open = Math.abs(a) < 1.1 && v < 2.2 + Math.sqrt(Math.max(0, 1.21 - a * a));
    if (open) return [46, 40, 36];
    if (v > h - 0.5) return trimC;
    return shift(colour, (noise(x, y, 47) - 0.5) * 6);
  };
  box(pic, c, facing, w, 1, 0, h, { front: arches, sides: arches }, L);
  // Seats rising from the top of the arcade to the back, and a cantilevered roof over them.
  const seats = seating({ rowDepth: 0.8, full: p.full ?? 0.85, seed: p.seed ?? 48 });
  const back = { x: -f.front.x * (d - 1), z: -f.front.z * (d - 1) };
  const p0 = f.point(-w / 2, 1);
  const p1 = f.point(w / 2, 1);
  drawFace(
    pic,
    face(
      [
        V(p0.x, h, p0.z),
        V(p1.x, h, p1.z),
        V(p1.x + back.x, h + d * 0.5, p1.z + back.z),
        V(p0.x + back.x, h + d * 0.5, p0.z + back.z),
      ],
      seats,
      L,
      {
        outward: V(f.front.x, 1, f.front.z),
      },
    ),
  );
  const top = h + d * 0.5 + 4;
  box(pic, f.point(0, d), facing, w, 0.6, 0, top, { front: flat(shift(colour, -60), 5, 49), back: arches }, L);
  for (const s of [-1, 1]) wall(pic, f.point((s * w) / 2, 0), f.point((s * w) / 2, d), 0, top, arches, L, { twoSided: true });
  if (p.roof !== false) {
    const roof = flat(hex(p.roof ?? "#e8e4da"), 4, 50);
    const r0 = f.point(-w / 2 - 0.4, d * 0.25);
    const r1 = f.point(w / 2 + 0.4, d * 0.25);
    const rb = f.point(w / 2 + 0.4, d + 0.4);
    const lb = f.point(-w / 2 - 0.4, d + 0.4);
    drawFace(
      pic,
      face([V(r0.x, top - 0.6, r0.z), V(r1.x, top - 0.6, r1.z), V(rb.x, top, rb.z), V(lb.x, top, lb.z)], roof, L, {
        outward: V(0, 1, 0),
        twoSided: true,
      }),
    );
    wall(pic, r0, r1, top - 1.2, top - 0.6, flat(trimC, 4, 51), L);
  }
}

/** A lighthouse: a white tapering tower with a red band, a gallery and a lantern on top. */
function lighthouse(pic, p) {
  const c = polar(p.bearing, p.radius);
  const facing = front(p.bearing);
  const L = LAYER.buildings;
  const y0 = p.base ?? 0;
  const h = y0 + (p.height ?? 26);
  const band = [y0 + (h - y0) * 0.55, y0 + (h - y0) * 0.7];
  const red = flat(hex("#b8402e"), 5, 52);
  const tower = (u, v, ppm, x, y) => (v > band[0] - y0 && v < band[1] - y0 ? red(u, v, ppm, x, y) : white(u, v, ppm, x, y));
  box(pic, c, facing, 4, 4, y0, h, { front: tower, sides: tower, back: tower }, L);
  box(pic, c, facing, 5.2, 5.2, h, h + 0.4, { front: red, sides: red, top: red }, L);
  const glass = flat(hex("#d8e4dc"), 4, 53);
  const lamp = frame(c, facing).point(0, 1);
  box(pic, lamp, facing, 2.4, 2.4, h + 0.4, h + 2.6, { front: glass, sides: glass, back: glass }, L);
  pyramidRoof(pic, lamp, facing, 2.8, 2.8, h + 2.6, h + 4, red, L);
}

export const LANDMARKS = { ridge, spire, rampart, arcade, lighthouse };

/** What the landmarks throw shadows with (venue-light.js castersOf): boxes { corners, height }. */
export function landmarkCasters(p) {
  const at = (bearing, radius, w, d, height) => {
    const f = frame(polar(bearing, radius), front(bearing));
    return { corners: [f.point(-w / 2, 0), f.point(w / 2, 0), f.point(w / 2, d), f.point(-w / 2, d)], height };
  };
  if (p.kind === "spire") return [at(p.bearing, p.radius, 6, 6, (p.height ?? 40) * 0.6)];
  if (p.kind === "arcade") return [at(p.bearing, p.radius, p.width, p.depth, (p.height ?? 5) + p.depth * 0.5 + 4)];
  if (p.kind === "lighthouse") return [at(p.bearing, p.radius, 4, 4, (p.base ?? 0) + (p.height ?? 26))];
  return [];
}
