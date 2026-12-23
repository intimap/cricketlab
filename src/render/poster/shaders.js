import { INKS } from "./inks.js";
import { PAINT } from "./solids.js";

/** The poster's shaders. Every surface is printed flat: one ink in the light, another in the shade. */

const define = (prefix, names) => names.map(([name, i]) => `#define ${prefix}_${name} ${i}`).join("\n");
const COMMON = `
${define("INK", [...new Map(INKS.map((name, i) => [name, i]).reverse())])}
${define("PAINT", Object.entries(PAINT))}
uniform vec3 inks[${INKS.length}];
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

/** Solid shapes: flat faces (kind 0) and capsules (kind 1). `turned` -1 swaps the ground's ends. */
export const SOLID_VERTEX = `
layout(location = 0) in vec3 at; layout(location = 1) in vec3 faces; layout(location = 2) in vec4 faceInk;
layout(location = 3) in vec4 endA; layout(location = 4) in vec4 endB; layout(location = 5) in vec4 capInk; layout(location = 6) in vec4 wide;
layout(location = 7) in vec4 corner;
uniform mat4 view; uniform int kind; uniform float turned;
out vec3 world; out vec3 normal; flat out vec4 ink;
void main() {
  if (kind == 0) { world = at; normal = faces; ink = faceInk; }
  else {
    vec3 along = endB.xyz - endA.xyz; float l = length(along);
    vec3 axis = l > 1e-4 ? along / l : vec3(0, 1, 0);
    vec3 side = wide.xyz - axis * dot(wide.xyz, axis);
    if (dot(side, side) < 1e-3) side = abs(axis.x) < 0.8 ? cross(axis, vec3(1, 0, 0)) : cross(axis, vec3(0, 0, 1));
    side = normalize(side);
    vec3 deep = cross(side, axis);
    float far = step(0.0, corner.x);
    vec3 out_ = side * corner.y * wide.w + deep * corner.z + axis * corner.w;
    world = mix(endA.xyz, endB.xyz, far) + out_ * mix(endA.w, endB.w, far);
    normal = side * corner.y / wide.w + deep * corner.z + axis * corner.w;
    ink = capInk;
  }
  world = vec3(world.x * turned, world.y, 10.06 + (world.z - 10.06) * turned);
  normal.xz *= turned;
  gl_Position = view * vec4(world, 1.0);
}`;

const PRINT = `
uniform vec3 light; uniform float soft, lampsLit;
// What a surface looks like in the light (x) and out of it.
void tones(int paint, vec3 own, vec3 at, out vec3 lit, out vec3 shaded) {
  if (paint == PAINT_kit) { lit = own * inks[INK_tint]; shaded = mix(own * 0.62, inks[INK_shade], 0.42); }
  else if (paint == PAINT_paper) { lit = inks[INK_paper]; shaded = inks[INK_cool]; }
  else if (paint == PAINT_wood) { lit = inks[INK_wood]; shaded = inks[INK_rust]; }
  else if (paint == PAINT_leaf) {
    bool far = length(at.xz - vec2(0.0, 10.0)) > 95.0;
    lit = far ? inks[INK_far] : inks[INK_leaf]; shaded = far ? inks[INK_farShade] : inks[INK_pine]; }
  else if (paint == PAINT_brick) { lit = inks[INK_brick]; shaded = inks[INK_navy]; }
  else if (paint == PAINT_lamp) { lit = mix(inks[INK_cool], vec3(1.0, 0.98, 0.84), lampsLit); shaded = lit; }
  else if (paint == PAINT_shadow) { lit = inks[INK_turfShade]; shaded = lit; }
  else if (paint == PAINT_dark) { lit = inks[INK_dark]; shaded = lit; }
  else { lit = own; shaded = own; }
  // Under cloud the two tones close up.
  shaded = mix(shaded, lit, soft * 0.6);
}`;

/** The scenery, printed once into two sheets: as it is, and as the turf looks where someone's shadow falls. */
export const SCENERY_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink;
layout(location = 0) out vec4 plain; layout(location = 1) out vec4 inShadow;
${COMMON}${PRINT}
uniform vec4 rough[6]; uniform float roughness[6]; uniform float cracks;
float nearLine(float d, float w) { return step(abs(d), w); }
void main() {
  int paint = int(ink.w + 0.5);
  vec3 lit, shaded;
  if (paint != PAINT_turf) {
    tones(paint, ink.rgb, world, lit, shaded);
    vec3 c = dot(normalize(normal), light) > 0.08 ? lit : shaded;
    plain = vec4(c, 1.0); inShadow = vec4(c, 0.0);
    return;
  }
  vec2 p = world.xz; vec2 q = abs(p - vec2(0.0, 10.06));
  float r = length(p - vec2(0.0, 10.06));
  float w = 0.03;
  bool strip = q.x < 1.53 && q.y < 11.3;
  bool line = (q.x < 1.83 && nearLine(q.y - 8.84, w) > 0.0) || (q.x < 1.32 && nearLine(q.y - 10.06, w) > 0.0)
    || (nearLine(q.x - 1.32, w) > 0.0 && q.y > 8.84 && q.y < 11.28);
  shaded = inks[INK_turfShade];
  if (r > 66.0) lit = r < 66.35 ? inks[INK_paper] : mix(inks[INK_stripe], inks[INK_turfShade], 0.35);
  else if (line) { lit = inks[INK_paper]; shaded = inks[INK_cool]; }
  else if (strip) {
    lit = inks[INK_pitch]; shaded = inks[INK_pitchShade];
    // Worn ends, footmarks and cracks, in one more ink.
    float worn = 0.16 * smoothstep(1.4, 0.4, abs(q.y - 8.2)) * step(q.x, 0.8);
    for (int i = 0; i < 6; i++) if (p.x > rough[i].x && p.x < rough[i].y && p.y > rough[i].z && p.y < rough[i].w) worn += roughness[i] * 0.5;
    float fleck = noise(p * vec2(26.0, 9.0)) * 0.6 + noise(p * vec2(9.0, 4.0) + 7.0) * 0.4;
    if (fleck < 0.2 + worn * 0.75) lit = inks[INK_worn];
    float crack = abs(noise(p * vec2(2.4, 0.9) + 3.0) - 0.5);
    if (cracks > 0.0 && crack < 0.008 + 0.006 * noise(p * 6.0)) lit = shaded;
  }
  else lit = mod(floor((p.x + 1.8) / 3.6), 2.0) < 0.5 ? inks[INK_grass] : inks[INK_stripe];
  shaded = mix(shaded, lit, soft * 0.6);
  plain = vec4(lit, 1.0); inShadow = vec4(shaded, 1.0);
}`;

