import { MOST_CRACKS } from "../../sim/pitch-traits.js";
import { CIRCLE } from "../venue/venue-field.js";
import { INKS } from "./inks.js";
import { CAPSULE_TEXELS, PAINT, SHAPES_ACROSS } from "./solids.js";

/** The poster's shaders. Every surface is printed flat: one ink in the light, another in the shade. */

const define = (prefix, names) => names.map(([name, i]) => `#define ${prefix}_${name} ${i}`).join("\n");
export const COMMON_NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
export const COMMON = `
${define("INK", [...new Map(INKS.map((name, i) => [name, i]).reverse())])}
${define("PAINT", Object.entries(PAINT))}
uniform vec3 inks[${INKS.length}];${COMMON_NOISE}`;

/** Solid shapes: flat faces (kind 0) and capsules (kind 1). `turned` -1 swaps the ground's ends. */
export const SOLID_VERTEX = `
layout(location = 0) in vec3 at; layout(location = 1) in vec3 faces; layout(location = 2) in vec4 faceInk;
layout(location = 3) in vec4 endA; layout(location = 4) in vec4 endB; layout(location = 5) in vec4 capInk; layout(location = 6) in vec4 wide;
layout(location = 7) in vec4 corner; layout(location = 8) in vec4 fused;
uniform mat4 view; uniform int kind; uniform float turned; uniform int melting; uniform highp sampler2D shapes; uniform vec3 eye;
vec4 part(int i, int k) { int at = i * ${CAPSULE_TEXELS} + k; return texelFetch(shapes, ivec2(at % ${SHAPES_ACROSS}, at / ${SHAPES_ACROSS}), 0); }
// How far p is from the capsule i's surface (w), and the way out of it.
vec4 from(int i, vec3 p) {
  vec4 a = part(i, 0), b = part(i, 1), w = part(i, 3);
  vec3 along = b.xyz - a.xyz; float ll = max(dot(along, along), 1e-8);
  vec3 side = w.xyz - along * dot(w.xyz, along) / ll;
  float s = length(side); side = s > 1e-3 ? side / s : vec3(0);
  float k = clamp(dot(p - a.xyz, along) / ll, 0.0, 1.0);
  vec3 q = p - a.xyz - along * k;
  q -= side * dot(q, side) * (1.0 - 1.0 / w.w);
  float d = length(q);
  vec3 n = d > 1e-5 ? q / d : vec3(0, 1, 0);
  n -= side * dot(n, side) * (1.0 - 1.0 / w.w);
  float g = max(length(n), 0.3);
  return vec4(n / g, (d - mix(a.w, b.w, k)) / g);
}
out vec3 world; out vec3 normal; flat out vec4 ink; out vec3 on; flat out float long_;
void main() {
  on = vec3(0); long_ = 0.0;
  if (kind == 0) { world = at; normal = faces; ink = faceInk; }
  else {
    vec3 along = endB.xyz - endA.xyz; float l = length(along);
    vec3 axis = l > 1e-4 ? along / l : vec3(0, 1, 0);
    vec3 side = wide.xyz - axis * dot(wide.xyz, axis);
    if (dot(side, side) < 1e-3) side = abs(axis.x) < 0.8 ? cross(axis, vec3(1, 0, 0)) : cross(axis, vec3(0, 0, 1));
    side = normalize(side);
    vec3 deep = cross(side, axis);
    float far = corner.x * 0.5 + 0.5;
    // A hem is cut off nearly square: at the far end (2), or the near one (1).
    float blunt = (fused.w == 2.0 && corner.x > 0.99) || (fused.w == 1.0 && corner.x < -0.99) ? 0.2 : 1.0;
    vec3 out_ = side * corner.y * wide.w + deep * corner.z + axis * corner.w * blunt;
    world = mix(endA.xyz, endB.xyz, far) + out_ * mix(endA.w, endB.w, far);
    normal = side * corner.y / wide.w + deep * corner.z + axis * corner.w;
    ink = capInk;
    // Parts of one garment or limb melt into each other: every corner goes out to the skin they'd share, in two
    // steps (one overshoots where shapes lie deep in each other, though it does for a shadow). A hem keeps its cut end, so it takes one.
    int first = int(fused.x + 0.5), last = first + int(fused.y + 0.5);
    for (int step_ = 0; step_ < (blunt < 1.0 ? 1 : melting) && last > first; step_++) {
      vec3 n = vec3(0); float all_ = 0.0;
      for (int i = first; i < last; i++) {
        vec4 o = i == gl_InstanceID && step_ == 0 ? vec4(normalize(normal), 0.0) : from(i, world);
        float e = exp(clamp(-o.w / fused.z, -40.0, 40.0));
        n += o.xyz * e; all_ += e;
      }
      if (step_ == 0 && all_ < 1.001) break;
      normal = normalize(n + 1e-6); world += normal * fused.z * log(all_);
    }
    // Where on the part this is, for what's painted on it: once it's melted, so two that share a skin agree.
    vec3 from_ = world - endA.xyz;
    on = vec3(dot(from_, side), dot(from_, deep), dot(from_, axis)); long_ = l;
  }
  world = vec3(world.x * turned, world.y, 10.06 + (world.z - 10.06) * turned);
  normal.xz *= turned;
  gl_Position = view * vec4(world, 1.0);
  // The body of a shirt (1 or 3) counts as a little nearer than it is, so the seat of his trousers never shows through it.
  if (kind == 1 && (fused.w == 1.0 || fused.w == 3.0)) {
    vec4 nearer = view * vec4(world + normalize(eye - world) * 0.045, 1.0);
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
  }
}`;

