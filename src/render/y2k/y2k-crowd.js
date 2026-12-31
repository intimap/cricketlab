import { inPicture, sliceOf } from "../poster/slices.js";
import { CAPSULE_FLOATS, PAINT } from "../poster/solids.js";
import { rim, spanOf } from "../poster/scenery.js";
import { MID_PITCH } from "../../sim/geometry.js";
import { BOWL } from "../venue/venue-stadium.js";

/**
 * The crowd: a few modelled spectators, each drawn many times over in different clothes. Everyone is in the
 * list twice, watching and on his feet, and the shader (y2k-crowd-shader.js) shows whichever the match has him doing.
 */

/** How they watch (from a seat, or on a bank), and what they do when they get up. */
const WATCHING = ["fanSits", "fanHat", "fanSits", "fanClaps", "fanHat"];
const LOUNGING = ["fanSits", "fanHat", "fanStands", "fanSits", "fanClaps"];
const UP = ["fanJumps", "fanJumps", "fanStands", "fanCheers", "fanJumps"];
const STANDING = new Set(["fanStands", "fanJumps"]);
const SHIRTS = ["#efe8d4", "#c8433a", "#2f6fb0", "#f2c230", "#3a8a4a", "#e6e6ea", "#d88a5a", "#2a3346", "#7fb2d8", "#8a3a5c"];
const SKINS = ["#e2ab86", "#c98f68", "#a06a44", "#734628", "#f0c4a4"];
const HAIRS = ["#2a1c14", "#1a1412", "#5a3a22", "#a87c44", "#8a8a88"];
const LEGS = ["#2e3c5a", "#4a4038", "#8a8070", "#23252c"];
/** What the shader calls each paint on the models, by its place here. */
const PARTS = ["shirt", "skin", "hair", "legs", "team"];
/** Floats for each: { x, y, z, way }, { his own number, height, up?, second colour }, { shirt, skin, hair, legs }. */
const FAN_FLOATS = 12;

/** One of the crowd at plan point `p`, `y` up, facing the middle: into the scenery's list. */
export function seatFan(s, p, y, grass) {
  const any = (list) => list[Math.floor(s.dice() * list.length)];
  const packed = (list) => parseInt(any(list).slice(1), 16);
  const way = Math.atan2(-p.x, -p.z) + (s.dice() - 0.5) * 0.52;
  const [his, tall, second] = [s.dice(), 0.98 + s.dice() * 0.2, packed(SHIRTS)];
  const wears = [SHIRTS, SKINS, HAIRS, LEGS].map(packed);
  for (const up of [0, 1]) {
    const pose = any(up ? UP : grass ? LOUNGING : WATCHING);
    // On the grass there's no seat: they sit down on it.
    const foot = grass && !STANDING.has(pose) ? y - 0.3 : y;
    s.fans.push({ pose, data: [p.x, foot, p.z + MID_PITCH, way, his, tall, up, second, ...wears] });
  }
  s.seats.push({ x: p.x, y: y + 1, z: p.z + MID_PITCH });
}

/** How excited he has to be to get up, as the shader works it out. */
const roused = ({ data }) => 0.05 + 0.9 * ((data[4] * 7.31) % 1);
/** The shader's sums are rougher than these: nobody this close to getting up or sitting down is left out. */
const NEARLY = 0.002;
/** They're drawn a wedge of the ground at a time, so the ones behind the camera needn't be. */
const WEDGES = 20;
const wedgeOf = ({ data: [x, , z] }) => sliceOf(x, z, WEDGES);

/** The box round some fans, with room to jump about in: [low, high]. */
function boxRound(list) {
  const along = (i, pick, room) => pick(...list.map((f) => f.data[i])) + room;
  return [[0, 1, 2].map((i) => along(i, Math.min, -1)), [0, 1, 2].map((i) => along(i, Math.max, i === 1 ? 2.8 : 1))];
}

/** A spot with this many others within so far (m) looks like a crowd. */
const GROUP = { near: 2.6, least: 9 };

/** Where the fans are thickest, one spot to each part of the ground: [{ x, y, z }]. */
export function groupsOf(fans) {
  const here = fans.filter((f) => !f.data[6]).map(({ data: [x, y, z] }) => ({ x, y, z }));
  const best = new Map();
  for (const f of here) {
    const near = here.filter((o) => Math.abs(o.x - f.x) < GROUP.near && Math.abs(o.z - f.z) < GROUP.near).length;
    const part = sliceOf(f.x, f.z, WEDGES);
    if (near >= GROUP.least && near > (best.get(part)?.near ?? 0)) best.set(part, { ...f, near });
  }
  return [...best.values()].map(({ x, y, z }) => ({ x, y, z }));
}

