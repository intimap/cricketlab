/**
 * The faces and hair (tools/blender/heads.py, hair.py): what each head does that the model itself doesn't. A
 * beard's grown out of the skin, so it fits any face; the jaw drops, the mouth smiles, the brow moves and the eyes blink
 * (y2k-moods.js). Used by y2k-model-shader.js.
 */

/** The head's middle and size as built (tools/blender/skeleton.py, body.py), and the mood sent with it. */
export const FACE = `
vec3 faceAt(vec3 p) { return (p - vec3(0.0, 1.716, -0.045)) / 0.118 * vec3(1.0, 1.0, -1.0); }
// Everything about faces here was worked out on shorter ones than real people's: a place on his, as it'd be on one of those.
const float SHORT = 0.85;
vec3 shorter(vec3 f) { return vec3(f.x, f.y < 0.04 ? 0.04 + (f.y - 0.04) * SHORT : f.y, f.z); }
// How far the mouth's open, the smile, how far the eyes are shut, and the frown (-1 to 1).
vec4 moodOf(float k) {
  int m = int(k + 0.5); vec4 v = vec4(m & 15, (m >> 4) & 15, (m >> 8) & 15, (m >> 12) & 15) / 15.0;
  return vec4(v.xyz, v.w * 2.0 - 1.0);
}
// How long a beard's grown (m) and how thick it looks: stubble, moustache, short, full, long.
vec2 beardOf(float kind, vec3 f) {
  float lip = smoothstep(-0.43, -0.4, f.y) * smoothstep(0.3, 0.22, abs(f.x));
  if (kind < 0.5) return vec2(0.0);
  if (kind < 1.5) return vec2(0.0, 0.42);
  if (kind < 2.5) return vec2(0.0065, 0.95) * lip;
  if (kind < 3.5) return vec2(0.0045, 0.92);
  return vec2(kind < 4.5 ? 0.011 : 0.014, 0.95) * mix(1.0, 0.6, lip);
}`;

/** In the vertex shader: a corner of the head moved by his mood and pushed out by his beard. */
export const FACE_VERTEX = `
float near(vec3 f, vec3 at, vec3 size) { vec3 d = (f - at) / size; return exp(-dot(d, d)); }
// His hair pressed flat to his skull by a cap (1) or a helmet (2).
vec3 tucked(vec3 p, float hair, float under) {
  if (under < 0.5) return p;
  vec3 f = faceAt(p), d = f - vec3(0.0, 0.25, -0.12);
  float k = length(d / vec3(0.655, 0.72, 0.79));
  float press = under > 1.5 ? smoothstep(0.2, 0.6, max(hair, smoothstep(0.35, 0.5, f.y))) : smoothstep(0.22, 0.36, f.y - 0.15 * f.z);
  return p + d * (1.0 / max(k, 1.0) - 1.0) * press * 0.118 * vec3(1.0, 1.0, -1.0);
}
vec3 livened(vec3 p, vec3 out_, float grown, float beard, vec4 mood) {
  vec3 real = faceAt(p), f = shorter(real), was = f, q = vec3(abs(f.x), f.yz);
  float side = sign(f.x);
  vec2 hair = beardOf(beard, f) * smoothstep(0.1, 0.7, grown);
  vec3 way = out_ * vec3(1.0, 1.0, -1.0);
  f += way * hair.x / 0.118;
  // A long one hangs off his chin.
  if (beard > 4.5) f += vec3(0.0, -0.42, 0.05) * smoothstep(0.1, 0.7, grown) * smoothstep(-0.55, -0.95, f.y) * smoothstep(0.42, 0.1, q.x) * smoothstep(0.1, 0.4, f.z);
  float jaw = smoothstep(-0.37, -0.5, q.y) * smoothstep(-1.2, -0.85, q.y) * smoothstep(-0.1, 0.35, q.z);
  f.y -= mood.x * 0.16 * jaw; f.z -= mood.x * 0.045 * jaw;
  float corner = near(q, vec3(0.19, -0.44, 0.6), vec3(0.1, 0.085, 0.3)), cheek = near(q, vec3(0.34, -0.16, 0.55), vec3(0.16, 0.13, 0.3));
  f += vec3(side * (mood.y * 0.055 - mood.x * 0.03), mood.y * 0.055, -mood.y * 0.03) * corner;
  f += vec3(side * 0.012, 0.03, 0.03) * mood.y * cheek;
  float brow = near(q, vec3(0.2, 0.235, 0.6), vec3(0.3, 0.075, 0.3));
  f.y -= mood.w * 0.034 * brow * (mood.w > 0.0 ? smoothstep(0.42, 0.05, q.x) : 1.0);
  f.x -= side * max(0.0, mood.w) * 0.014 * brow;
  return real + f - was;
}`;