export const PRINT = `
uniform vec3 light; uniform float soft, lampsLit, farFrom;
// What a surface looks like in the light (x) and out of it.
void tones(int paint, vec3 own, vec3 at, out vec3 lit, out vec3 shaded) {
  if (paint == PAINT_kit || paint >= PAINT_shirt) { lit = own * inks[INK_tint]; shaded = mix(own * 0.62, inks[INK_shade], 0.42); }
  else if (paint == PAINT_paper) { lit = inks[INK_paper]; shaded = inks[INK_cool]; }
  else if (paint == PAINT_wood) { lit = inks[INK_wood]; shaded = inks[INK_rust]; }
  else if (paint == PAINT_leaf) {
    bool far = length(at.xz - vec2(0.0, 10.0)) > farFrom;
    lit = far ? inks[INK_far] : inks[INK_leaf]; shaded = far ? inks[INK_farShade] : inks[INK_pine]; }
  else if (paint == PAINT_brick) { lit = inks[INK_brick]; shaded = inks[INK_navy]; }
  else if (paint == PAINT_lamp) { lit = mix(inks[INK_cool], vec3(1.0, 0.98, 0.84), lampsLit); shaded = lit; }
  else if (paint == PAINT_shadow) { lit = inks[INK_turfShade]; shaded = lit; }
  else if (paint == PAINT_dark) { lit = inks[INK_dark]; shaded = lit; }
  else if (paint == PAINT_window) { lit = mix(inks[INK_dark], mix(inks[INK_wood], inks[INK_paper], 0.35), lampsLit * own.x); shaded = lit; }
  else if (paint == PAINT_stone) { lit = inks[INK_stone]; shaded = inks[INK_stoneShade]; }
  else if (paint == PAINT_hill) {
    // Which side's in the shade, where the snow starts, how pale: poster-landmarks.js ridge.
    float edge = own.y * 400.0 + (noise(vec2(atan(at.x, at.z) * 60.0, 1.0)) - 0.5) * 26.0;
    bool snow = own.y > 0.0 && at.y > edge;
    lit = own.x > 0.5 ? (snow ? inks[INK_cool] : inks[INK_hillShade]) : (snow ? inks[INK_paper] : inks[INK_hill]);
    lit = mix(lit, inks[INK_sky], own.z * 0.38 + 0.06); shaded = lit; }
  else { lit = own; shaded = own; }
  // Under cloud the two tones close up.
  shaded = mix(shaded, lit, soft * 0.6);
}`;

