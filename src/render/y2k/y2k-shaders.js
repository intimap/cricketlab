import { livelySeats } from "./y2k-crowd-shader.js";
import { CLOTH } from "./y2k-cloth.js";
import { FLARES, FLARE_VERTEX } from "./y2k-flares.js";
import { MODEL_SURFACE } from "./y2k-model-shader.js";
import { SIGN_SHADER } from "./y2k-signs.js";
import { COMMON, LAY_FRAGMENT as FLAT_LAY, PRINT, SHADE, SURFACE } from "../poster/shaders.js";

/**
 * The Y2K look: the poster's scenery and players (render/poster/) drawn as an early-2000s console did. Rounded models with
 * soft shading and a rim of sky light, blurred photograph-like textures, soft shadows, haze over the distance
 * and a glow round whatever's bright. Only what differs from the poster's shaders is here; poster.js uses the rest.
 */

/** A shadow with a soft edge: how much of the light gets to `at`, 0..1, from samples `spread` texels apart. */
const SOFT = `
float softly(highp sampler2DShadow map, mat4 view, vec3 at, float spread) {
  vec3 q = (view * vec4(at, 1.0)).xyz * 0.5 + 0.5;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
  float texel = spread / float(textureSize(map, 0).x), lit = 0.0;
  // The four corners: if they agree, that's the answer for all but the edges of a shadow.
  for (int i = 0; i < 4; i++) lit += texture(map, vec3(q.xy + (vec2(i & 1, i >> 1) * 2.0 - 1.0) * texel, q.z - 0.0012));
  if (lit < 0.01 || lit > 3.99) return lit / 4.0;
  for (int i = 0; i < 5; i++) lit += texture(map, vec3(q.xy + vec2(i % 2 * (i - 2), (1 - i % 2) * (i / 2 - 1)) * texel, q.z - 0.0012));
  return lit / 9.0;
}`;

/** Textures on what's built and what grows, and the haze. Needs world and eye. */
const CONSOLE = `
uniform int kind;
// How much lighter or darker the texture is here. Too small to see, it fades out.
float grain(int paint, vec3 at, vec3 n, bool turf) {
  vec2 t = abs(n.y) > 0.7 ? at.xz : vec2(abs(n.x) > abs(n.z) ? at.z : at.x, at.y);
  vec2 f = fwidth(t); float px = max(f.x, f.y);
  float fine = 1.0 - smoothstep(0.04, 0.22, px), broad = 1.0 - smoothstep(0.25, 1.6, px);
  if (turf) {
    // Blades close to, tufts further off, and patches of better and worse grass over the whole field; the pitch is rolled flat.
    bool strip = abs(t.x) < 1.53 && abs(t.y - 10.06) < 11.3;
    float blades = noise(t * vec2(46.0, 15.0)) * 0.6 + noise(t * vec2(19.0, 8.0) + 3.0) * 0.4;
#ifdef KEPT
    // Printed once a view, so there's time for each tuft: long blades lit along one side, bare specks between, and a rolled pitch's grain.
    vec2 b = strip ? t * vec2(70.0, 21.0) : t * vec2(88.0, 24.0) + noise(t * 7.0) * 2.0;
    float near = 1.0 - smoothstep(0.012, 0.06, px);
    blades += (noise(b) - noise(b + vec2(0.45, 0.2))) * (strip ? 0.5 : 1.1) * near;
    blades -= smoothstep(0.68, 0.9, noise(t * 23.0 + 8.0)) * (strip ? 0.35 : 0.22) * near;
    if (strip) blades += (noise(t * vec2(0.9, 4.0)) - 0.5) * 0.7 * broad;
#endif
    return 1.0 + (blades - 0.5) * (strip ? 0.16 : 0.42) * fine + (noise(t * 3.1 + 5.0) - 0.5) * (strip ? 0.08 : 0.12) * broad + (noise(t * 0.45) * 0.6 + noise(t * 0.12 + 4.0) * 0.4 - 0.5) * 0.22;
  }
  float k = 1.0 + (noise(t * 6.0) - 0.5) * 0.14 * fine + (noise(t * 0.7 + 3.0) - 0.5) * 0.16;
  if (paint == PAINT_leaf) return k * (0.78 + 0.44 * mix(0.5, noise(t * 1.6 + 9.0) * 0.6 + noise(t * 4.3) * 0.4, broad));
  if (paint == PAINT_brick || paint == PAINT_stone) {
    float row = floor(t.y * 2.4);
    vec2 b = abs(fract(vec2(t.x * 0.9 + mod(row, 2.0) * 0.5, t.y * 2.4)) - 0.5);
    k *= 1.0 - 0.24 * (1.0 - smoothstep(0.1, 0.5, px)) * smoothstep(0.38, 0.48, max(b.x + 0.04, b.y));
  }
  return k;
}
// (From the high TV camera there's none: everything's a long way off.)
vec3 hazed(vec3 c, vec3 at) {
  float d = length(at - eye);
  return eye.y > 100.0 ? c : mix(c, mix(inks[INK_rays], inks[INK_sky], 0.2), 0.62 * smoothstep(60.0, 380.0, d));
}`;

