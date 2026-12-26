import { bleed, span } from "../../engine/bleed.js";
import { MID_PITCH } from "../../sim/geometry.js";
import { polar } from "../venue/venue-map.js";
import { pictured } from "../poster/lens.js";

/**
 * Light in the lens, as every early-2000s console game had it: a flare and its ghosts from the sun by day, and a glare
 * round each floodlight by night. Where they are on the picture; the shaders below draw them over it, fainter as
 * whatever they come from is covered.
 */

export const MOST_FLARES = 6;
/** Where the sky's shader puts the sun: how far round and how high (rad, slope). */
const SUN = { round: -0.225, high: 0.13 };

/** For a view (poster.js draw, drawMoving): x and y (0..1, up), how strong, and 1 for the sun or 2 for a lamp, each. */
export function flaresFor(view, map, tilt = 0) {
  const out = new Float32Array(MOST_FLARES * 4);
  const { camera, inks, turned, time } = view;
  let n = 0;
  const add = (p, strength, kind) => {
    const at = pictured(camera, p);
    if (!at || n >= MOST_FLARES || at.x < -60 - bleed || at.x > 700 + bleed || at.y + tilt < -60 || at.y > 420) return;
    out.set([(at.x + bleed) / span().w, 1 - (at.y + tilt) / 360, strength, kind], n++ * 4);
  };
  if (view.above) return out;
  if (time === "night") {
    const way = turned ? -1 : 1;
    for (const p of map.parts) {
      if (p.kind !== "floodlight") continue;
      const c = polar(p.bearing, p.radius);
      add({ x: c.x * way, y: p.height + 1.2, z: MID_PITCH + c.z * way }, 1, 2);
    }
    return out;
  }
  const strength = Math.max(0, 1 - inks.soft * 2);
  const d = { x: Math.sin(SUN.round) * view.way, y: SUN.high, z: Math.cos(SUN.round) * view.way };
  const { eye } = camera;
  if (strength) add({ x: eye.x + d.x * 1000, y: eye.y + d.y * 1000, z: eye.z + d.z * 1000 }, strength, 1);
  return out;
}

/** The last pass's corners: also how much of each light is in the open, from the picture's brightness round it. */
export const FLARE_VERTEX = `out vec2 uv; flat out float open[${MOST_FLARES}];
uniform vec4 flares[${MOST_FLARES}]; uniform sampler2D src;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  for (int i = 0; i < ${MOST_FLARES}; i++) {
    float lit = 0.0;
    for (int k = 0; k < 9; k++) {
      vec2 at = flares[i].xy + vec2(k % 3 - 1, k / 3 - 1) * vec2(0.012, 0.02);
      vec3 c = textureLod(src, clamp(at, 0.002, 0.998), 0.0).rgb;
      lit += smoothstep(0.55, 0.85, dot(c, vec3(0.4, 0.5, 0.1)));
    }
    open[i] = flares[i].z * lit / 9.0;
  }
}`;

export const FLARES = `
flat in float open[${MOST_FLARES}]; uniform vec4 flares[${MOST_FLARES}];
float disc(vec2 d, float r, float soft_) { return 1.0 - smoothstep(r - soft_, r, length(d)); }
vec3 inTheLens(vec2 uv) {
  vec3 sum = vec3(0.0); vec2 wide = vec2(size.x / size.y, 1.0);
  for (int i = 0; i < ${MOST_FLARES}; i++) {
    if (open[i] <= 0.0) continue;
    vec2 at = flares[i].xy, d = (uv - at) * wide; float r = length(d), a = atan(d.y, d.x);
    if (flares[i].w > 1.5) {
      // A lamp: a bright heart, a six-pointed star and a long thin streak across.
      float star = pow(abs(cos(a * 3.0)), 60.0) * exp(-r * 11.0);
      sum += open[i] * (vec3(0.78, 0.88, 1.0) * (exp(-r * 13.0) * 0.6 + star * 0.4) + vec3(0.35, 0.55, 1.0) * exp(-abs(d.y) * 190.0) * exp(-abs(d.x) * 4.0) * 0.5);
      continue;
    }
    float rays = 0.7 + 0.3 * sin(a * 9.0 + 1.0) * sin(a * 5.0);
    vec3 c = vec3(1.0, 0.86, 0.6) * (exp(-r * 8.0) * 0.6 * rays + exp(-abs(d.y) * 120.0) * exp(-abs(d.x) * 3.0) * 0.2);
    // The ghosts, strung out along the line through the middle of the picture.
    vec2 line_ = (vec2(0.5) - at) * wide, from_ = (uv - at) * wide;
    c += vec3(0.25, 0.5, 0.3) * disc(from_ - line_ * 0.55, 0.032, 0.012) * 0.2;
    c += vec3(0.9, 0.5, 0.2) * disc(from_ - line_ * 0.85, 0.016, 0.006) * 0.22;
    c += vec3(0.3, 0.45, 0.9) * disc(from_ - line_ * 1.35, 0.07, 0.02) * 0.1;
    c += vec3(0.7, 0.3, 0.6) * disc(from_ - line_ * 1.62, 0.028, 0.01) * 0.16;
    float ring_ = length(from_ - line_ * 2.0);
    c += vec3(ring_ * 4.0, 0.7, 1.4 - ring_ * 5.0) * smoothstep(0.024, 0.0, abs(ring_ - 0.17)) * 0.1;
    sum += c * open[i];
  }
  return sum;
}`;