/** Shadows: the players' map, close round the play, and the whole ground's (stands, trees, floodlights). */
export const SHADE = `
uniform highp sampler2DShadow shadows, ground; uniform mat4 lightView, groundView; uniform vec3 eye;
bool inLight(highp sampler2DShadow map, mat4 view, vec3 at) {
  vec3 q = (view * vec4(at, 1.0)).xyz * 0.5 + 0.5;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return true;
  return texture(map, vec3(q.xy, q.z - 0.0008)) > 0.5;
}
// The side of a surface we're looking at.
vec3 facing(vec3 n) { n = normalize(n); return dot(n, eye - world) < 0.0 ? -n : n; }`;

/** What a point is in the light and out of it, turf and all: `turf` is true on the ground. */
export const SURFACE = `
#define CIRCLE ${CIRCLE.toFixed(2)}
uniform vec4 rough[6]; uniform float roughness[6]; uniform float covered;
// The strip: its grass, crumbling, damp and wear; its real cracks (x, lean, from, to); and how fine-crazed it is.
uniform vec4 strip; uniform vec4 crackLines[${MOST_CRACKS * 2}]; uniform float craze;
// A painted line at distance d from its middle, w either side: never thinner than the picture can show.
float line(float d, float w, float px) { float e = max(w, px * 0.6); return 1.0 - smoothstep(e - px * 0.5, e + px * 0.5, abs(d)); }
uniform vec4 shore; uniform float paved;
// A row of nets: how far apart, and how many each side of the middle one (none: all 0).
uniform vec3 lanes;
// A slope of seats: rows by height, people in most of them, stairways up through. Too small to see, they blend.
vec3 crowd(vec3 seat, vec3 at, float climb) {
  vec2 q = at.xz - vec2(0.0, 10.06);
  float along = atan(q.x, q.y) * 88.0;
  float rise = max(0.2, climb) * 1.05;
  vec2 grid = vec2(along / 1.0, at.y / rise);
  // Across the seam behind the map's back the angle jumps: use how fast the point itself moves.
  vec2 fine = vec2(length(fwidth(q)) * 88.0 / max(1.0, length(q)), fwidth(at.y) / rise);
  float seen = 1.0 - smoothstep(0.3, 0.62, max(fine.x, fine.y));
  vec3 mean = mix(seat, mix(inks[INK_paper], inks[INK_brick], 0.35), 0.38 + 0.2 * (noise(vec2(along * 0.14, at.y * 0.4)) - 0.5));
  float row = floor(grid.y); vec2 cell = vec2(floor(grid.x + hash(vec2(row, 3.0))), row);
  vec2 f = vec2(fract(grid.x + hash(vec2(row, 3.0))), fract(grid.y));
  vec3 c = f.y > 0.86 ? seat * 0.72 : seat;
  if (hash(cell + 1.7) < 0.84) {
    float shirt = hash(cell + 9.1);
    vec3 cloth = shirt < 0.4 ? inks[INK_paper] : shirt < 0.58 ? inks[INK_brick] : shirt < 0.74 ? inks[INK_wood] : shirt < 0.88 ? inks[INK_cool] : inks[INK_navy];
    if (abs(f.x - 0.5) < 0.36 && f.y < 0.56) c = cloth;
    if (length((f - vec2(0.5, 0.7)) * vec2(1.0, 0.85)) < 0.19) c = mix(vec3(0.72, 0.5, 0.38), inks[INK_rust], 0.25);
  }
  c = mix(mean, c, seen);
  if (abs(mod(along, 15.0) - 7.5) < 0.65) c = mix(inks[INK_cool], inks[INK_paper], 0.4);
  return c;
}
// The beach and the sea, out along the shore's bearing: false inland.
bool seaside(vec2 q, float pr, inout vec3 lit, inout vec3 shaded) {
  float along = dot(q, shore.xy);
  if (shore.w <= 0.0 || along < shore.z - 2.0) return false;
  float across = q.x * shore.y - q.y * shore.x;
  float edge = shore.w + sin(across / 11.0) * 1.6 + sin(across / 4.3 + 1.0) * 0.5;
  if (along < shore.z + sin(across / 17.0 + 2.0) * 1.2) return false;
  float deep = along - edge;
  if (deep < 0.0) { lit = deep > -1.8 ? inks[INK_pitchShade] : inks[INK_sand]; lit = mix(lit, inks[INK_sand], 0.55); shaded = mix(lit, inks[INK_shade], 0.4); return true; }
  // Bands of ink, darker as it deepens, a line of foam and broken bars of light.
  float band = floor(clamp(log2(1.0 + deep / 9.0), 0.0, 5.0));
  lit = mix(mix(inks[INK_sea], inks[INK_paper], 0.22), mix(inks[INK_sea], inks[INK_navy], 0.24), band / 5.0);
  float scale = max(1.6, deep * 0.07);
  float bar = noise(vec2(across / (scale * 5.0), floor(deep / scale) * 7.3 + band * 31.0));
  if (bar > 0.7 && fract(deep / scale) < 0.4) lit = inks[INK_glint];
  float foam = deep < 1.1 ? 1.0 : line(deep - 5.5 - sin(across / 9.0) * 1.4, 0.35, pr) * step(0.4, noise(vec2(across * 0.09, 3.0)));
  lit = mix(lit, inks[INK_paper], foam);
  shaded = mix(lit, inks[INK_shade], 0.3);
  return true;
}
bool surface(int paint, vec3 own, vec3 at, float climb, out vec3 lit, out vec3 shaded) {
  if (paint == PAINT_seats) {
    vec3 c = crowd(own, at, climb);
    lit = c * inks[INK_tint]; shaded = mix(mix(c * 0.62, inks[INK_shade], 0.5), lit, soft * 0.6); return false; }
  if (paint != PAINT_turf) { tones(paint, own, at, lit, shaded); return false; }
  vec2 p = at.xz; vec2 q = abs(p - vec2(0.0, 10.06));
  vec2 px = fwidth(p); float r = length(p - vec2(0.0, 10.06)); float pr = max(px.x, px.y);
  shaded = inks[INK_turfShade];
  lit = mod(floor((p.x + 1.8) / 3.6), 2.0) < 0.5 ? inks[INK_grass] : inks[INK_stripe];
  float paper = 0.0;
  // In the nets every lane has a pitch, and there's no rope or circle.
  bool nets = lanes.x > 0.0;
  if (nets) q.x = abs(p.x - lanes.x * clamp(floor(p.x / lanes.x + 0.5), -lanes.y, lanes.z));
  if (!nets && r > 66.0) lit = mix(inks[INK_stripe], inks[INK_turfShade], 0.35);
  if (r > 72.0) {
    if (paved > 0.5) { lit = inks[INK_pave]; shaded = mix(inks[INK_pave], inks[INK_shade], 0.45); }
    if (seaside(p - vec2(0.0, 10.06), pr, lit, shaded)) return true;
  }
  if (q.x < 1.53 && q.y < 11.3) {
    lit = inks[INK_pitch]; shaded = inks[INK_pitchShade];
    // Grass left on it, in tufts and patches; and damp, a darker stain that dries from the edges in.
    float tuft = noise(p * vec2(5.0, 1.6) + 11.0) * 0.65 + noise(p * vec2(31.0, 11.0)) * 0.35;
    lit = mix(lit, inks[INK_grass], 0.55 * strip.x * smoothstep(0.62 - 0.3 * strip.x, 0.78 - 0.3 * strip.x, tuft));
    lit *= 1.0 - 0.2 * strip.z * smoothstep(0.25, 0.55, noise(p * vec2(1.1, 0.5) + 5.0) + 0.35 * strip.z);
    // Worn ends, footmarks and cracks, in one more ink; from far off, too fine to print.
    float near = 1.0 - smoothstep(0.03, 0.12, pr);
    float worn = (nets ? 0.4 : 0.16) * smoothstep(1.4, 0.4, abs(q.y - 8.2)) * step(q.x, 0.8);
    // A net's pitch is used day after day: bare on a length too.
    if (nets) worn += 0.3 * smoothstep(2.6, 0.6, abs(p.y - 5.6)) * smoothstep(1.0, 0.4, q.x);
    for (int i = 0; i < 6; i++) if (p.x > rough[i].x && p.x < rough[i].y && p.y > rough[i].z && p.y < rough[i].w) worn += roughness[i] * 0.5;
    // A crumbling top flakes where the balls land, more as it wears.
    worn += strip.y * (0.12 + 0.6 * strip.w) + 0.4 * strip.y * smoothstep(3.4, 0.8, abs(q.y - 5.2)) * smoothstep(1.4, 0.5, q.x);
    float fleck = noise(p * vec2(26.0, 9.0)) * 0.6 + noise(p * vec2(9.0, 4.0) + 7.0) * 0.4;
    if (fleck < 0.2 + worn * 0.75) lit = mix(lit, inks[INK_worn], near);
    float crack = abs(noise(p * vec2(2.4, 0.9) + 3.0) - 0.5);
    if (crack < craze * (0.008 + 0.006 * noise(p * 6.0))) lit = mix(lit, shaded, 0.4 * near);
    // The cracks that matter: dark, ragged, tapering to nothing, wider as it wears.
    for (int i = 0; i < ${MOST_CRACKS * 2}; i++) {
      vec4 c = crackLines[i];
      if (p.y <= c.z || p.y >= c.w) continue;
      float k = (p.y - c.z) / (c.w - c.z);
      float x = c.x + c.y * (p.y - 0.5 * (c.z + c.w)) + (noise(vec2(p.y * 4.5, float(i) * 9.0)) - 0.5) * 0.08 + (noise(vec2(p.y * 19.0, float(i) * 5.0)) - 0.5) * 0.02;
      float wide = (0.009 + 0.012 * strip.w) * min(1.0, 5.0 * min(k, 1.0 - k));
      float d = abs(p.x - x);
      lit = mix(lit, inks[INK_worn], 0.7 * (1.0 - smoothstep(wide, wide * 3.0 + px.x, d)));
      lit = mix(lit, mix(inks[INK_pitchShade], inks[INK_dark], 0.2), line(d, wide, px.x));
    }
  }
  // The creases, the fielding circle and the rope.
  float w = 0.03;
  if (q.x < 1.83) paper = max(paper, line(q.y - 8.84, w, px.y));
  if (q.x < 1.32) paper = max(paper, line(q.y - 10.06, w, px.y));
  if (q.y > 8.84 && q.y < 11.28) paper = max(paper, line(q.x - 1.32, w, px.x));
  if (!nets) paper = max(paper, max(0.55 * line(length(vec2(q.x, max(q.y - 10.06, 0.0))) - CIRCLE, 0.05, pr), line(r - 66.17, 0.17, pr)));
  lit = mix(lit, inks[INK_paper], paper); shaded = mix(shaded, inks[INK_cool], paper);
  if (covered > 0.0 && q.x < 1.9 && q.y < 11.7) {
    // The covers: pale sheets side by side, their seams and hems in shadow.
    float seam = max(line(abs(mod(p.y, 3.2) - 1.6), 0.07, px.y), max(line(q.x - 1.86, 0.05, px.x), line(q.y - 11.64, 0.05, px.y)));
    lit = mix(mix(inks[INK_cool], inks[INK_paper], 0.35), inks[INK_stoneShade], seam); shaded = mix(lit, inks[INK_shade], 0.3); }
  shaded = mix(shaded, lit, soft * 0.6);
  return true;
}`;

