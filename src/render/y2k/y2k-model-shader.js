import { BONE_TEXELS } from "./y2k-bones.js";

/**
 * The shaders for the Y2K look's models (y2k-models.js): each corner carried by its bones, and what the shared
 * sheets say about its colours: which way the cloth's creases face and how much sky gets to them, and where the panels,
 * stripes and trim go.
 */

/** What a piece is made of: how it takes its colours and its shine. */
export const MADE = { cloth: 0, skin: 1, hair: 2, shell: 3, leather: 4, steel: 5, wood: 6, shirt: 7, face: 8, locks: 9 };
const define = Object.entries(MADE)
  .map(([name, i]) => `#define MADE_${name} ${i}`)
  .join("\n");
/** The head's middle and size as built (tools/blender/skeleton.py, body.py), for faces of their own. */
const FACE = `vec3 faceAt(vec3 p) { return (p - vec3(0.0, 1.716, -0.045)) / 0.118 * vec3(1.0, 1.0, -1.0); }`;
/** How many bones there are on one side: the left ones come after the right (y2k-bones.js BONES). */
const TRUNK = 6;
const LIMBS = 10;

export const MODEL_VERTEX = `
layout(location = 0) in vec3 at; layout(location = 1) in vec3 faces; layout(location = 2) in vec2 place;
layout(location = 3) in vec4 bones; layout(location = 4) in vec4 share;
layout(location = 5) in vec4 who; layout(location = 6) in vec4 tint; layout(location = 7) in vec4 trim_;
uniform mat4 view; uniform highp sampler2D poses; uniform vec3 eye;
out vec3 world; out vec3 normal; out vec2 uv; out vec3 built; out mat3 turn;
flat out vec4 one; flat out vec4 base; flat out vec4 trim;
${define}
${FACE}
void main() {
  vec3 p = at + faces * who.w; int row = int(who.x + 0.5), made = int(who.z + 0.5);
  if (made == MADE_skin && who.y > 0.0 && at.y > 1.5) {
    // Everyone's jaw and nose are a little their own.
    vec3 f = faceAt(at);
    float jaw = trim_.w, low = smoothstep(0.1, -0.45, f.y) * smoothstep(-1.05, -0.8, f.y);
    p.x += p.x * jaw * 0.16 * low; p.y -= jaw * 0.006 * low;
    float nose = smoothstep(0.24, 0.05, abs(f.x)) * smoothstep(0.62, 0.86, f.z) * smoothstep(-0.36, -0.22, f.y) * smoothstep(0.2, -0.1, f.y);
    p.z -= nose * fract(jaw * 7.3 + 0.5) * 0.011;
  }
  // Hair fits the head it's on.
  if (made == MADE_locks || made == MADE_hair) p.x *= trim_.w;
  p.x *= who.y;
  mat3x4 m = mat3x4(0.0);
  for (int i = 0; i < 4; i++) {
    if (share[i] <= 0.0) continue;
    int b = int(bones[i] + 0.5); if (who.y < 0.0 && b >= ${TRUNK}) b += ${LIMBS};
    for (int r = 0; r < 3; r++) m[r] += texelFetch(poses, ivec2(b * ${BONE_TEXELS} + r, row), 0) * share[i];
  }
  world = vec4(p, 1.0) * m;
  // The built way out goes with the bones (its left twin turned over first).
  turn = transpose(mat3(m[0].xyz, m[1].xyz, m[2].xyz));
  turn[0] *= who.y;
  normal = turn * faces; uv = place; built = at;
  one = who; base = tint; trim = trim_;
  gl_Position = view * vec4(world, 1.0);
  // His shirt counts as a little nearer than it is, so his trousers never show through it.
  if (made == MADE_shirt) {
    vec4 nearer = view * vec4(world + normalize(eye - world) * 0.035, 1.0);
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
  }
}`;

