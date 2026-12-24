import { COMMON, PRINT, SHADE, SURFACE, solidVertex } from "../poster/shaders.js";
import { PAINT } from "../poster/solids.js";

/**
 * The Y2K look: the poster's scenery and players (render/poster/) drawn as a 1990s console did. Every corner jumps
 * to the nearest pixel, light is worked out at the corners and smeared between them, textures are a few big texels
 * stretched flat across each triangle, haze hides the distance, and the colours are 15-bit, dithered.
 * Only what differs from the poster's shaders is here; poster.js uses the rest as they are.
 */

/** `weave`: the texture's place, times w, so the divide in the fragment undoes the perspective (that console had none). */
const RAW_OUT = `out float glow; out vec3 weave; uniform vec2 snap; uniform vec3 light;`;
const RAW_END = `
  glow = dot(normalize(normal), light);
  vec2 place = kind == 1 ? vec2(corner.y * endA.w * wide.w, step(0.0, corner.x) * length(endB.xyz - endA.xyz) + corner.w * endA.w) : vec2(0);
  weave = vec3(place * gl_Position.w, gl_Position.w);
  // Not the turf: it's one sheet, so a far corner moved half a pixel would lift the near end over the players' boots.
  if (snap.x > 0.0 && gl_Position.w > 0.0 && int(ink.w + 0.5) != ${PAINT.turf}) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snap + 0.5) / snap * gl_Position.w;
`;
export const SOLID_VERTEX = solidVertex(RAW_OUT, RAW_END);

/** Texels on what's built and what grows, and the haze. Needs world and eye. */
const RAW = `
in float glow; in vec3 weave;
// How much lighter or darker the texel here is: grit all over, courses in brickwork, boards and joints elsewhere.
float texel(int paint, vec3 at, vec3 n, bool turf) {
  vec2 t = abs(n.y) > 0.7 ? at.xz : vec2(abs(n.x) > abs(n.z) ? at.z : at.x, at.y);
  vec2 f = fwidth(t); float px = max(f.x, f.y);
  float fine = 1.0 - smoothstep(0.12, 0.5, px), broad = 1.0 - smoothstep(0.7, 3.0, px);
  float k = 1.0 + (hash(floor(t * 7.0)) - 0.5) * 0.3 * fine + (hash(floor(t * 1.4) + 3.0) - 0.5) * 0.16 * broad;
  if (turf) return k;
  if (paint == PAINT_leaf) return k * (hash(floor(t * 1.8) + 9.0) > 0.45 ? 1.14 : 0.74);
  if (paint == PAINT_brick || paint == PAINT_stone) {
    float row = floor(t.y * 2.0);
    vec2 b = fract(vec2(t.x * 0.8 + mod(row, 2.0) * 0.5, t.y * 2.0));
    if (b.y < 0.16 || b.x < 0.08) k *= 1.0 - 0.3 * broad;
  } else if (paint == PAINT_paper && fract(t.x * 0.5) < 0.08) k *= 1.0 - 0.22 * broad;
  return k;
}
// (From the high TV camera there's none: everything's a long way off.)
vec3 hazed(vec3 c, vec3 at) {
  float d = length(at - eye);
  return eye.y > 100.0 ? c : mix(c, mix(inks[INK_rays], inks[INK_sky], 0.25), 0.72 * smoothstep(70.0, 330.0, d));
}`;

const LIT = `
  vec3 lit, shaded, n = facing(normal); int paint = int(ink.w + 0.5);
  bool turf = surface(paint, ink.rgb, world, sqrt(max(0.0, 1.0 - n.y * n.y)), lit, shaded);
  float k = texel(paint, world, n, turf);
  float sun = inLight(ground, groundView, world + n * 0.3) ? smoothstep(-0.1, 0.75, dot(n, light)) : 0.0;
  // Flat ground is as light as it gets, however low the sun.
  if (turf) sun = sun > 0.0 ? 1.0 : 0.0;`;

export const SCENERY_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink;
layout(location = 0) out vec4 plain; layout(location = 1) out vec4 inShadow;
${COMMON}${PRINT}${SHADE}${SURFACE}${RAW}
void main() {${LIT}
  plain = vec4(hazed(mix(shaded, lit, sun) * k, world), 1.0);
  inShadow = vec4(turf ? hazed(mix(shaded, lit, 0.25) * k, world) : plain.rgb, turf ? 1.0 : 0.0);
}`;

export const MOVING_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink; out vec4 colour; uniform float cutaway;
${COMMON}${PRINT}${SHADE}${SURFACE}${RAW}
void main() {
  if (cutaway > 0.0 && world.y > 0.05 && length(world.xz - vec2(0.0, 10.06)) > cutaway) {
    vec3 d = world - eye; vec2 lands = (eye + d * (eye.y / -d.y)).xz;
    if (d.y < 0.0 && length(lands - vec2(0.0, 10.06)) < cutaway) discard;
  }${LIT}
  if (turf && !inLight(shadows, lightView, world)) sun = 0.25;
  colour = vec4(hazed(mix(shaded, lit, sun) * k, world), 1.0);
}`;