/** The scenery, printed once into two sheets: as it is, and as the turf looks where someone's shadow falls. */
export const SCENERY_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink;
layout(location = 0) out vec4 plain; layout(location = 1) out vec4 inShadow;
${COMMON}${PRINT}${SHADE}${SURFACE}
void main() {
  vec3 lit, shaded, n = facing(normal);
  bool turf = surface(int(ink.w + 0.5), ink.rgb, world, sqrt(max(0.0, 1.0 - n.y * n.y)), lit, shaded);
  bool on = dot(n, light) > 0.08 && inLight(ground, groundView, world + n * 0.3);
  plain = vec4(on ? lit : shaded, 1.0); inShadow = vec4(turf ? shaded : plain.rgb, turf ? 1.0 : 0.0);
}`;

/** The scenery for a moving camera, printed afresh each frame with everyone's shadows. */
export const MOVING_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink; out vec4 colour; uniform float cutaway;
${COMMON}${PRINT}${SHADE}${SURFACE}
void main() {
  // From high up the near side of a stadium would hide the field: it's cut away where the ground behind it is grass.
  if (cutaway > 0.0 && world.y > 0.05 && length(world.xz - vec2(0.0, 10.06)) > cutaway) {
    vec3 d = world - eye; vec2 lands = (eye + d * (eye.y / -d.y)).xz;
    if (d.y < 0.0 && length(lands - vec2(0.0, 10.06)) < cutaway) discard;
  }
  vec3 lit, shaded, n = facing(normal);
  bool turf = surface(int(ink.w + 0.5), ink.rgb, world, sqrt(max(0.0, 1.0 - n.y * n.y)), lit, shaded);
  bool on = dot(n, light) > 0.08 && inLight(ground, groundView, world + n * 0.3);
  if (on && turf) on = inLight(shadows, lightView, world);
  colour = vec4(on ? lit : shaded, 1.0);
}`;