/** People in the seats show from further off than in the poster, or a stadium looks empty. */
const FULL_SEATS = livelySeats(SURFACE)
  .replace("smoothstep(0.3, 0.62,", "smoothstep(1.0, 2.6,")
  // The pitch's wear is a stain in it here, not flecks of another ink.
  .replace(
    "if (fleck < 0.2 + worn * 0.75) lit = mix(lit, inks[INK_worn], near);",
    "lit = mix(lit, inks[INK_worn], near * 0.6 * smoothstep(0.42, 0.12, fleck - worn * 0.75));",
  );

/** Leaves: ragged round the edge of each clump, and every one tipped its own way, so the light breaks up over them. */
const LEAVES = `
  if (kind == 1 && int(ink.w + 0.5) == PAINT_leaf) {
    vec3 to = eye - world; float px = length(to) * 0.0011;
    float ruffle = noise(world.xy * 1.9 + world.z * 1.3) * 0.6 + noise(world.zy * 4.1 + world.x * 2.3) * 0.4;
    float edge = abs(dot(normalize(normal), normalize(to)));
    if (edge < (ruffle - 0.18) * 0.95 * (1.0 - smoothstep(0.2, 0.9, px))) discard;
    n = normalize(n + (vec3(noise(world.yz * 2.6), noise(world.zx * 2.6 + 5.0), noise(world.xy * 2.6 + 9.0)) - 0.5) * 1.3);
  }`;

const LIT = `
  vec3 lit, shaded, n = facing(normal); int paint = int(ink.w + 0.5);
  bool turf = surface(paint, ink.rgb, world, sqrt(max(0.0, 1.0 - n.y * n.y)), lit, shaded);
${LEAVES}
  float k = grain(paint, world, n, turf);
  float open = softly(ground, groundView, world + n * 0.3, 1.0);
  // Flat ground is as light as it gets, however low the sun.
  float sun = open * (turf ? 1.0 : smoothstep(-0.15, 0.7, dot(n, light)));
  if (!turf) k *= 0.9 + 0.16 * n.y;
  if (turf && lampsLit > 0.0) {
    // Under lights the middle's brightest.
    k *= mix(1.22, 0.82, smoothstep(8.0, 70.0, length(world.xz - vec2(0.0, 10.06))));
  }
  // Under lights, nothing shines on the roofs over them or the outside walls.
  if (lampsLit > 0.0 && !turf && length(world.xz - vec2(0.0, 10.06)) > 74.0) k *= mix(1.0, 0.3, max(smoothstep(0.35, 0.8, n.y) * step(12.0, world.y), smoothstep(0.1, 0.6, dot(n.xz, normalize(world.xz - vec2(0.0, 10.06))))));
  if (paint == PAINT_sign) { lit = signAt(world) * mix(1.0, 1.15, lampsLit); shaded = lit * mix(0.72, 1.0, lampsLit); k = 1.0; }`;

export const SCENERY_FRAGMENT = `
#define KEPT
in vec3 world; in vec3 normal; flat in vec4 ink;
layout(location = 0) out vec4 plain; layout(location = 1) out vec4 inShadow;
${COMMON}${PRINT}${SHADE}${FULL_SEATS}${SOFT}${CONSOLE}${SIGN_SHADER}
void main() {${LIT}
  plain = vec4(hazed(mix(shaded, lit, sun) * k, world), 1.0);
  inShadow = vec4(turf ? hazed(mix(shaded, lit, 0.2) * k, world) : plain.rgb, turf ? 1.0 : 0.0);
}`;