/** In the fragment shader: a face's colour (`own` his skin), and his hair's. `n` is roughened where there's hair. */
export const FACE_SURFACE = `
in vec3 moved; flat in vec4 mood;
vec3 painted_(vec3 own, vec4 m, inout vec3 n) {
  // From a photograph (tools/blender/real_heads.py): how much lighter or darker than his skin he is there, or than his hair.
  vec3 dab = texture(paint, uv).rgb, f = shorter(faceAt(built)), skin = bare(own);
  vec2 grown = beardOf(base.a, f);
  vec3 tone = pow(dab * 2.0, vec3(0.7));
  own = mix(skin * tone, trim.rgb * tone * 0.8, m.a * mod(trim.a, 2.0));
  float strands = noise(vec2(f.x * 46.0 + f.z * 9.0, f.y * 13.0 - abs(f.x) * 9.0)) * 0.6 + noise(vec2(f.x * 95.0, f.y * 30.0 + f.z * 22.0)) * 0.4;
  float hairy = clamp(m.b * grown.y * (grown.x > 0.0 ? 1.25 : 1.0), 0.0, 1.0);
  own = mix(own, trim.rgb * (grown.x > 0.0 ? 0.45 + 0.8 * strands : 0.8), hairy);
  if (grown.x > 0.0) n = normalize(n + turn * vec3(strands - 0.5, noise(f.yz * 40.0) - 0.5, 0.0) * 0.9 * hairy);
  // The eye, and the lid coming down over it.
  float lid = mix(0.095, 0.004, mood.z), eye = smoothstep(0.35, 0.65, m.r), edge = fwidth(f.y) + 0.004;
  vec3 closed = mix(skin * 0.86, skin * vec3(0.2, 0.14, 0.13), smoothstep(0.016, 0.004, abs(f.y - lid)));
  own = mix(own, mix(dab, closed, smoothstep(lid - edge, lid + edge, f.y) * step(0.05, mood.z)), eye);
  // Inside his mouth: dark, with his top teeth.
  if (mood.x > 0.06 && f.z > 0.3) {
    vec2 size = vec2(0.150 - 0.02 * mood.x + 0.035 * mood.y, 0.078 * mood.x);
    vec2 at = (shorter(moved).xy - vec2(0.0, -0.437 - 0.080 * mood.x + mood.y * 0.02 * pow(abs(moved.x) / 0.15, 2.0))) / size;
    float in_ = smoothstep(1.12, 0.9, length(at));
    vec3 mouth = mix(vec3(0.13, 0.03, 0.03), vec3(0.42, 0.14, 0.13), smoothstep(-0.2, -0.9, at.y));
    mouth = mix(mouth, vec3(0.80, 0.77, 0.70), smoothstep(0.22, 0.4, at.y) * smoothstep(0.95, 0.75, abs(at.x)));
    own = mix(own, mouth, in_);
  }
  return own;
}
vec3 combed(vec3 own, float thick) {
  vec3 f = faceAt(built);
  // Under a cap there's only what shows below it; under a helmet, only what hangs down behind.
  if (base.a > 1.5 ? f.y > -0.34 : base.a > 0.5 && f.y > 0.31 + 0.15 * f.z) discard;
  // Thinning at its edge, strand by strand.
  if (thick < 0.15 + 0.7 * noise(vec2(atan(f.x, f.z + 0.1) * 70.0 + f.y * 12.0, f.y * 16.0 + f.z * 9.0))) discard;
  return own * pow(texture(paint, uv).rgb * 2.0, vec3(0.8));
}`;