/**
 * The sky, printed under the scenery: a great flat sun with rays, and long bars of cloud, fixed in the world.
 * `span`: the frame's rows shown; `lens`: focal length and centre (px); `way`: which end the sun's over.
 */
export const SKY_FRAGMENT = `
in vec2 uv; layout(location = 0) out vec4 plain; layout(location = 1) out vec4 inShadow;
${COMMON}
uniform vec3 lens, right, up, forward; uniform vec2 span; uniform float cloudy, stars, way, wide;
void main() {
  vec2 px = vec2(320.0 + (uv.x - 0.5) * wide, span.x + (1.0 - uv.y) * span.y);
  vec3 d = right * (px.x - lens.y) / lens.x + up * (lens.z - px.y) / lens.x + forward;
  d.xz *= way;
  float round = atan(d.x, d.z);
  vec2 s = vec2(round, d.y / length(d.xz));
  vec3 c = inks[INK_sky];
  vec2 off = s - vec2(-0.225, 0.1);
  float far = length(off);
  if (fract(atan(off.y, off.x) * 22.0 / 6.2831853 + 0.25) > 0.5) c = inks[INK_rays];
  if (stars > 0.0 && far > 0.2) { vec2 grid = s * 66.0; vec2 cell = floor(grid); vec2 at = cell + 0.2 + 0.6 * vec2(hash(cell), hash(cell + 5.0));
    if (hash(cell + 11.0) > 0.86 && length(grid - at) < 0.1) c = mix(c, inks[INK_paper], stars); }
  if (far < 0.135) c = inks[INK_halo];
  if (far < 0.098) c = inks[INK_sun];
  float row = s.y * 34.0;
  // Noise round a circle, so the bars join up behind you.
  float bar = noise(vec2(cos(round), sin(round)) * 5.0 + floor(row) * vec2(9.0, 5.0) + 40.0);
  if (s.y > 0.03 && bar + cloudy > 0.66 + 0.25 * abs(fract(row) - 0.5) * 2.0) c = inks[INK_cloud];
  plain = vec4(c, 1.0); inShadow = vec4(c, 0.0);
}`;