export const MOVING_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink; out vec4 colour; uniform float cutaway;
${COMMON}${PRINT}${SHADE}${FULL_SEATS}${SOFT}${CONSOLE}${SIGN_SHADER}
void main() {
  if (cutaway > 0.0 && world.y > 0.05 && length(world.xz - vec2(0.0, 10.06)) > cutaway) {
    vec3 d = world - eye; vec2 lands = (eye + d * (eye.y / -d.y)).xz;
    if (d.y < 0.0 && length(lands - vec2(0.0, 10.06)) < cutaway) discard;
  }${LIT}
  if (turf) sun = min(sun, mix(0.2, 1.0, softly(shadows, lightView, world, 1.2)));
  colour = vec4(hazed(mix(shaded, lit, sun) * k, world), 1.0);
}`;

/** The players' shadows on the kept scenery, with soft edges. */
const HARD_EDGE = "step(0.5, texture(shadows, vec3(s.xy, s.z - 0.0008)))";
export const LAY_FRAGMENT = FLAT_LAY.replace("void main()", `${SOFT}\nvoid main()`).replace(
  HARD_EDGE,
  "softly(shadows, lightView, world, 1.6)",
);

/** The players: rounded by the light, a rim of sky down their edges, a little shine. */
export const PEOPLE_FRAGMENT = `
in vec3 world; in vec3 normal; flat in vec4 ink; out vec4 colour;
${COMMON}${PRINT}${SHADE}${SOFT}${CONSOLE}${CLOTH}
uniform float hatch, push;
void main() {
  int paint = int(ink.w + 0.5);
  if (paint == PAINT_hatched && mod(gl_FragCoord.x + gl_FragCoord.y, hatch) < hatch * 0.45) discard;
  vec3 lit, shaded;
  vec3 n = normalize(normal), own = paint >= PAINT_shirt ? painted(paint, ink.rgb, n) : ink.rgb;
  tones(paint, own, world, lit, shaded);
  if (paint == PAINT_bright || paint == PAINT_hatched || paint == PAINT_shadow) { colour = vec4(lit, 1.0); return; }
  vec3 to = normalize(eye - world);
  float open = inLight(ground, groundView, world + n * 0.3) ? softly(shadows, lightView, world + n * push, 1.0) : 0.0;
  float sun = smoothstep(-0.35, 0.9, dot(n, light)) * mix(0.25, 1.0, open);
  vec3 c = mix(shaded, lit * 1.06, sun) * (0.9 + 0.16 * n.y);
  float rim = pow(1.0 - max(0.0, dot(n, to)), 3.0);
  c += inks[INK_rays] * rim * 0.2 + inks[INK_tint] * pow(max(0.0, dot(n, normalize(light + to))), 24.0) * (paint == PAINT_shell ? 0.4 : paint >= PAINT_shirt && paint <= PAINT_shin ? 0.04 : 0.16) * open;
  colour = vec4(hazed(c, world), 1.0);
}`;

/** The players' models (y2k-models.js), lit the same way, with the shade their sheets hold in the hollows. */
export { CROWD_VERTEX } from "./y2k-crowd-shader.js";
export { MODEL_VERTEX } from "./y2k-model-shader.js";
export { CONTACT_VERTEX, CONTACT_FRAGMENT } from "./y2k-contacts.js";
export const MODEL_FRAGMENT = `
in vec3 world; in vec3 normal; out vec4 colour; uniform float push;
${COMMON}${PRINT}${SHADE}${SOFT}${CONSOLE}${MODEL_SURFACE}
void main() {
  int made = int(one.z + 0.5);
  vec3 n, lit, shaded, to = normalize(eye - world); float open_;
  vec3 own = dressedIn(made, n, open_);
  tones(PAINT_kit, own, world, lit, shaded);
  // Skin glows a little even in the shade.
  if (made == MADE_skin || made == MADE_face) shaded = mix(shaded, lit * vec3(0.95, 0.8, 0.74), 0.7);
  // And light gets in among hair.
  if (made == MADE_locks) shaded = mix(shaded, lit, 0.4);
  float open = inLight(ground, groundView, world + n * 0.3) ? softly(shadows, lightView, world + n * push, 1.0) : 0.0;
  float sun = smoothstep(-0.25, 0.9, dot(n, light)) * mix(0.25, 1.0, open);
  vec3 c = mix(shaded, lit * 1.08, sun) * (0.88 + 0.18 * n.y) * mix(0.42, 1.0, open_);
  float rim = pow(1.0 - max(0.0, dot(n, to)), 3.0) * open_;
  float gloss = made == MADE_shell ? 0.45 : made == MADE_steel ? 0.7 : made == MADE_leather || made == MADE_wood ? 0.14 : made == MADE_skin || made == MADE_face ? 0.07 : made == MADE_locks ? 0.1 : 0.03;
  c += inks[INK_rays] * rim * 0.2 + inks[INK_tint] * pow(max(0.0, dot(n, normalize(light + to))), made == MADE_shell ? 40.0 : 20.0) * gloss * open * open_;
  colour = vec4(hazed(c, world), 1.0);
}`;

/** The sky: a gradient, soft clouds and a sun with a glare round it. */
export const SKY_FRAGMENT = `
in vec2 uv; layout(location = 0) out vec4 plain; layout(location = 1) out vec4 inShadow;
${COMMON}
uniform vec3 lens, right, up, forward; uniform vec2 span; uniform float cloudy, stars, way, wide;
void main() {
  vec2 px = vec2(320.0 + (uv.x - 0.5) * wide, span.x + (1.0 - uv.y) * span.y);
  vec3 d = right * (px.x - lens.y) / lens.x + up * (lens.z - px.y) / lens.x + forward;
  d.xz *= way;
  vec2 s = vec2(atan(d.x, d.z), d.y / length(d.xz));
  vec3 c = mix(inks[INK_rays], inks[INK_sky], smoothstep(0.0, 0.2, s.y));
  vec2 grid = s * 90.0, cell = floor(grid);
  if (stars > 0.0 && hash(cell + 11.0) > 0.9) c = mix(c, inks[INK_paper], stars * smoothstep(0.16, 0.04, length(grid - cell - 0.5)));
  // Round a circle, so the clouds join up behind you.
  vec2 q = vec2(cos(s.x), sin(s.x)) * 5.0;
  float puff = noise(q + vec2(s.y * 15.0, 3.0)) * 0.5 + noise(q * 2.3 + vec2(9.0, s.y * 38.0)) * 0.27 + noise(q * 5.0 + s.y * 85.0) * 0.15 + noise(q * 11.0 + s.y * 170.0) * 0.08;
  float cloud = smoothstep(0.46 - cloudy, 0.78 - cloudy, puff) * smoothstep(0.01, 0.14, s.y);
  c = mix(c, inks[INK_cloud] * mix(1.0, 0.86, smoothstep(0.6, 0.85, puff)), cloud * 0.8);
  float far = length(s - vec2(-0.225, 0.13));
  // (Behind cloud the sun's ink is the sky's, so there's nothing to add.)
  vec3 blaze = max(vec3(0.0), inks[INK_sun] - inks[INK_sky]);
  c = mix(c, inks[INK_halo], 0.7 * exp(-far * 11.0)) + blaze * 0.5 * exp(-far * 16.0);
  c = mix(c, inks[INK_sun] + blaze * 0.3, smoothstep(0.042, 0.03, far));
  plain = vec4(c, 1.0); inShadow = vec4(c, 0.0);
}`;

/** What's bright, spread out: drawn small and stretched, as it's all soft. */
export const GLOW_FRAGMENT = `
in vec2 uv; out vec4 colour; uniform sampler2D src;
void main() {
  vec3 glow = vec3(0.0); vec2 px = vec2(1.0, 16.0 / 9.0) / 854.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996, r = sqrt(float(i) + 0.5) * 4.2;
    vec3 t = texture(src, uv + vec2(cos(a), sin(a)) * r * px).rgb;
    glow += t * smoothstep(0.62, 1.0, max(t.r, max(t.g, t.b)));
  }
  colour = vec4(glow / 12.0, 1.0);
}`;

/** What's far off, out of focus: spread `wide` px (of 640), or laid down as it is with none. */
export const BLUR_FRAGMENT = `
in vec2 uv; out vec4 colour; uniform sampler2D src; uniform float wide;
void main() {
  if (wide <= 0.0) { colour = vec4(texture(src, uv).rgb, 1.0); return; }
  vec3 c = vec3(0.0); float all = 0.0;
  for (int i = 0; i < 40; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 40.0) * wide;
    vec3 t = texture(src, uv + vec2(cos(a), sin(a) * 16.0 / 9.0) * r / 640.0).rgb;
    // What's bright spreads into discs.
    float w = 1.0 + 3.0 * smoothstep(0.6, 1.0, max(t.r, max(t.g, t.b)));
    c += t * w; all += w;
  }
  colour = vec4(c / all, 1.0);
}`;

/** The finished picture: a glow bled from what's bright, a little more contrast and colour. Rain in fine streaks. */
export const PULL_VERTEX = FLARE_VERTEX;
export const PULL_FRAGMENT = `
in vec2 uv; out vec4 colour; uniform sampler2D src, last, glow; uniform vec2 size; uniform float wet, smear;${FLARES}
void main() {
  vec3 c = texture(src, uv).rgb;
  c = 1.0 - (1.0 - c) * (1.0 - texture(glow, uv).rgb * 0.32);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.35);
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.06);
  c = 1.0 - (1.0 - c) * (1.0 - min(vec3(0.96), inTheLens(uv)));
  if (wet > 0.0) {
    vec2 at = uv * vec2(360.0 * size.x / size.y, 360.0);
    float across = at.x - at.y * 0.16, col = floor(across / 5.0);
    float h = fract(sin(col * 91.7) * 4375.85);
    float fall = fract((at.y + wet * (520.0 + h * 200.0)) / 150.0 * 1.0 + h * 17.0);
    if (h > 0.45 && fall < 0.16 && abs(fract(across / 5.0) - 0.5) < 0.09) c = mix(c, vec3(0.8, 0.86, 0.94), 0.35 * fall / 0.16);
  }
  // A replay smears into the picture before it.
  if (smear > 0.0) c = mix(c, texture(last, uv).rgb, smear);
  colour = vec4(c, 1.0);
}`;
