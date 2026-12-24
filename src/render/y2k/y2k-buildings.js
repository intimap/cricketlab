import { frame } from "../venue/venue-geometry.js";
import { at, glass } from "../poster/scenery.js";
import { MID_PITCH } from "../../sim/geometry.js";
import { PAINT, colour } from "../poster/solids.js";
import { modelFile } from "./y2k-files.js";

/**
 * The Y2K look's pavilions, stands and scoreboards: pieces modelled in Blender (tools/blender/buildings.py), repeated and
 * stretched to each ground's own sizes, in place of the poster's plain boxes (render/poster/poster-ground.js PARTS).
 */

const STEEL = colour("#59636e");
/** The colour a ground's woodwork is painted: one for each, picked by its measurements. */
const TRIMS = ["#1f5a3c", "#23426e", "#7a2430", "#2c5f6b", "#c9a24a"].map(colour);
/** How wide the pavilion's middle and towers are (m), and how far the towers stand in from its ends. */
const GABLE = 8;
const TOWER = 5;
/** A stand this wide or more has a gable in the middle of its roof. */
const LONG = 26;

/** Who's in the crowd: how they sit (a seat's people, and those on a bank), and the colours they come in. */
const SITTING = ["fanSits", "fanHat", "fanSits", "fanClaps", "fanHat", "fanCheers"];
const LOUNGING = ["fanSits", "fanHat", "fanStands", "fanSits", "fanClaps", "fanJumps"];
const STANDING = new Set(["fanStands", "fanJumps"]);
const SHIRTS = ["#efe8d4", "#c8433a", "#2f6fb0", "#f2c230", "#3a8a4a", "#e6e6ea", "#d88a5a", "#2a3346", "#7fb2d8", "#8a3a5c"].map(
  colour,
);
const SKINS = ["#e2ab86", "#c98f68", "#a06a44", "#734628", "#f0c4a4"].map(colour);
const HAIRS = ["#2a1c14", "#1a1412", "#5a3a22", "#a87c44", "#8a8a88"].map(colour);
const LEGS = ["#2e3c5a", "#4a4038", "#8a8070", "#23252c"].map(colour);

const own = (rgb) => [PAINT.kit, rgb];