/** Each frame: the printed scenery laid down, with the players' shadows on the turf. `slide`: the tilt. */
export const LAY_FRAGMENT = `
in vec2 uv; out vec4 colour;
uniform sampler2D plain, inShadow, depths; uniform highp sampler2DShadow shadows;
uniform vec2 slide; uniform vec4 lens; uniform vec4 eye; uniform mat4 lightView; uniform float top, wide;
void main() {
  vec2 at = vec2(uv.x, uv.y * slide.x + slide.y);
  gl_FragDepth = texture(depths, at).r;
  vec4 shaded = texture(inShadow, at);
  vec3 c = texture(plain, at).rgb;
  if (shaded.a > 0.5) {
    // Turf: down the ray to the ground, then ask the light.
    vec2 px = vec2(320.0 + (uv.x - 0.5) * wide, top + (1.0 - uv.y) * 360.0);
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
${COMMON}${PRINT}${SHADE}
uniform float hatch, push;
void main() {
  int paint = int(ink.w + 0.5);
  if (paint == PAINT_hatched && mod(gl_FragCoord.x + gl_FragCoord.y, hatch) < hatch * 0.45) discard;
  vec3 lit, shaded;
  tones(paint, ink.rgb, world, lit, shaded);
  vec3 n = normalize(normal);
  bool on = dot(n, light) > 0.05 && inLight(shadows, lightView, world + n * push) && inLight(ground, groundView, world + n * 0.3);
  colour = vec4(on ? lit : shaded, 1.0);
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
in vec2 uv; out vec4 colour; uniform sampler2D src, sheet; uniform vec2 size; uniform vec3 paper; uniform float wet;
// Rain at time t: slanting cuts through the ink, down to the paper.
float rain(vec2 px, float t) {
  float cut = 0.0;
  for (int i = 0; i < 2; i++) {
    float wide = i == 0 ? 17.0 : 11.0;
    float across = px.x + px.y * 0.24 + float(i) * 5.0;
    float col = floor(across / wide);
    float h = fract(sin(col * 127.1 + float(i) * 31.7) * 43758.5453);
    float fall = fract((px.y + t * (420.0 + h * 160.0)) / 190.0 + h * 7.0);
    float len = i == 0 ? 0.15 : 0.09;
    if (abs(fract(across / wide) - 0.2 - h * 0.6) * wide < (i == 0 ? 0.62 : 0.42) && fall < len) cut = i == 0 ? 0.75 : 0.5;
  }
  return cut;
}
void main() {
  vec4 g = texture(sheet, uv);
  vec2 wander = (g.rg - 0.5) * 1.1;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) c += texture(src, uv + (wander + vec2(i & 1, i >> 1) * 0.7 - 0.35) / size).rgb;
  c = mix(c * 0.25, paper, g.b * 0.3) * (0.965 + 0.07 * g.a);
  if (wet > 0.0) c = mix(c, paper, rain(uv * vec2(360.0 * size.x / size.y, 360.0), wet));
  colour = vec4(c, 1.0);
}`;

/** Marks drawn flat on the ground (poster.js layMarks). */
export const MARKS_FRAGMENT = `
in vec2 uv; out vec4 colour; uniform sampler2D src;
void main() { colour = texture(src, uv); }`;

/** Nothing but depth, for the shadow map. */
export const DEPTH_FRAGMENT = `void main() {}`;