/** The players: lit at their corners, with a cloth's few texels stretched over them. */
export const PEOPLE_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink; out vec4 colour;
${COMMON}${PRINT}${SHADE}${RAW}
uniform float hatch, push;
void main() {
  int paint = int(ink.w + 0.5);
  if (paint == PAINT_hatched && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;
  vec3 lit, shaded;
  tones(paint, ink.rgb, world, lit, shaded);
  vec2 at = weave.xy / weave.z;
  float k = paint == PAINT_bright ? 1.0 : 1.0 + (hash(floor(at * 28.0) + floor(ink.rg * 40.0)) - 0.5) * 0.22;
  float sun = smoothstep(-0.55, 0.85, glow) * (inLight(ground, groundView, world + normalize(normal) * 0.3) ? 1.0 : 0.3);
  colour = vec4(hazed(mix(shaded, lit * 1.08, sun) * k, world), 1.0);
}`;

/** The sky: a gradient, with clouds and a sun from one small texture's worth of texels. */
export const SKY_FRAGMENT = `
in vec2 uv; layout(location = 0) out vec4 plain; layout(location = 1) out vec4 inShadow;
${COMMON}
uniform vec3 lens, right, up, forward; uniform vec2 span; uniform float cloudy, stars, way;
void main() {
  vec2 px = vec2(uv.x * 640.0, span.x + (1.0 - uv.y) * span.y);
  vec3 d = right * (px.x - lens.y) / lens.x + up * (lens.z - px.y) / lens.x + forward;
  d.xz *= way;
  vec2 s = vec2(atan(d.x, d.z), d.y / length(d.xz));
  vec3 c = mix(inks[INK_rays], inks[INK_sky], smoothstep(0.0, 0.42, s.y));
  float far = length(s - vec2(-0.225, 0.13));
  c = mix(c, inks[INK_halo], 0.75 * smoothstep(0.26, 0.03, far));
  vec2 t = floor(s * 90.0) / 90.0;
  if (stars > 0.0 && hash(floor(s * 130.0)) > 0.992) c = inks[INK_paper];
  if (far < 0.045) c = inks[INK_sun];
  // Round a circle, so the clouds join up behind you.
  vec2 q = vec2(cos(t.x), sin(t.x)) * 7.0;
  float puff = noise(q + vec2(t.y * 26.0, 3.0)) * 0.55 + noise(q * 2.6 + vec2(9.0, t.y * 60.0)) * 0.3 + noise(q * 6.0 + t.y * 110.0) * 0.15;
  float cloud = smoothstep(0.52 - cloudy, 0.72 - cloudy, puff) * smoothstep(0.02, 0.1, s.y);
  c = mix(c, mix(inks[INK_cloud] * 0.82, inks[INK_cloud], smoothstep(0.55, 0.8, puff)), cloud * 0.85);
  plain = vec4(c, 1.0); inShadow = vec4(c, 0.0);
}`;

/** The picture as the console sent it out: 32 steps a colour, dithered in fours. Rain falls in short grey lines. */
export const PULL_FRAGMENT = `
in vec2 uv; out vec4 colour; uniform sampler2D src; uniform vec2 size; uniform float wet;
float bayer(ivec2 p) {
  int x = p.x & 3, y = p.y & 3, a = x ^ y;
  return float(((a & 1) << 3) | ((y & 1) << 2) | (a & 2) | ((y & 2) >> 1)) / 16.0;
}
void main() {
  vec3 c = texture(src, uv).rgb;
  vec2 px = floor(uv * size);
  if (wet > 0.0) {
    float col = floor(px.x + px.y * 0.2);
    float h = fract(sin(col * 91.7) * 4375.85);
    if (h > 0.72 && fract((px.y - wet * (260.0 + h * 90.0)) / 70.0 * -1.0 + h * 17.0) < 0.09) c = mix(c, vec3(0.75, 0.82, 0.9), 0.5);
  }
  colour = vec4(floor(clamp(c, 0.0, 1.0) * 31.0 + bayer(ivec2(px))) / 31.0, 1.0);
}`;
