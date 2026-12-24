import { CAPSULE_FLOATS, PAINT } from "../poster/solids.js";
import { rim, spanOf } from "../poster/scenery.js";
import { MID_PITCH } from "../../sim/geometry.js";
import { BOWL } from "../venue/venue-stadium.js";

/**
 * The Y2K look's crowd: a few modelled spectators, each drawn many times over in different clothes. Everyone is in the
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

/** On the graphics card: `meshes` and the names of their `paints` are the ground's model file's. */
export class Crowd {
  constructor(gl, { meshes, paints }, fans) {
    this.gl = gl;
    this.runs = [...new Set(fans.map((f) => f.pose))].map((pose) => {
      const list = fans.filter((f) => f.pose === pose);
      const { attributes, index } = meshes[pose];
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const send = (data, kind = gl.ARRAY_BUFFER) => {
        gl.bindBuffer(kind, gl.createBuffer());
        gl.bufferData(kind, data, gl.STATIC_DRAW);
      };
      ["POSITION", "NORMAL"].forEach((key, slot) => {
        const { data, size, type, normalized, stride } = attributes[key];
        send(data);
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, type, normalized, stride, 0);
      });
      const { data, stride } = attributes._PAINT;
      const parts = Array.from({ length: data.length / stride }, (_, i) => PARTS.indexOf(paints[data[i * stride]]));
      send(new Uint8Array(parts.map((k) => (k < 0 ? PARTS.length : k))));
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 0, 0);
      send(new Float32Array(list.flatMap((f) => f.data)));
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(3 + i);
        gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, FAN_FLOATS * 4, i * 16);
        gl.vertexAttribDivisor(3 + i, 1);
      }
      send(index, gl.ELEMENT_ARRAY_BUFFER);
      gl.bindVertexArray(null);
      return { vao, corners: index.length, count: list.length };
    });
  }

  /** With a program already told about the view and the light. */
  draw() {
    const { gl } = this;
    for (const { vao, corners, count } of this.runs) {
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0, count);
    }
  }
}

/** How much fuller the seats are than in the poster look. */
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
