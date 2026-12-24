/**
 * What's painted on the Y2K look's players, as an early-2000s model's textures had it: folds where cloth bunches,
 * seams, ribs on the pads, shading in the hollows and a face. Worked out from where on the part each pixel is:
 * `on` is metres across it, out of its front, and along it from its first end; `long_` how long it is.
 */
export const CLOTH = `
in vec3 on; flat in float long_;
float near(float d, float w) { d /= w; return exp(-d * d); }
// Ridges running round a limb: which way they slant, and how they wander.
float ridges(vec2 round_, float z, float often, float slant) {
  float w = z * often + round_.x * slant + noise(vec2(z * 14.0 + round_.y * 1.3, round_.x * 1.7 + 4.0)) * 5.0;
  return sin(w);
}
// How far the cloth stands out here (about -1 to 1).
float folds(int paint, vec2 round_, float z) {
  float left = long_ - z;
  if (paint == PAINT_thigh) return ridges(round_, z, 34.0, 2.6 * sign(round_.y)) * (near(left, 0.12) * 0.8 + near(z - 0.17, 0.06) * 0.8) + (noise(round_ * 2.4 + z * 2.0) - 0.5) * 0.9 * smoothstep(0.08, 0.2, z);
  if (paint == PAINT_shin) return ridges(round_, z, 40.0, 1.6) * (near(z, 0.1) * 0.7 + near(left, 0.12)) + (noise(round_ * 2.2 + z * 3.0 + 7.0) - 0.5) * 0.9;
  if (paint == PAINT_sleeve) return (ridges(round_, z, 42.0, 2.0) * near(left - 0.05, 0.06) * 0.7 + (noise(round_ * 2.6 + z * 5.0) - 0.5) * 0.7) * smoothstep(0.07, 0.13, z);
  if (paint == PAINT_hem || paint == PAINT_shirt) {
    // Both halves of the shirt share one set of folds, measured from the waist where they overlap: hanging
    // straight down to the hem, slanting in to the waist, and pulled towards the armpits.
    float w = paint == PAINT_hem ? z - long_ : z, side = abs(on.x);
    float wander = noise(vec2(on.x * 9.0 + on.y * 22.0, w * 7.0)) * 4.0;
    return (sin(on.x * 40.0 + wander) * smoothstep(-0.06, -0.2, w) * 0.5
      + sin(w * 38.0 - side * 24.0 + wander) * near(w + 0.01, 0.1) * smoothstep(0.02, 0.12, side) * 0.55
      + sin(w * 26.0 - side * 40.0 + wander) * smoothstep(0.06, 0.15, side) * near(w - 0.13, 0.06) * 0.45)
      * (1.0 - near(w, 0.03));
  }
  return 0.0;
}
// A team shirt's own pattern: darker panels down the sides and a light stripe where they meet. Whites have none.
vec3 panelled(vec3 c, float side, float edge) {
  float dyed = smoothstep(0.18, 0.4, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)));
  float soft = max(fwidth(side), 0.02);
  // (Under a pale shirt a darker shade of it looks like mud: charcoal instead.)
  float pale = smoothstep(0.45, 0.6, dot(c, vec3(0.3, 0.59, 0.11)));
  c = mix(c, mix(c * vec3(0.42, 0.42, 0.5), vec3(0.13, 0.15, 0.19), pale), dyed * smoothstep(edge - soft, edge + soft, side));
  float stripe = smoothstep(0.055 + soft, 0.055 - soft, abs(side - edge));
  return mix(c, vec3(0.93), dyed * 0.85 * stripe);
}
float blob(vec2 p, vec2 at, vec2 size) { p = (p - at) / size; return 1.0 - smoothstep(0.55, 1.15, length(p)); }
// A face on the front of the head: brows, eyes, mouth, and the hollows round them.
vec3 faced(int paint, vec3 c) {
  if (on.y < 0.0) return c;
  vec2 p = vec2(abs(on.x), on.z);
  vec3 dark = c * vec3(0.42, 0.34, 0.33);
  c = mix(c, dark, 0.55 * blob(p, vec2(0.031, 0.077), vec2(0.024, 0.017)));
  c = mix(c, dark, 0.3 * blob(p, vec2(0.057, 0.024), vec2(0.02, 0.04)) + 0.35 * blob(p, vec2(0.0, 0.026), vec2(0.022, 0.008)));
  c = mix(c, c * vec3(1.12, 0.96, 0.92), 0.6 * blob(p, vec2(0.042, 0.047), vec2(0.018, 0.014)));
  float jaw = smoothstep(0.045, 0.012, p.y - p.x * 0.75) * smoothstep(0.012, 0.02, length((p - vec2(0.0, 0.004)) * vec2(0.6, 1.3)));
  float lip = blob(p, vec2(0.0, 0.019), vec2(0.034, 0.009));
  vec3 beard = vec3(0.1, 0.065, 0.045);
  if (paint == PAINT_stubble) c = mix(c, beard, 0.3 * max(jaw, lip));
  if (paint == PAINT_beard) c = mix(c, beard, 0.85 * max(jaw, lip));
  if (paint == PAINT_moustache) c = mix(c, beard, 0.85 * lip);
  c = mix(c, vec3(0.88, 0.86, 0.82), blob(p, vec2(0.031, 0.073), vec2(0.0145, 0.0068)));
  c = mix(c, vec3(0.09, 0.05, 0.03), blob(p, vec2(0.031, 0.0735), vec2(0.0068, 0.0072)));
  c = mix(c, dark * 0.5, blob(p, vec2(0.032, 0.0805), vec2(0.018, 0.0036)));
  c = mix(c, vec3(0.09, 0.06, 0.045), 0.85 * blob(p, vec2(0.033, 0.0935 + (p.x - 0.03) * 0.12), vec2(0.02, 0.0052)));
  c = mix(c, c * vec3(0.72, 0.42, 0.4), 0.75 * blob(p, vec2(0.0, 0.004), vec2(0.023, 0.0075)));
  c = mix(c, dark * 0.55, blob(p, vec2(0.0, 0.0045), vec2(0.024, 0.0022)));
  return c;
}
// The part's own colour here, and its way out bent by the folds.
vec3 painted(int paint, vec3 own, inout vec3 n) {
  float px = max(max(fwidth(on.x), fwidth(on.y)), fwidth(on.z)), shown = 1.0 - smoothstep(0.01, 0.035, px);
  vec2 round_ = normalize(on.xy + 1e-5);
  float left = long_ - on.z;
  if (paint == PAINT_face || paint == PAINT_stubble || paint == PAINT_beard || paint == PAINT_moustache) return mix(own, faced(paint, own), 1.0 - smoothstep(0.008, 0.026, px));
  if (paint == PAINT_hem || paint == PAINT_shirt) own = panelled(own, abs(round_.x), 0.86);
  if (paint == PAINT_thigh || paint == PAINT_shin) own = panelled(own, abs(round_.x), 1.0);
  float h = folds(paint, round_, on.z) * shown;
  // Hollows are painted darker and ridges lighter, as well as catching the light.
  own *= 1.0 + 0.22 * h;
  vec3 dx = dFdx(world), dy = dFdy(world), r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  n = normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * 0.011 * shown + 1e-9);
  // Under the shirt, between the legs, in the armpits: where little light gets.
  if (paint == PAINT_thigh) own *= 1.0 - 0.2 * near(on.z - 0.17, 0.06);
  if (paint == PAINT_shin) own *= 1.0 - 0.22 * near(on.z - 0.05, 0.05);
  if (paint == PAINT_hem || paint == PAINT_shirt) {
    // Broad enough to read from the batting camera: his sides, the small of his back, the line of his spine, and
    // the light on his shoulder blades.
    float w = paint == PAINT_hem ? on.z - long_ : on.z, back = smoothstep(0.02, -0.03, on.y);
    own *= 1.0 - 0.25 * smoothstep(0.6, 1.0, abs(round_.x)) * smoothstep(0.24, 0.1, w);
    own *= 1.0 - back * (0.2 * near(on.x, 0.02) * smoothstep(-0.1, 0.0, w) * smoothstep(0.24, 0.12, w) + 0.09 * near(w + 0.02, 0.09));
    own *= 1.0 + back * 0.17 * blob(vec2(abs(on.x), w), vec2(0.075, 0.17), vec2(0.06, 0.08));
    own *= 1.0 - 0.07 * near(w + 0.03, 0.08) * (1.0 - back);
    // His chest, and the shade below it.
    own *= 1.0 + (1.0 - back) * (0.08 * blob(vec2(abs(on.x), w), vec2(0.07, 0.21), vec2(0.075, 0.07)) - 0.12 * blob(vec2(abs(on.x), w), vec2(0.07, 0.1), vec2(0.08, 0.045)));
  }
  if (paint == PAINT_sleeve) own *= (1.0 - 0.3 * shown * near(left - 0.012, 0.004));
  if (paint == PAINT_shirt) {
    float front = step(0.0, on.y);
    // The placket down the middle.
    own *= 1.0 - 0.32 * front * shown * near(abs(on.x) - 0.011, 0.0028) * step(long_ * 0.45, on.z);
  }
  if (paint == PAINT_hem) own *= 1.0 - 0.25 * shown * near(on.z + 0.008, 0.003);
  if (paint == PAINT_skin) own *= vec3(1.0, 0.985, 0.97) * (0.95 + 0.1 * noise(vec2(round_.x * 2.0, on.z * 12.0)));
  if (paint == PAINT_hair) own *= 0.72 + 0.56 * noise(vec2(atan(on.x, on.y) * 16.0, on.z * 26.0));
  if (paint == PAINT_boot) own *= world.y < 0.017 ? vec3(0.3, 0.3, 0.34) : vec3(1.0 - 0.2 * near(world.y - 0.022, 0.006));
  if (paint == PAINT_glove) own *= 1.0 - 0.4 * shown * smoothstep(0.55, 0.95, abs(sin(on.z * 105.0)));
  if (paint == PAINT_pad) own *= 1.0 - 0.42 * shown * (on.y > -0.02 ? smoothstep(0.86, 0.99, abs(sin(on.x * 80.0))) : 0.0);
  if (paint == PAINT_shell) own *= 1.0 - 0.12 * shown * near(on.x, 0.003);
  return own;
}`;