/** The sky, printed under the scenery: a great flat sun with rays, and long bars of cloud. `span`: rows shown. */
export const SKY_FRAGMENT = `
in vec2 uv; layout(location = 0) out vec4 plain; layout(location = 1) out vec4 inShadow;
${COMMON}
uniform vec4 lens; uniform vec2 span; uniform float cloudy, stars;
void main() {
  vec2 px = vec2(uv.x * 640.0, span.x + (1.0 - uv.y) * span.y);
  vec2 s = vec2(px.x - 320.0, lens.x - px.y) / lens.y;
  vec3 c = inks[INK_sky];
  vec2 off = s - vec2(-0.225, 0.1);
  float d = length(off);
  if (fract(atan(off.y, off.x) * 22.0 / 6.2831853 + 0.25) > 0.5) c = inks[INK_rays];
  if (stars > 0.0 && d > 0.2) { vec2 cell = floor(px / 9.0); vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell), hash(cell + 5.0))) * 9.0;
    if (hash(cell + 11.0) > 0.86 && length(px - at) < 0.9) c = mix(c, inks[INK_paper], stars); }
  if (d < 0.135) c = inks[INK_halo];
  if (d < 0.098) c = inks[INK_sun];
  float row = s.y * 34.0;
  float bar = noise(vec2(s.x * 5.0 + floor(row) * 9.0, floor(row) * 5.0));
  if (s.y > 0.03 && bar + cloudy > 0.66 + 0.25 * abs(fract(row) - 0.5) * 2.0) c = inks[INK_cloud];
  plain = vec4(c, 1.0); inShadow = vec4(c, 0.0);
}`;