/** After the lighting's own pieces (y2k-shaders.js), which call `lightOn`. */
export const MODEL_SURFACE = `
in vec2 uv; in vec3 built; in mat3 turn; flat in vec4 one; flat in vec4 base; flat in vec4 trim;
uniform sampler2D normals, masks, paint;
${define}
${FACE}
// A piece's own colour here, its way out and how much light its hollows let in.
// Skin a little greyer than its ink, and lifted so dark skin keeps its shape in the shade: face and arms alike.
vec3 bare(vec3 own) {
  return pow(mix(own, vec3(dot(own, vec3(0.3, 0.59, 0.11))), 0.14), vec3(0.86));
}
vec3 dressedIn(int made, out vec3 n, out float open_) {
  vec4 s = texture(normals, uv), m = texture(masks, uv); vec3 own = base.rgb;
  if (made == MADE_steel) { n = normalize(normal); open_ = 1.0; return own; }
  n = normalize(turn * (s.xyz * 2.0 - 1.0)); open_ = s.a;
  if (made == MADE_shirt || made == MADE_cloth) {
    // Darker panels and light stripes on a team's colours; under a pale shirt they're charcoal. Whites have neither.
    float dyed = smoothstep(0.18, 0.4, max(own.r, max(own.g, own.b)) - min(own.r, min(own.g, own.b)));
    float pale = smoothstep(0.45, 0.6, dot(own, vec3(0.3, 0.59, 0.11)));
    own = mix(own, mix(own * vec3(0.42, 0.42, 0.5), vec3(0.13, 0.15, 0.19), pale), dyed * m.r);
    own = mix(own, vec3(0.93), dyed * 0.9 * m.g);
    return mix(own, trim.rgb, m.b);
  }
  if (made == MADE_skin) {
    // Eyes, brows in his hair's colour, and as much beard as he has.
    own = bare(own) * vec3(1.02, 0.97, 0.95);
    vec3 f = faceAt(built);
    float lip = smoothstep(-0.43, -0.4, f.y) * smoothstep(0.3, 0.22, abs(f.x)), beard = base.a;
    float grown = beard < 0.5 ? 0.0 : beard < 1.5 ? 0.3 : beard < 2.5 ? 0.9 * lip : 0.88;
    if (built.y > 1.5) own = mix(own, trim.rgb * 0.8, m.a * grown);
    own = mix(own, own * vec3(0.2, 0.12, 0.1), m.r);
    own = mix(own, vec3(0.86, 0.84, 0.8), m.g);
    return mix(own, trim.rgb * 0.85, m.b * 0.9);
  }
  if (made == MADE_face) {
    // Painted (tools/blender/heads.py): his skin under it, his hair's colour in brows, beard and under his hair.
    vec3 dab = texture(paint, uv).rgb; float beard = base.a;
    vec3 f = faceAt(built);
    float lip = smoothstep(-0.43, -0.4, f.y) * smoothstep(0.3, 0.22, abs(f.x));
    float grown = beard < 0.5 ? 0.0 : beard < 1.5 ? 0.35 : beard < 2.5 ? lip : 0.95;
    own = bare(own) * pow(dab * 2.0, vec3(0.7));
    own = mix(own, trim.rgb * 0.8, max(m.b * grown, m.a * trim.a * 0.85));
    own = mix(own, trim.rgb * 0.7, m.g * 0.92);
    return mix(own, dab, smoothstep(0.35, 0.65, m.r));
  }
  if (made == MADE_locks) {
    vec3 f = faceAt(built);
    // Thinning at its edge, strand by strand.
    if (m.r < 0.2 + 0.6 * noise(uv * 900.0) || (base.a > 0.5 && f.y > 0.31 + 0.15 * f.z)) discard;
    return own * pow(texture(paint, uv).rgb * 2.0, vec3(0.8));
  }
  if (made == MADE_hair) {
    // Under a cap there's only what shows below it.
    vec3 f = faceAt(built);
    if (base.a > 0.5 && f.y > 0.31 + 0.15 * f.z) discard;
    return own * (0.8 + 0.4 * noise(vec2(atan(f.x, f.z) * 14.0, f.y * 5.0)));
  }
  own = mix(own, made == MADE_wood ? own * vec3(0.45, 0.36, 0.3) : own * 0.16, m.r);
  own = mix(own, vec3(0.93), m.g);
  own = mix(own, trim.rgb, m.b);
  // A power swing's bat glows.
  return made == MADE_wood ? mix(own, vec3(1.0, 0.35, 0.17), base.a) : own;
}`;