/** The builders for a ground's map, or null while the models are still coming. */
export function buildingsFor(map) {
  const file = modelFile("y2k-ground");
  if (!file) return null;
  const { meshes, extras } = file;
  const { pavilion: PAV, stand: STAND, scoreboard: BOARD } = extras.sizes;
  const trim = TRIMS[map.parts.reduce((sum, p) => sum + Math.round((p.radius ?? 0) + (p.width ?? 0)), 0) % TRIMS.length];
  const plain = {
    paper: PAINT.paper,
    brick: PAINT.brick,
    dark: PAINT.dark,
    stone: PAINT.stone,
    wood: PAINT.wood,
    lamp: PAINT.lamp,
  };
  const paints = (lit) =>
    extras.paints.map((name) =>
      name === "window" ? glass(lit) : name === "team" ? own(trim) : name === "steel" ? own(STEEL) : [plain[name], [0, 0, 0]],
    );

  /**
   * Put a piece in the scenery at `x` along a building's frame `f`, its measurements through `fit` (from (across, up, back)
   * as built to as wanted). `lit`: which windows have somebody in, at night.
   */
  const put = (s, name, f, x, fit, lit = 0, inks = paints(lit)) => {
    const { attributes, index } = meshes[name];
    const { POSITION, NORMAL, _PAINT } = attributes;
    // Which way across and back lie in the world.
    const [o, a, b] = [f.point(0, 0), f.point(1, 0), f.point(0, 1)];
    for (const i of index) {
      const [px, py, pz] = fit(POSITION.data[i * 3], POSITION.data[i * 3 + 1], POSITION.data[i * 3 + 2]);
      const [nx, ny, nz] = [0, 1, 2].map((k) => NORMAL.data[i * NORMAL.stride + k] / 127);
      const [paint, rgb] = inks[_PAINT.data[i * _PAINT.stride]];
      s.faces.push(...at(f.point(x + px, pz), py));
      s.faces.push(nx * (a.x - o.x) + nz * (b.x - o.x), ny, nx * (a.z - o.z) + nz * (b.z - o.z), ...rgb, paint);
    }
  };
  /** Only what's behind the front is as deep as the building: what stands out from it keeps its size. */
  const back = (z, k) => (z > 0 ? z * k : z);

  /** One of the crowd at plan point `p`, `y` up, facing the middle. */
  const person = (s, p, y, grass) => {
    const any = (list) => list[Math.floor(s.dice() * list.length)];
    const way = (Math.atan2(-p.x, -p.z) * 180) / Math.PI + (s.dice() - 0.5) * 30;
    const wears = { shirt: any(SHIRTS), skin: any(SKINS), hair: any(HAIRS), legs: any(LEGS), team: any(SHIRTS) };
    const tall = 0.98 + s.dice() * 0.2;
    const inks = extras.paints.map((name) => own(wears[name] ?? STEEL));
    const pose = any(grass ? LOUNGING : SITTING);
    // On the grass there's no seat: they sit down on it.
    const foot = grass && !STANDING.has(pose) ? y - 0.3 : y;
    put(s, pose, frame(p, way), 0, (x, up, z) => [x * 1.12, foot + up * tall, z], 0, inks);
    s.seats.push({ x: p.x, y: y + 1, z: p.z + MID_PITCH });
  };

  return {
    person,
    sightscreen(s, p, c, way, usual) {
      usual(s, p, c, way);
      // Its pale frame, on wheels.
      const f = frame(c, way);
      const [w, h] = [p.width, p.height];
      for (const x of [-w / 2, w / 2]) s.block(f.point(x, -0.08), way, 0.3, 0.6, 0.1, h + 0.15, PAINT.paper);
      for (const y of [0.1, h]) s.block(f.point(0, -0.08), way, w + 0.3, 0.6, y, y + 0.28, PAINT.paper);
      for (let x = -w / 2 + 0.8; x < w / 2; x += (w - 1.6) / 4)
        s.block(f.point(x, -0.2), way, 0.6, 0.9, 0, 0.34, PAINT.kit, STEEL);
    },
    pavilion(s, p, c, way) {
      const f = frame(c, way);
      const deep = p.depth / PAV.depth;
      const fit = (x, y, z) => [x, y, back(z, deep)];
      put(s, "pavGable", f, 0, fit, 1);
      const side = p.width / 2 - TOWER - GABLE / 2;
      const bays = Math.max(1, Math.round(side / PAV.bay));
      const wide = side / bays;
      for (const end of [-1, 1]) {
        put(s, "pavTower", f, end * (p.width / 2 - TOWER / 2), fit, end + 3);
        for (let i = 0; i < bays; i++) {
          const x = end * (GABLE / 2 + (i + 0.5) * wide);
          put(s, "pavBay", f, x, (px, y, z) => [px * (wide / PAV.bay), y, back(z, deep)], i * 3 + end + 5);
          if (i % 2 === 0) put(s, "pavDormer", f, x, fit, i + end + 9);
        }
        put(s, "pavChimney", f, end * (GABLE / 2 + side * 0.62), fit);
      }
    },
    stand(s, p, c, way) {
      const f = frame(c, way);
      s.terrace(c, way, p.width, p.depth * 0.85, p.wall ?? 0.8, p.rise ?? 2.6, p.rise ? 8 : 4, 0.6);
      const deep = p.depth / STAND.depth;
      const up = p.eave / STAND.eave;
      // The columns are as tall as they need to be; the roof on them keeps its shape.
      const fit = (x, y, z) => [x, y > STAND.eave - 1.35 ? y + p.eave - STAND.eave : y * up, back(z, deep)];
      const bays = Math.max(2, Math.round(p.width / STAND.bay));
      const wide = p.width / bays;
      for (let i = 0; i < bays; i++)
        put(s, "standBay", f, -p.width / 2 + (i + 0.5) * wide, (x, y, z) => fit(x * (wide / STAND.bay), y, z), i);
      for (const end of [-1, 1]) put(s, "standEnd", f, (end * p.width) / 2, (x, y, z) => fit(x * end, y, z), 2);
      if (p.width >= LONG) put(s, "standGable", f, 0, fit, 1);
    },
    scoreboard(s, p, c, way, usual) {
      usual(s, p, c, way);
      if (p.style === "screen") return;
      const f = frame(c, way);
      const fit = (x, y, z) => [
        x * (p.width / BOARD.width),
        y > BOARD.base - 0.35 ? y + p.base - BOARD.base : (y * p.base) / BOARD.base,
        z,
      ];
      put(s, "scoreboard", f, 0, fit);
    },
  };
}
