import { GATE_GAP, gateOf, polar } from "../venue/venue-map.js";
import { frame } from "../venue/venue-geometry.js";
import { MID_PITCH } from "../../sim/geometry.js";
import { PAINT, colour } from "./solids.js";
import { at, CORNER_FLOATS, glass, rim, round, Scenery, spotAt } from "./scenery.js";
import { LANDMARKS } from "./poster-landmarks.js";
import { STADIUM } from "./poster-stadium.js";
import { trees } from "./poster-trees.js";
import { addFrames } from "./net-lane.js";

/**
 * A ground's scenery in solid shapes, from its map (render/venue/venue-map.js): the pavilion, stands, banks,
 * trees, floodlights and the crowd. Built once; the poster then prints it once for each view (poster.js).
 */
export { CORNER_FLOATS };

/** Can the poster build all of a map's parts? A ground with any others keeps the pixel look. */
export const canBuild = (map) => !!map && map.parts.every((p) => !!PARTS[p.kind]);

/** Room on a grass bank for more than a stand's share of the extra. */
const packedOn = (s) => s.packed ** 2;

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
        s.block(f.point(x, -0.08), way, 1.6, 0.1, y - 1, y + 0.9, ...glass(Math.round(x * 2 + y * 5) & 63));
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
    if (p.style === "screen") return STADIUM.screen(s, p, c, way);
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
      for (let k = 0; k < 12 * packedOn(s); k++) {
        const up = s.dice() * 0.9;
        s.person(polar(a + s.dice() * 6, p.r0 + (p.r1 - p.r0) * up), p.height * up - 0.15, true);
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
};

const CARS = ["#e8e8e4", "#b8bcc0", "#a83a32", "#2f4f8a", "#3e6a46", "#d8c070"].map(colour);
const GRAVEL = colour("#c9b48a");
Object.assign(PARTS, STADIUM, LANDMARKS, {
  trees,
  // The small things round the back, seen from the wide camera and the replays.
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

/** How far the turf's sheet goes (m): to the trees, or to the horizon where there's sea or hills to see it against. */
const SHEET = { trees: 420, horizon: 6000 };
const BOARDS = ["#1c2a42", "#ececE6", "#c43a32", "#1c2a42", "#e8be3c", "#2c6e48", "#ececE6", "#346eb4"].map((h) =>
  colour(h.toLowerCase()),
);

/** `packed`: how full the seats are; `parts`: a look's own builders for some kinds of part (given the usual one last);
 * `more(scenery, map)` adds what only one look has. The ground from its map: { faces, corners, capsules, seats, and `fans` and `slopes` if they move }, the way it lies when the bowling is from end 0. */
export function buildScenery(map, { packed = 1, parts = {}, more } = {}) {
  const s = new Scenery();
  s.packed = packed;
  s.own = parts.person ?? null;
  if (s.own) s.slopes = [];
  const wide = map.parts.some((p) => p.kind === "shore" || p.kind === "ridge") ? SHEET.horizon : SHEET.trees;
  // The turf, one sheet: the shader draws the mowing, the pitch and its lines on it, and any beach and sea.
  s.quad([-wide, 0, -wide], [wide, 0, -wide], [wide, 0, wide], [-wide, 0, wide], PAINT.turf);
  for (const p of map.parts) {
    const c = p.radius ? polar(p.bearing ?? 0, p.radius) : null;
    const usual = PARTS[p.kind];
    (parts[p.kind] ?? usual)?.(s, p, c, ((p.bearing ?? 0) + 180) % 360, usual);
  }
  // The fence: one pale band all the way round but for the players' gate, or advertising boards.
  const { radius, height, style } = map.fence;
  const gate = gateOf(map);
  const gap = gate ? (GATE_GAP / 2 / radius) * (180 / Math.PI) : 0;
  const start = gate?.bearing ?? 0;
  const boards = style === "boards";
  round({ from: start + gap, to: start + 360 - gap }, 3, (a, b) => {
    const paint = boards ? [PAINT.kit, BOARDS[Math.floor(s.dice() * BOARDS.length)]] : [PAINT.paper];
    const foot = boards ? 0 : height * 0.2;
    s.quad(rim(a, radius, foot), rim(b, radius, foot), rim(b, radius, height), rim(a, radius, height), ...paint);
  });
  if (gate) for (const side of [-gap, gap]) s.post(polar(start + side, radius), 0.09, height + 0.25, 0.09, PAINT.paper);
  if (map.lanes) addFrames(s, map.lanes);
  more?.(s, map);
  const { capsules, seats, fans } = s;
  const slopes = s.own ? new Float32Array(s.slopes) : null;
  return { faces: new Float32Array(s.faces), corners: s.faces.length / CORNER_FLOATS, capsules, seats, fans, slopes };
}

/** What the turf's sheet is told about a map: is it paved past the fence, its beach { bearing, sand, sea } if any, and its row of nets. */
export const groundOf = (map) => ({
  paved: !!map.grass.paved,
  shore: map.parts.find((p) => p.kind === "shore") ?? null,
  lanes: map.lanes ?? null,
});
