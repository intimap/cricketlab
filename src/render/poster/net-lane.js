import { program } from "../../engine/gl.js";
import { LANE } from "../../sim/net-lane.js";
import { colour, PAINT } from "./solids.js";

/**
 * The practice nets in the solid looks: the steel frames are scenery like any other (addFrames), and the netting is
 * drawn over the players each frame, see-through, pushed out where the ball has just hit it (Netting).
 */

/** From one net's middle to the next (m). */
const APART = LANE.half * 2;
const STEEL = colour("#8f999c");
const POST = 0.034;
const RAIL = 0.024;
/** Along a net, a post every this far (m). */
const BAY = 4;

/** The world's x of each upright side, left to right. */
const sidesOf = ({ left, right }) => Array.from({ length: left + right + 2 }, (_, i) => (i - left - 0.5) * APART);

/** How far up the pitch the frames stand (m), their ends included. */
function standsAt() {
  const bays = Math.round((LANE.front - LANE.back) / BAY);
  return Array.from({ length: bays + 1 }, (_, i) => LANE.back + ((LANE.front - LANE.back) * i) / bays);
}

/** Posts and rails for a map's `lanes`, into its scenery (scenery.js). */
export function addFrames(s, lanes) {
  const { back, front, height } = LANE;
  const steel = (a, b, r) => s.capsules.add(a, r, b, r, PAINT.kit, STEEL);
  const sides = sidesOf(lanes);
  for (const x of sides) {
    for (const z of standsAt()) steel({ x, y: 0, z }, { x, y: height, z }, POST);
    steel({ x, y: height, z: back }, { x, y: height, z: front }, RAIL);
  }
  const [first, last] = [sides[0], sides[sides.length - 1]];
  // None across the top of the net in use but at the far end: from high up they'd cut across bat and ball (scenes/camera-height.js).
  const right = Math.min(...sides.filter((x) => x > 0));
  const left = Math.max(...sides.filter((x) => x < 0));
  for (const z of standsAt()) {
    const across =
      z < front
        ? [
            [first, left],
            [right, last],
          ]
        : [[first, last]];
    for (const [from, to] of across) if (from < to) steel({ x: from, y: height, z }, { x: to, y: height, z }, RAIL);
  }
}

/** A corner of the netting: where it is, which way it's pushed, and where on the mesh it is (m). */
const FLOATS = 9;
/** How finely the nets are cut up, for a bulge to look round (m). */
const PATCH = 0.4;

/** A flat panel from `a`, `u` one way and `v` the other (vectors), pushed towards `out`, as triangles. */
function panel(list, a, u, v, out, patch) {
  const long = (w) => Math.hypot(...w);
  const [lu, lv] = [long(u), long(v)];
  const [nu, nv] = [Math.max(1, Math.round(lu / patch)), Math.max(1, Math.round(lv / patch))];
  const corner = (i, j) => {
    const [p, q] = [i / nu, j / nv];
    list.push(...a.map((k, n) => k + u[n] * p + v[n] * q), ...out, lu * p, lv * q, out[2] ? 1 : 0);
  };
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++)
      for (const [x, y] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ])
        corner(i + x, j + y);
}

function netting(lanes) {
  const list = [];
  const { back, front, height, half } = LANE;
  const up = [0, height, 0];
  const along = [0, 0, front - back];
  for (const x of sidesOf(lanes)) {
    const near = Math.abs(x) <= half + 0.01;
    panel(list, [x, 0, back], along, up, [Math.sign(x) || 1, 0, 0], near ? PATCH : 20);
  }
  for (let k = -lanes.left; k <= lanes.right; k++) {
    const x = k * APART - half;
    const patch = k ? 20 : PATCH;
    panel(list, [x, 0, back], [APART, 0, 0], up, [0, 0, -1], patch);
    panel(list, [x, height, back], [APART, 0, 0], along, [0, 1, 0], patch);
  }
  return new Float32Array(list);
}

const VERTEX = `
layout(location = 0) in vec3 at; layout(location = 1) in vec3 out_; layout(location = 2) in vec3 mesh;
uniform mat4 view; uniform vec4 hit; uniform vec3 way; uniform float clock;
out vec2 on; out float behind;
void main() {
  on = mesh.xy; behind = mesh.z;
  vec3 p = at;
  // Pushed out where the ball is in it, and never quite still.
  float d = length(at - hit.xyz);
  p += way * hit.w * exp(-d * d * 2.6) * step(0.9, dot(way, out_));
  float loose = sin(3.14159 * clamp(at.y / ${LANE.height.toFixed(2)}, 0.0, 1.0));
  p += out_ * 0.018 * loose * sin(clock * 1.3 + at.z * 0.9 + at.x * 1.7);
  gl_Position = view * vec4(p, 1.0);
}`;

/** The mesh (m): how wide its squares are and how thick the twine. */
const FRAGMENT = `
#define SQUARE 0.055
#define TWINE 0.0032
in vec2 on; in float behind; out vec4 colour; uniform vec3 ink; uniform float seen;
float strands(float a) {
  float px = max(fwidth(a), 1e-5), d = abs(fract(a / SQUARE) - 0.5) * SQUARE;
  // Never thinner than the picture can show, but fainter for it; and too fine to see, an even haze.
  float half_ = max(TWINE * 0.5, px * 0.55);
  float line = (1.0 - smoothstep(half_ - px * 0.5, half_ + px * 0.5, d)) * (TWINE * 0.5 / half_);
  return mix(line, TWINE / SQUARE, smoothstep(0.35, 0.9, px / SQUARE));
}
void main() {
  // Hung on the diagonal.
  float a = strands((on.x + on.y) * 0.7071), b = strands((on.x - on.y) * 0.7071);
  float cover = 1.0 - (1.0 - a) * (1.0 - b);
  // A hem along the edges of each panel. The net behind him is the one the camera looks through: kept faint.
  colour = vec4(ink, cover * seen * mix(1.0, 0.2, behind));
}`;

const NOTHING = { at: { x: 0, y: -50, z: 0 }, out: { x: 0, y: 0, z: 0 }, deep: 0 };

/** The netting on the graphics card. */
export class Netting {
  constructor(gl, lanes) {
    this.gl = gl;
    this.program = program(gl, VERTEX, FRAGMENT);
    const data = netting(lanes);
    this.corners = data.length / FLOATS;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const i of [0, 1, 2]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, FLOATS * 4, i * 12);
    }
  }

  /** Over what's been drawn: `view` with its inks and, if a ball's in the net, `net` { at, out, deep } (the world). */
  draw(view, matrix) {
    const { gl, program: p } = this;
    const { at, out, deep } = view.net ?? NOTHING;
    const night = view.time === "night";
    p.use();
    p.m("view", matrix);
    p.f("hit", at.x, at.y, at.z, deep);
    p.f("way", out.x, out.y, out.z);
    p.f("clock", performance.now() / 1000);
    p.f("ink", ...(night ? [0.62, 0.68, 0.66] : [0.07, 0.11, 0.09]));
    p.f("seen", night ? 0.75 : 1);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, this.corners);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