/** On the graphics card: `meshes` and the names of their `paints` are the ground's model file's. */
export class Crowd {
  constructor(gl, { meshes, paints }, fans) {
    this.gl = gl;
    const models = Object.fromEntries(
      [...new Set(fans.map((f) => f.pose))].map((pose) => [pose, this.model(meshes[pose], paints)]),
    );
    // In lots: one model, up or down, in one wedge, whoever's drawn soonest first, so a frame only asks for those it needs.
    const lots = new Map();
    for (const f of fans) {
      const key = `${f.pose} ${f.data[6]} ${wedgeOf(f)}`;
      if (!lots.has(key)) lots.set(key, []);
      lots.get(key).push(f);
    }
    this.lots = [...lots.values()].map((list) => {
      const up = list[0].data[6] > 0;
      list.sort((a, b) => (up ? roused(a) - roused(b) : roused(b) - roused(a)));
      return { ...this.lot(models[list[0].pose], list), up, at: list.map(roused), box: boxRound(list) };
    });
  }

  send(data, kind = this.gl.ARRAY_BUFFER) {
    const { gl } = this;
    const buffer = gl.createBuffer();
    // (Not over some other shape's list of corners.)
    gl.bindVertexArray(null);
    gl.bindBuffer(kind, buffer);
    gl.bufferData(kind, data, gl.STATIC_DRAW);
    return buffer;
  }

  /** One model's corners, sent. */
  model({ attributes, index }, paints) {
    const { data, stride } = attributes._PAINT;
    const parts = Array.from({ length: data.length / stride }, (_, i) => PARTS.indexOf(paints[data[i * stride]]));
    return {
      shape: ["POSITION", "NORMAL"].map((key) => ({ ...attributes[key], buffer: this.send(attributes[key].data) })),
      paint: this.send(new Uint8Array(parts.map((k) => (k < 0 ? PARTS.length : k)))),
      index: this.send(index, this.gl.ELEMENT_ARRAY_BUFFER),
      corners: index.length,
    };
  }

  /** A model with those it's drawn for. */
  lot({ shape, paint, index, corners }, list) {
    const { gl } = this;
    const who = this.send(new Float32Array(list.flatMap((f) => f.data)));
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const slot = (i, buffer, size, type, normalized, stride, offset = 0) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, type, normalized, stride, offset);
    };
    shape.forEach(({ buffer, size, type, normalized, stride }, i) => slot(i, buffer, size, type, normalized, stride));
    slot(2, paint, 1, gl.UNSIGNED_BYTE, false, 0);
    for (let i = 0; i < 3; i++) {
      slot(3 + i, who, 4, gl.FLOAT, false, FAN_FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(3 + i, 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bindVertexArray(null);
    return { vao, corners };
  }

  /** With a program already told about the view and the light: `excited` and `wave` as it was told, `seen` { matrix, turned } the camera's (all round if none). */
  draw({ excited, wave }, seen = null) {
    const { gl } = this;
    for (const { vao, corners, at, up, box } of this.lots) {
      if (seen && !inPicture(box, seen.matrix, seen.turned)) continue;
      // While a wave's going round, anyone might be up.
      const last = wave[1] > 0 ? -1 : at.findIndex((one) => (up ? one > excited + NEARLY : one < excited - NEARLY));
      const count = last < 0 ? at.length : last;
      if (!count) continue;
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0, count);
    }
  }
}

/** How much fuller the seats are than the map says. */
export const PACKED = 1.6;

/** Where people are sitting (some of them), for their cameras' flashes: { x, y, z } with the bowling from end 0. */
export function seatsIn(map, capsules, people = []) {
  const seats = people.filter((_, i) => i % 5 === 0);
  const { data, count } = capsules;
  // Each person is two shapes, his head the second (poster/scenery.js person).
  for (let i = 0; i < count; i++) {
    const d = i * CAPSULE_FLOATS;
    if (data[d + 11] === PAINT.kit && data[d + 3] === Math.fround(0.13) && i % 5 === 0)
      seats.push({ x: data[d], y: data[d + 1], z: data[d + 2] });
  }
  for (const p of map.parts) {
    if (p.kind !== "bowl") continue;
    const { wall, lower } = BOWL;
    for (let i = 0; i < 90; i++) {
      const up = ((i * 37) % 90) / 90;
      const [x, y, z] = rim(p.from + spanOf(p) * ((i + 0.5) / 90), p.r0 + lower.depth * up, wall + (lower.top - wall) * up + 0.8);
      seats.push({ x, y, z });
    }
  }
  return seats;
}
