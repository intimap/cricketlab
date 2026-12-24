import { PAINT } from "../poster/solids.js";

/** How the Y2K look's crowd moves: each spectator sways in his seat, and gets up when it's exciting enough for him. */

/** `life`: the time (s), how excited the ground is (0..1), then where a Mexican wave has got to (radians) and how high it is. */
const HEAT = `
uniform vec4 life;
float heat(vec2 at) {
  vec2 q = at - vec2(0.0, 10.06);
  float round_ = abs(mod(atan(q.x, q.y) - life.z + 3.14159, 6.28318) - 3.14159);
  return max(life.y, life.w * smoothstep(0.24, 0.1, round_));
}`;

/** One model drawn many times: a corner of it, then who this one is (y2k-crowd.js). */
export const CROWD_VERTEX = `
layout(location = 0) in vec3 at; layout(location = 1) in vec3 faces; layout(location = 2) in float part;
layout(location = 3) in vec4 place; layout(location = 4) in vec4 who; layout(location = 5) in vec4 wears;
uniform mat4 view; uniform float turned;
out vec3 world; out vec3 normal; flat out vec4 ink;
${HEAT}
vec3 unpacked(float c) { int i = int(c + 0.5); return vec3(i >> 16, (i >> 8) & 255, i & 255) / 255.0; }
void main() {
  vec3 foot = vec3(place.x * turned, place.y, 10.06 + (place.z - 10.06) * turned);
  float his = who.x, hot = heat(foot.xz), t = life.x;
  bool up = hot > 0.05 + 0.9 * fract(his * 7.31);
  // Everyone's here twice, watching and on his feet: only one of them's drawn.
  if (up != (who.z > 0.5)) { world = foot; normal = vec3(0, 1, 0); ink = vec4(0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = vec3(at.x * 1.12, at.y * who.y, at.z);
  float way = place.w, lift = 0.0;
  if (up) {
    // Some bounce, the rest rock from side to side; arms in the air wave.
    float beat = t * (5.0 + 2.5 * his) + his * 60.0;
    lift = fract(his * 13.7) < 0.6 ? abs(sin(beat)) * 0.26 * min(1.0, hot * 1.4) : 0.0;
    p.x += sin(t * (2.6 + 1.8 * his) + his * 40.0) * 0.11 * p.y + sin(beat * 1.3) * 0.3 * max(0.0, p.y - 1.25);
    way += sin(t * 1.1 + his * 20.0) * 0.2;
  } else {
    p.x += sin(t * (0.5 + 0.7 * his) + his * 40.0) * 0.05 * p.y;
    p.z += sin(t * (0.4 + 0.5 * his) + his * 90.0) * 0.04 * p.y;
    way += sin(t * (0.2 + 0.25 * his) + his * 50.0) * 0.3 * smoothstep(0.4, 1.0, p.y);
  }
  vec2 across = vec2(-cos(way), sin(way)), back = vec2(-sin(way), -cos(way));
  vec2 out_ = (across * p.x + back * p.z) * turned;
  world = foot + vec3(out_.x, p.y + lift, out_.y);
  vec2 n = (across * faces.x + back * faces.z) * turned;
  normal = vec3(n.x, faces.y, n.y);
  int k = int(part + 0.5);
  ink = vec4(k < 4 ? unpacked(wears[k]) : k == 4 ? unpacked(who.w) : vec3(0.35, 0.39, 0.43), ${PAINT.kit}.0);
  gl_Position = view * vec4(world, 1.0);
}`;

/** The people painted on a stadium's slopes of seats (render/poster/shaders.js crowd) move too: they get up, bounce and wave. */
export const livelySeats = (surface) =>
  surface.replace("vec3 crowd(vec3 seat", `${HEAT}\nvec3 crowd(vec3 seat`).replace(
    "if (hash(cell + 1.7) < 0.84) {",
    `float his = hash(cell + 5.3), hot = heat(at.xz);
  bool up = hot > 0.05 + 0.9 * fract(his * 7.31);
  f.x += sin(life.x * (up ? 3.0 + 2.0 * his : 0.6 + 0.6 * his) + his * 40.0) * (up ? 0.09 : 0.04);
  if (up) f.y -= 0.08 + 0.14 * abs(sin(life.x * (5.0 + 2.5 * his) + his * 60.0));
  if (up && hash(cell + 1.7) < 0.84 && f.y > 0.4 && f.y < 1.0 && abs(abs(f.x - 0.5) - 0.2 - f.y * 0.14) < 0.055) c = vec3(0.7, 0.48, 0.36);
  if (hash(cell + 1.7) < 0.84) {`,
  );
