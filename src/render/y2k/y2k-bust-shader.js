/**
 * The Y2K look's portraits: a head and shoulders modelled as smooth solids and lit like a console's character screen,
 * one fragment at a time. What's in it is set by y2k-busts.js. A head is about 1 unit from its middle to its crown.
 */
export const BUST_VERTEX = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p * 2.0 - 1.0;
  gl_Position = vec4(uv, 0.0, 1.0);
}`;

export const BUST_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 ink;
uniform vec3 skin, hair, coat, shirt, tie, hat, band, sky;
// How wide the jaw is, how long the nose, how old he is, how far the mouth's open (0..1).
uniform float jaw, nose, age, mouth, turn;
uniform int style, beard, wear, tailored;
const int BALD = 0, SHORT = 1, SWEPT = 2, RECEDING = 3, CURLY = 4, LONG = 5;
const int CAP = 1, HELMET = 2, PANAMA = 3;
const int SKIN = 1, HAIR = 2, COAT = 3, EYE = 4, MOUTH = 5, HAT = 6, BAND = 7, TEETH = 8, STEEL = 9;

float ball(vec3 p, float r) { return length(p) - r; }
float egg(vec3 p, vec3 r) {
  float k0 = length(p / r), k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / k1;
}
float rod(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float blend(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float carve(float a, float b, float k) { return -blend(-a, b, k); }

float faceShape(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz);
  float d = egg(p - vec3(0.0, 0.2, -0.06), vec3(0.7, 0.8, 0.84));
  d = blend(d, egg(p - vec3(0.0, -0.36, 0.13), vec3(0.52 * jaw, 0.56, 0.58)), 0.28);
  d = blend(d, ball(p - vec3(0.0, -0.74, 0.5), 0.15), 0.22);
  d = blend(d, ball(q - vec3(0.34, -0.14, 0.52), 0.18), 0.22);
  d = blend(d, rod(q, vec3(0.08, 0.24, 0.74), vec3(0.38, 0.24, 0.6), 0.07, 0.06), 0.12);
  d = carve(d, ball(q - vec3(0.27, 0.06, 0.9), 0.15), 0.14);
  d = blend(d, rod(p, vec3(0.0, 0.14, 0.74), vec3(0.0, -0.2 * nose, 0.93), 0.05, 0.095), 0.1);
  d = blend(d, ball(q - vec3(0.09, -0.21 * nose, 0.83), 0.062), 0.06);
  // Lips, turned up at the corners, and the gap between them.
  p.y -= 0.9 * p.x * p.x * smoothstep(-0.25, -0.35, p.y) * step(abs(p.x), 0.3);
  d = blend(d, egg(p - vec3(0.0, -0.4, 0.68), vec3(0.2, 0.045, 0.07)), 0.05);
  d = blend(d, egg(p - vec3(0.0, -0.5 - mouth * 0.13, 0.67), vec3(0.17, 0.05, 0.07)), 0.05);
  d = carve(d, egg(p - vec3(0.0, -0.45 - mouth * 0.065, 0.74), vec3(0.17, 0.012 + mouth * 0.075, 0.16)), 0.03);
  // The lines from nose to mouth, deeper with age.
  d = carve(d, rod(q, vec3(0.16, -0.24, 0.84), vec3(0.28, -0.46, 0.74), 0.012, 0.012), 0.05 + 0.05 * age);
  d = blend(d, egg(q - vec3(0.71, 0.02, -0.02), vec3(0.07, 0.19, 0.12)), 0.05);
  // The neck.
  return blend(d, rod(p, vec3(0.0, -0.5, -0.16), vec3(0.0, -1.5, -0.24), 0.4, 0.44), 0.14);
}

float lumps(vec3 p) { return sin(p.x * 17.0) * sin(p.y * 19.0 + 1.0) * sin(p.z * 18.0); }

float hairShape(vec3 p) {
  if (style == BALD) return 9.0;
  float big = style == CURLY ? 0.09 : style == SHORT ? 0.035 : 0.06;
  float d = egg(p - vec3(0.0, 0.24, -0.09), vec3(0.72, 0.83, 0.85) + big);
  if (style == CURLY) d -= lumps(p) * 0.045;
  else d -= sin(p.x * 26.0 + p.z * 5.0) * 0.007;
  // The hairline: across the brow, back past the temples, down in front of the ears.
  float q = abs(p.x);
  float line = style == RECEDING ? 0.7 - q * 0.45 : 0.56 - q * 0.18;
  if (style == SWEPT) line = 0.62 - q * 0.25;
  float front = max(p.z - 0.12 - max(0.0, p.y - line) * 5.0, -9.0);
  d = max(d, front * 0.55);
  float hem = style == LONG ? -1.15 : -0.32;
  d = max(d, hem - p.y);
  if (style == LONG) d = blend(d, max(egg(p - vec3(0.0, -0.4, -0.4), vec3(0.72, 1.0, 0.5)), hem - p.y), 0.2);
  // A fringe with some height to it.
  if (style == SHORT || style == SWEPT) d = blend(d, rod(p, vec3(-0.34, 0.8, 0.44), vec3(0.34, 0.84, 0.44), 0.13, 0.15), 0.2);
  return d;
}

float beardShape(vec3 p) {
  if (beard == 0) return 9.0;
  vec3 q = vec3(abs(p.x), p.yz);
  float lip = rod(q, vec3(0.02, -0.33, 0.8), vec3(0.24, -0.4, 0.68), 0.045, 0.03);
  if (beard == 2) return lip;
  float d = egg(p - vec3(0.0, -0.42, 0.13), vec3(0.55 * jaw, 0.58, 0.61)) - lumps(p * 1.4) * 0.012;
  d = blend(d, ball(p - vec3(0.0, -0.74, 0.5), 0.185), 0.22);
  d = max(d, p.y + 0.24 - abs(p.x) * 0.55);
  d = carve(d, egg(p - vec3(0.0, -0.47 - mouth * 0.06, 0.74), vec3(0.23, 0.1 + mouth * 0.08, 0.3)), 0.04);
  if (beard == 4) d = blend(d, rod(p, vec3(0.0, -0.8, 0.44), vec3(0.0, -1.15, 0.42), 0.26, 0.12), 0.2);
  return blend(d, lip, 0.05);
}

vec2 nearer(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

vec2 scene(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz);
  vec2 d = vec2(faceShape(p), SKIN);
  // Eyes, each under its lid.
  float eye = ball(q - vec3(0.27, 0.05, 0.62), 0.13);
  float lid = max(ball(q - vec3(0.27, 0.05, 0.62), 0.15), 0.1 - 0.03 * age - p.y);
  float under = max(ball(q - vec3(0.27, 0.05, 0.62), 0.145), p.y + 0.02);
  d = nearer(d, vec2(eye, EYE));
  d = nearer(d, vec2(min(lid, under), SKIN));
  if (style != BALD || beard > 0 || wear != PANAMA) d = nearer(d, vec2(rod(q, vec3(0.11, 0.235, 0.81), vec3(0.4, 0.3, 0.62), 0.03, 0.022), HAIR));
  d = nearer(d, vec2(egg(p - vec3(0.0, -0.47 - mouth * 0.06, 0.52), vec3(0.2, 0.12, 0.14)), MOUTH));
  if (mouth > 0.2) d = nearer(d, vec2(rod(p, vec3(-0.1, -0.425, 0.68), vec3(0.1, -0.425, 0.68), 0.024, 0.024), TEETH));
  float cut = wear == 0 ? 9.0 : wear == PANAMA ? 0.44 : 0.42;
  d = nearer(d, vec2(max(hairShape(p), p.y - cut), HAIR));
  if (beard > 1) d = nearer(d, vec2(beardShape(p), HAIR));
  if (wear == CAP) {
    float crown = max(egg(p - vec3(0.0, 0.34, -0.08), vec3(0.79, 0.62, 0.93)), 0.34 + 0.1 * p.z - p.y);
    d = nearer(d, vec2(crown - 0.012, HAT));
    vec3 b = p - vec3(0.0, 0.42 - 0.22 * p.x * p.x - 0.16 * (p.z - 0.7), 0.86);
    d = nearer(d, vec2(max(egg(b * vec3(1.0, 1.0, 1.0), vec3(0.64, 0.045, 0.66)), -b.z - 0.2), BAND));
    d = nearer(d, vec2(ball(p - vec3(0.0, 0.97, -0.08), 0.05), BAND));
  } else if (wear == HELMET) {
    float shell = egg(p - vec3(0.0, 0.3, -0.1), vec3(0.87, 0.85, 1.0));
    shell = max(shell, max(0.34 - p.y, 0.0) * step(0.1, p.z) + min(0.0, p.z - 0.1) * 0.0 - 0.02 * step(p.z, 0.1));
    shell = max(shell, -0.36 - p.y);
    d = nearer(d, vec2(shell, HAT));
    d = nearer(d, vec2(egg(p - vec3(0.0, 0.42, 0.9), vec3(0.6, 0.05, 0.42)), HAT));
    for (int i = 0; i < 4; i++) {
      float y = -0.1 - float(i) * 0.19;
      float bar = length(vec2(length(p.xz - vec2(0.0, 0.06)) - 1.0 + 0.05 * float(i), p.y - y)) - 0.022;
      d = nearer(d, vec2(max(bar, 0.12 - p.z), STEEL));
    }
  } else if (wear == PANAMA) {
    float crown = max(egg(p - vec3(0.0, 0.4, -0.08), vec3(0.78, 0.8, 0.86)), 0.42 - p.y);
    crown = carve(crown, rod(p, vec3(0.0, 1.32, -0.6), vec3(0.0, 1.32, 0.5), 0.17, 0.17), 0.14);
    d = nearer(d, vec2(crown, p.y < 0.64 ? BAND : HAT));
    d = nearer(d, vec2(egg(p - vec3(0.0, 0.43 + 0.1 * p.x * p.x, 0.0), vec3(1.22, 0.05, 1.3)), HAT));
  }
  // Shoulders, and the collar.
  float body = rod(q, vec3(0.0, -1.8, -0.22), vec3(1.02, -1.86, -0.3), 0.6, 0.42);
  body = blend(body, rod(q, vec3(0.16, -1.08, -0.32), vec3(0.95, -1.5, -0.34), 0.24, 0.22), 0.34);
  d = nearer(d, vec2(body, COAT));
  vec3 c = p - vec3(0.0, -1.0 - 0.42 * max(0.0, p.z + 0.2), -0.18);
  float collar = max(abs(length(c.xz * vec2(1.0, 0.92)) - 0.5 + c.y * 0.35) - 0.03, abs(c.y) - 0.13);
  collar = max(collar, (0.05 - c.y * 0.5) * step(0.1, c.z) - abs(c.x)) - 0.012;
  return nearer(d, vec2(collar, BAND + 100));
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.004, -0.004);
  return normalize(e.xyy * scene(p + e.xyy).x + e.yyx * scene(p + e.yyx).x + e.yxy * scene(p + e.yxy).x + e.xxx * scene(p + e.xxx).x);
}

vec3 painted(int what, vec3 p, out float shine) {
  shine = 0.12;
  if (what == SKIN) {
    shine = 0.28;
    vec3 c = skin;
    float q = abs(p.x);
    // Blood in the cheeks, nose and lips; shadow where he shaves.
    c = mix(c, c * vec3(1.05, 0.72, 0.66), 0.45 * exp(-14.0 * dot(vec2(q - 0.38, p.y + 0.14), vec2(q - 0.38, p.y + 0.14))));
    c = mix(c, c * vec3(1.04, 0.74, 0.68), 0.4 * exp(-60.0 * dot(vec2(p.x, p.y + 0.2), vec2(p.x, p.y + 0.2))) * step(0.7, p.z));
    float lips = smoothstep(0.23, 0.17, q) * smoothstep(0.1, 0.05, abs(p.y + 0.45 + mouth * 0.06) - mouth * 0.06) * step(0.5, p.z);
    c = mix(c, c * vec3(0.86, 0.5, 0.48), lips * 0.75);
    float shaved = smoothstep(-0.2, -0.42, p.y) * step(-1.0, p.y) * smoothstep(-0.2, 0.3, p.z);
    c = mix(c, mix(c, hair, 0.5), shaved * (beard == 1 ? 0.62 : 0.14));
    c *= 1.0 - 0.18 * age * smoothstep(0.018, 0.0, abs(fract(p.y * 7.0) - 0.5) * 0.14) * step(0.4, p.y);
    return c;
  }
  if (what == HAIR) {
    shine = 0.35;
    return hair * (0.85 + 0.22 * sin(p.x * 40.0 + p.y * 9.0) * sin(p.z * 30.0));
  }
  if (what == EYE) {
    shine = 1.0;
    vec2 at = vec2(abs(p.x) - 0.27 + sign(p.x) * turn * 0.09, p.y - 0.055);
    float r = length(at);
    vec3 iris = mix(vec3(0.2, 0.11, 0.06), vec3(0.1, 0.05, 0.03), smoothstep(0.02, 0.05, r));
    return mix(r < 0.026 ? vec3(0.01) : iris, vec3(0.86, 0.87, 0.9), smoothstep(0.054, 0.066, r));
  }
  if (what == MOUTH) return vec3(0.16, 0.03, 0.04);
  if (what == TEETH) return vec3(0.9, 0.88, 0.82);
  if (what == HAT) { shine = wear == HELMET ? 1.0 : 0.15; return hat; }
  if (what == BAND) return band;
  if (what == STEEL) { shine = 1.2; return vec3(0.5, 0.54, 0.62); }
  if (what > 100) return tailored == 1 ? shirt * 0.95 : band;
  // His clothes: a jacket open on a shirt and tie, or a team's shirt, piped along the shoulders.
  float q = abs(p.x);
  if (tailored == 1) {
    float open = (p.y + 2.2) * 0.36;
    if (p.z > 0.0 && q < open) return q < 0.075 + (-1.1 - p.y) * 0.08 ? tie : shirt * 0.95;
    if (p.z > 0.0 && q < open + 0.22) return coat * 1.25;
    return coat;
  }
  if (abs(p.z + 0.2 - (q - 0.5) * 0.12) < 0.05 && q > 0.4) return band;
  if (p.z > 0.0 && q > 0.86 + (p.y + 1.5) * 0.5) return coat * 0.72;
  return coat;
}

void main() {
  float a = turn;
  mat2 spin = mat2(cos(a), sin(a), -sin(a), cos(a));
  // The backdrop: his colour lit from behind, with a grid and a sweep of light.
  vec2 g = uv - vec2(0.25, 0.3);
  vec3 back = mix(sky * 1.25 + 0.1, sky * 0.16 + vec3(0.0, 0.01, 0.05), smoothstep(0.0, 1.5, length(g)));
  back += 0.05 * (step(0.93, fract(uv.x * 5.0)) + step(0.93, fract(uv.y * 5.0)));
  back += vec3(0.16, 0.22, 0.32) * smoothstep(0.12, 0.0, abs(uv.x * 0.7 + uv.y - 0.95));
  vec3 color = back;
  vec3 from = vec3(uv.x * 0.34, uv.y * 0.34, 7.0) + vec3(0.0, -0.2, 0.0);
  vec3 way = normalize(vec3(uv * 1.27, -6.0) - vec3(uv * 0.34, 0.0));
  from.xz = spin * from.xz;
  way.xz = spin * way.xz;
  float t = 4.0;
  vec2 hit = vec2(1.0, 0.0);
  for (int i = 0; i < 90; i++) {
    hit = scene(from + way * t);
    if (hit.x < 0.002 || t > 10.0) break;
    t += hit.x * 0.75;
  }
  if (t < 10.0) {
    vec3 p = from + way * t;
    vec3 n = normalAt(p);
    vec3 key = normalize(vec3(-0.55, 0.62, 0.72)), rim = normalize(vec3(0.95, 0.25, -0.55));
    key.xz = spin * key.xz;
    rim.xz = spin * rim.xz;
    float shine;
    vec3 c = painted(int(hit.y + 0.5), p, shine);
    // How much sky each point sees, and the key light's own shadow.
    float shut = 0.0, dark = 1.0;
    for (int i = 1; i < 5; i++) shut += (0.07 * float(i) - scene(p + n * 0.07 * float(i)).x) / float(i);
    for (float s = 0.05; s < 1.3; s += 0.04) dark = min(dark, 0.35 + 5.0 * scene(p + n * 0.03 + key * s).x / s);
    // (Under a hat or a grille his face still has to be seen.)
    if (wear != 0) dark = mix(dark, 1.0, wear == HELMET ? 0.6 : 0.4);
    float open = clamp(1.0 - 1.7 * shut, wear == HELMET ? 0.55 : 0.3, 1.0);
    float lit = smoothstep(-0.12, 0.9, dot(n, key)) * clamp(dark, 0.0, 1.0);
    vec3 light = vec3(0.84, 0.76, 0.64) * lit + mix(vec3(0.16, 0.14, 0.2), vec3(0.33, 0.39, 0.52), n.y * 0.5 + 0.5) * open;
    vec3 half_ = normalize(key - way);
    color = c * light * mix(0.75, 1.0, open);
    color += shine * lit * pow(max(0.0, dot(n, half_)), 28.0) * vec3(1.0, 0.95, 0.85) * 0.75;
    float edge = pow(1.0 - max(0.0, dot(n, -way)), 2.6) * smoothstep(0.0, 0.7, dot(n, rim) + 0.2);
    color += (sky * 0.8 + vec3(0.2, 0.3, 0.5)) * edge * 1.1 * open;
  }
  color = pow(color, vec3(0.92));
  ink = vec4(mix(color, color * color * (3.0 - 2.0 * color), 0.35), 1.0);
}`;