/** Each frame: the printed scenery laid down, with the players' shadows on the turf. `slide`: the tilt. */
export const LAY_FRAGMENT = `
in vec2 uv; out vec4 colour;
uniform sampler2D plain, inShadow, depths; uniform highp sampler2DShadow shadows;
uniform vec2 slide; uniform vec4 lens; uniform vec4 eye; uniform mat4 lightView; uniform float top;
void main() {
  vec2 at = vec2(uv.x, uv.y * slide.x + slide.y);
  gl_FragDepth = texture(depths, at).r;
  vec4 shaded = texture(inShadow, at);
  vec3 c = texture(plain, at).rgb;
  if (shaded.a > 0.5) {
    // Turf: down the ray to the ground, then ask the light.
    vec2 px = vec2(uv.x * 640.0, top + (1.0 - uv.y) * 360.0);
    float away = eye.y * lens.y / max(0.5, px.y - lens.x);
    vec3 world = vec3((px.x - 320.0) / lens.y * away * eye.w, 0.0, eye.z + away * eye.w);
    vec4 q = lightView * vec4(world, 1.0);
    vec3 s = q.xyz * 0.5 + 0.5;
    if (all(greaterThan(s, vec3(0.0))) && all(lessThan(s, vec3(1.0)))) c = mix(shaded.rgb, c, step(0.5, texture(shadows, vec3(s.xy, s.z - 0.0008))));
  }
  colour = vec4(c, 1.0);
}`;

/** The players, bats, stumps and ball. */
export const PEOPLE_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink; out vec4 colour;
${COMMON}${PRINT}
uniform highp sampler2DShadow shadows; uniform mat4 lightView; uniform float hatch;
void main() {
  int paint = int(ink.w + 0.5);
  if (paint == PAINT_hatched && mod(gl_FragCoord.x + gl_FragCoord.y, hatch) < hatch * 0.45) discard;
  vec3 lit, shaded;
  tones(paint, ink.rgb, world, lit, shaded);
  vec3 n = normalize(normal);
  float on = step(0.05, dot(n, light));
  if (on > 0.5) {
    vec3 q = (lightView * vec4(world + n * 0.035, 1.0)).xyz * 0.5 + 0.5;
    if (all(greaterThan(q, vec3(0.0))) && all(lessThan(q, vec3(1.0)))) on = step(0.5, texture(shadows, vec3(q.xy, q.z - 0.0008)));
  }
  colour = vec4(on > 0.5 ? lit : shaded, 1.0);
}`;

/** The paper, made once: how far the ink's edge wanders (rg), where it misses (b) and the drag of the press (a). */
export const PAPER_FRAGMENT = `
in vec2 uv; out vec4 colour;
${COMMON}
uniform vec2 size;
void main() {
  vec2 px = uv * size * (1280.0 / size.x);
  float grain = noise(px * 0.9) * 0.6 + noise(px * 0.35 + 9.0) * 0.4;
  colour = vec4(noise(px * 0.11), noise(px * 0.11 + 40.0), smoothstep(0.70, 0.95, grain), noise(px * vec2(0.02, 0.6)));
}`;

/** The print pulled: edges that wander a hair, four samples to smooth them, and the paper showing through. */
export const PULL_FRAGMENT = `
in vec2 uv; out vec4 colour; uniform sampler2D src, sheet; uniform vec2 size; uniform vec3 paper;
void main() {
  vec4 g = texture(sheet, uv);
  vec2 wander = (g.rg - 0.5) * 1.1;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) c += texture(src, uv + (wander + vec2(i & 1, i >> 1) * 0.7 - 0.35) / size).rgb;
  c = mix(c * 0.25, paper, g.b * 0.3) * (0.965 + 0.07 * g.a);
  colour = vec4(c, 1.0);
}`;

/** Nothing but depth, for the shadow map. */
export const DEPTH_FRAGMENT = `void main() {}`;
