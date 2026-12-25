import { COMMON_NOISE } from "../poster/shaders.js";
import { MODEL_SURFACE } from "./y2k-model-shader.js";

/**
 * The Y2K look's portraits: the players' own models (y2k-models.js) lit like a console's character screen, over a backdrop
 * in his colour. What's in one is set by y2k-busts.js.
 */

/** The backdrop: his colour lit from behind, with a grid and a sweep of light. */
export const BACKDROP_FRAGMENT = `
in vec2 uv; out vec4 ink; uniform vec3 sky;
void main() {
  vec2 at = uv * 2.0 - 1.0, g = at - vec2(0.25, 0.3);
  vec3 back = mix(sky * 1.25 + 0.1, sky * 0.16 + vec3(0.0, 0.01, 0.05), smoothstep(0.0, 1.5, length(g)));
  back += 0.05 * (step(0.93, fract(at.x * 5.0)) + step(0.93, fract(at.y * 5.0)));
  back += vec3(0.16, 0.22, 0.32) * smoothstep(0.12, 0.0, abs(at.x * 0.7 + at.y - 0.95));
  ink = vec4(back, 1.0);
}`;

export const BUST_FRAGMENT = `
in vec3 world; in vec3 normal; out vec4 ink;
uniform vec3 eye, sky, coat, shirt, tie; uniform int tailored;
${COMMON_NOISE}${MODEL_SURFACE}
// A commentator's jacket, open on a shirt and tie: painted on the players' shirt.
vec3 jacket() {
  float x = abs(built.x), open_ = (built.y - 1.235) * 0.20;
  if (built.z > 0.0) return coat;
  if (x < open_) return x < 0.013 + (1.53 - built.y) * 0.06 ? tie * (0.92 + 0.16 * step(0.5, fract((built.y + built.x * 0.7) * 34.0))) : shirt * 0.96;
  // Its lapels, with a notch.
  float lapel = open_ + 0.034 + 0.10 * max(0.0, built.y - 1.42);
  if (x < lapel) return coat * (x < open_ + 0.003 || x > lapel - 0.003 ? 0.55 : abs(built.y - 1.455 + x * 0.35) < 0.003 ? 0.5 : 1.22);
  return coat;
}
void main() {
  int made = int(one.z + 0.5); float open_; vec3 n;
  vec3 own = dressedIn(made, n, open_);
  if (tailored == 1 && made == MADE_shirt) { own = base.a < 0.5 ? jacket() : length(built.xz - vec2(0.0, -0.016)) > 0.080 ? coat * 1.12 : shirt * 0.98; }
  vec3 to = normalize(eye - world), key = normalize(vec3(0.62, 0.55, 0.75)), back = normalize(vec3(-0.9, 0.3, -0.6));
  bool skin = made == MADE_face || made == MADE_skin;
  float lit = smoothstep(skin ? -0.45 : -0.2, 0.95, dot(n, key));
  vec3 light = vec3(0.86, 0.80, 0.70) * lit + mix(vec3(0.20, 0.17, 0.21), vec3(0.34, 0.39, 0.50), n.y * 0.5 + 0.5);
  if (skin) light = mix(light, light * vec3(1.06, 0.97, 0.94), 1.0 - lit);
  vec3 c = own * light * mix(0.4, 1.0, open_);
  float gloss = made == MADE_shell ? 0.55 : made == MADE_steel ? 0.8 : skin ? 0.10 : made == MADE_locks ? 0.12 : 0.03;
  c += gloss * open_ * lit * pow(max(0.0, dot(n, normalize(key + to))), made == MADE_shell ? 40.0 : 18.0) * vec3(1.0, 0.95, 0.85);
  float edge = pow(1.0 - max(0.0, dot(n, to)), 2.6) * smoothstep(0.0, 0.7, dot(n, back) + 0.2);
  c += (sky * 0.7 + vec3(0.2, 0.28, 0.45)) * edge * open_;
  ink = vec4(mix(c, c * c * (3.0 - 2.0 * c), 0.35), 1.0);
}`;
