// Options B and C: the same 3D models through two finishes. "solid" is drawn small, with crisp pixels, lit
// facets and dark outlines; "poster" is drawn full size in a handful of flat inks on paper.
import { program, texture, target, FULLSCREEN } from "./gl.js";
import { Capsules, CAPSULE_FLOATS, addFigure, addProps, groundSolids } from "./solids.js";
import { skyAt, skylineBytes, SKYLINE_GLSL, LAMPS } from "./sky.js";
import { inksAt } from "./inks.js";
import * as M from "./matrix.js";

const VERTEX = `
layout(location = 0) in vec3 at; layout(location = 1) in vec3 normal; layout(location = 2) in vec4 paint;
layout(location = 3) in vec4 endA; layout(location = 4) in vec4 endB; layout(location = 5) in vec4 capPaint; layout(location = 6) in vec4 wide;
uniform mat4 view; uniform int kind;
out vec3 world; out vec3 bent; flat out vec4 what;
void main() {
  if (kind == 0) { world = at; bent = normal; what = paint; }
  else {
    // A capsule: 'at' is a point on a unit one, its z saying which end it belongs to.
    vec3 along = endB.xyz - endA.xyz; float l = length(along);
    vec3 axis = l > 1e-4 ? along / l : vec3(0, 1, 0);
    vec3 side = wide.xyz - axis * dot(wide.xyz, axis);
    if (dot(side, side) < 1e-3) side = abs(axis.x) < 0.8 ? cross(axis, vec3(1, 0, 0)) : cross(axis, vec3(0, 0, 1));
    side = normalize(side);
    vec3 depth = cross(side, axis);
    float end = step(0.0, at.z);
    float r = mix(endA.w, endB.w, end);
    vec3 round_ = side * normal.x * wide.w + depth * normal.y + axis * normal.z;
    world = mix(endA.xyz, endB.xyz, end) + round_ * r;
    bent = normalize(side * normal.x / wide.w + depth * normal.y + axis * normal.z);
    what = capPaint;
  }
  gl_Position = view * vec4(world, 1.0);
}`;

const GROUND = `
float line_(float d, float w) { return 1.0 - step(w, abs(d)); }
// What's painted on the turf at (x, z): 0 grass, 1 dark stripe, 2 pitch, 3 white line, 4 rope, 5 beyond.
int turf(vec2 p) {
  float r = length(p - vec2(0.0, 10.06));
  if (r > 66.0) return r < 66.35 ? 4 : 5;
  vec2 q = abs(p - vec2(0.0, 10.06));
  float w = 0.03;
  if (q.x < 1.53 && line_(q.y - 8.84, w) > 0.0) return 3;
  if (q.x < 1.32 && line_(q.y - 10.06, w) > 0.0) return 3;
  if (line_(q.x - 1.32, w) > 0.0 && q.y > 8.84 && q.y < 11.28) return 3;
  if (q.x < 1.53 && q.y < 11.3) return 2;
  return mod(floor((p.x + 1.8) / 3.6), 2.0) < 0.5 ? 0 : 1;
}`;

const SHADOW_GLSL = `
uniform highp sampler2DShadow shadows; uniform mat4 lightView;
float shadowAt(vec3 p, vec3 n) {
  vec4 s = lightView * vec4(p + n * 0.03, 1.0);
  vec3 q = s.xyz * 0.5 + 0.5;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
  return texture(shadows, vec3(q.xy, q.z - 0.0012));
}`;

const SOLID = `
in vec3 world; in vec3 bent; flat in vec4 what;
layout(location = 0) out vec4 colour; layout(location = 1) out vec4 about;
uniform vec3 eye, sun, sunColour, ambient, top, foot, shadowFrom; uniform float mist, lampsOn, poster; uniform vec3 lampAt[4]; uniform vec3 inks[26]; uniform vec3 posterLight;
${SKYLINE_GLSL}${GROUND}${SHADOW_GLSL}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 n = normalize(bent);
  int ink = int(what.w + 0.5);
  vec3 base = what.rgb;
  int mark = -1;
  float dist = length(world - eye);
  if (ink == 8) {
    mark = turf(world.xz);
    base = mark == 0 ? vec3(0.12, 0.27, 0.035) : mark == 1 ? vec3(0.08, 0.2, 0.028) : mark == 2 ? vec3(0.56, 0.44, 0.24)
         : mark == 3 ? vec3(0.9) : mark == 4 ? vec3(0.85, 0.82, 0.7) : vec3(0.1, 0.27, 0.05);
    vec2 cell = floor(world.xz * (mark == 2 ? 9.0 : 5.0));
    if (dist < 45.0) base *= 0.9 + 0.2 * hash(cell);
  }
  float thrown = shadowAt(world, n);
  if (poster > 0.5) {
    // Flat inks: a surface is either in the light or in the shadow, nothing between.
    float lit = step(0.08, dot(n, posterLight)) * thrown;
    float far = step(95.0, length(world.xz - vec2(0.0, 10.0)));
    int i = ink;
    vec3 c;
    if (ink == 8) {
      lit = thrown * step(0.4, overSkyline(world, posterLight));
      c = mark == 2 ? (lit > 0.5 ? inks[8] : inks[9]) : mark == 3 || mark == 4 ? (lit > 0.5 ? inks[0] : inks[1])
        : lit > 0.5 ? (mark == 1 ? inks[17] : inks[16]) : inks[18];
    } else if (ink == 9) c = mix(inks[1], vec3(1.0, 0.97, 0.8), lampsOn);
    else c = lit > 0.5 ? inks[i * 2] : inks[i * 2 + 1];
    if (ink == 5 && far > 0.5) c = lit > 0.5 ? inks[19] : inks[20];
    colour = vec4(c, 1.0);
    about = vec4(n * 0.5 + 0.5, float(ink + 1) / 16.0);
    return;
  }
  // Lit in steps, as a machine with few colours would have done it.
  float open = overSkyline(world, sun);
  float bySun = 1.0 - smoothstep(0.0, 0.4, lampsOn);
  float facing = max(0.0, dot(n, sun));
  if (ink == 8) facing = max(facing, 0.34 * smoothstep(0.0, 0.1, sun.y));
  facing = floor(facing * 5.0 + 0.5) / 5.0;
  vec3 light = ambient * (0.72 + 0.3 * n.y) * (ink < 8 && dist < 50.0 ? 1.7 : 1.15) + sunColour * facing * 1.05 * open * mix(1.0, thrown, bySun);
  light += vec3(0.30, 0.40, 0.14) * (ambient * 0.3 + sunColour * 0.12) * max(0.0, 0.4 - n.y);
  if (lampsOn > 0.0) for (int i = 0; i < 4; i++) {
    vec3 to = lampAt[i] - world; vec3 l = normalize(to);
    float k = floor(max(0.0, dot(n, l)) * 5.0 + 0.5) / 5.0;
    light += vec3(1.0, 0.97, 0.86) * lampsOn * 0.6 * k * mix(0.12, 1.0, smoothstep(68.0, 8.0, length(world.xz - vec2(0.0, 9.0)))) * (i == 0 ? thrown : 1.0);
  }
  if (what.w < 7.5 && dist < 50.0) {
    vec3 back = normalize(eye - world);
    float rim = step(0.62, 1.0 - abs(dot(n, back))) * step(0.0, dot(n, normalize(vec3(sun.x, max(sun.y, 0.3), 0.0))));
    light += sunColour * rim * 0.8 * open * bySun * step(dot(back, sun), 0.2);
  }
  vec3 c = base * light;
  if (ink == 9) c = mix(base * light, vec3(3.0, 2.9, 2.4), lampsOn);
  float haze = 1.0 - exp(-max(0.0, dist - 40.0) * (0.0006 + mist * 0.0040));
  c = mix(c, mix(foot * 0.7, ambient * 1.5, 0.4), clamp(haze, 0.0, 0.8));
  colour = vec4(c, 1.0);
  about = vec4(n * 0.5 + 0.5, float(ink + 1) / 16.0);
}`;

const SKY = `
in vec2 uv; layout(location = 0) out vec4 colour; layout(location = 1) out vec4 about;
uniform vec3 across, upward, ahead; uniform vec3 sun, sunColour, ambient, top, foot; uniform float lampsOn, poster, time; uniform vec3 inks[26]; uniform vec3 posterLight;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 s = uv * 2.0 - 1.0;
  vec3 way = normalize(ahead + across * s.x + upward * s.y);
  about = vec4(0.5, 0.5, 0.5, 0.0);
  if (poster > 0.5) {
    // A great flat sun with rays, and long bars of cloud.
    vec3 disc = normalize(vec3(0.17, 0.205, 1.0));
    float d = acos(clamp(dot(way, disc), -1.0, 1.0));
    vec3 c = inks[22];
    vec2 off = vec2(dot(way, normalize(cross(disc, vec3(0, 1, 0)))), way.y - disc.y);
    float ray = step(0.5, fract(atan(off.y, off.x) * 22.0 / 6.2831853 + 0.25));
    if (ray > 0.5) c = inks[23];
    if (d < 0.21) c = inks[24];
    if (d < 0.155) c = inks[25];
    float band = way.y * 17.0;
    float bar = noise(normalize(way.xz) * 3.4 + vec2(floor(band) * 9.0 + time * 0.01, floor(band) * 5.0));
    if (way.y > 0.03 && way.y < 0.62 && bar > 0.63 + 0.25 * abs(fract(band) - 0.5) * 2.0) c = inks[21];
    colour = vec4(c, 1.0);
    return;
  }
  vec3 c = mix(foot, top, floor(pow(clamp(way.y * 3.0, 0.0, 1.0), 0.7) * 9.0 + 0.5) / 9.0);
  float toSun = max(0.0, dot(way, sun));
  c += sunColour * (step(0.9988, toSun) * 3.0 + pow(toSun, 30.0) * 0.25);
  vec2 at = way.xz / max(0.06, way.y + 0.12) * 1.5 + vec2(time * 0.006, 0.0);
  float body = noise(at) * 0.6 + noise(at * 2.3 + 5.0) * 0.4;
  c = mix(c, ambient * 1.3 + foot * 0.25 + sunColour * 0.18, step(0.6, body) * 0.7 * step(0.02, way.y));
  c += step(0.997, hash(floor(way.xy * 300.0))) * lampsOn;
  colour = vec4(c, 1.0);
}`;

const FINISH_SOLID = `in vec2 uv; out vec4 colour; uniform sampler2D src, about, depthMap; uniform vec2 size, range;
float bayer(ivec2 p) { int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return float(m[(p.y & 3) * 4 + (p.x & 3)]) / 16.0 - 0.47; }
float far(vec2 p) { float z = texture(depthMap, p).r * 2.0 - 1.0; return 2.0 * range.x * range.y / (range.y + range.x - z * (range.y - range.x)); }
void main() {
  vec3 c = texture(src, uv).rgb;
  float d = far(uv); vec4 a = texture(about, uv);
  // An outline sits on whatever is behind, just outside the nearer thing.
  float edge = 0.0, crease = 0.0;
  vec2 px = 1.0 / size;
  for (int i = 0; i < 4; i++) {
    vec2 o = i == 0 ? vec2(px.x, 0) : i == 1 ? vec2(-px.x, 0) : i == 2 ? vec2(0, px.y) : vec2(0, -px.y);
    float e = far(uv + o); vec4 b = texture(about, uv + o);
    bool person = abs(b.a * 16.0 - 9.0) > 0.5 && b.a > 0.0;
    if (person && e < 48.0 && d - e > 0.25 + e * 0.012) edge = 1.0;
    if (e < 40.0 && abs(b.a - a.a) > 0.03 && d <= e && abs(a.a * 16.0 - 9.0) > 0.5) crease = max(crease, 0.3);
    if (e < 26.0 && dot(a.rgb * 2.0 - 1.0, b.rgb * 2.0 - 1.0) < 0.25 && d <= e) crease = max(crease, 0.28);
  }
  c *= 1.0 - max(edge * 0.82, crease);
  c = c * (1.0 + c * 0.12) / (1.0 + c * 0.55);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2)) * 1.12;
  colour = vec4(floor(c * 18.0 + 0.5 + bayer(ivec2(gl_FragCoord.xy)) * 0.9) / 18.0, 1.0);
}`;

const FINISH_POSTER = `in vec2 uv; out vec4 colour; uniform sampler2D src, about, depthMap; uniform vec2 size, range; uniform vec3 paper; uniform float time;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 px = uv * size;
  // Edges wander very slightly, as cut stencils do; four samples smooth them.
  vec2 wander = (vec2(noise(px * 0.11), noise(px * 0.11 + 40.0)) - 0.5) * 1.1;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) c += texture(src, uv + (wander + vec2(i & 1, i >> 1) * 0.6 - 0.3) / size).rgb;
  c *= 0.25;
  // Litho grain: the ink sits unevenly and the paper shows through in specks.
  float grain = noise(px * 0.9) * 0.6 + noise(px * 0.35 + 9.0) * 0.4;
  c = mix(c, paper, smoothstep(0.70, 0.95, grain) * 0.34);
  c *= 0.965 + 0.07 * noise(px * vec2(0.02, 0.6));
  colour = vec4(c, 1.0);
}`;

const DEPTH_ONLY = `void main() {}`;

/** A unit capsule: rings of `n` corners from pole to pole, flat-shaded or smooth. z's sign says which end. */
function capsuleMesh(n, rings) {
  const out = [];
  const at = (i, k) => {
    // Rows 0..rings are the near cap, the rest the far one, doubled at the equator so the sides stay straight.
    const lat = k <= rings ? -Math.PI / 2 + (k / rings) * (Math.PI / 2) : ((k - rings - 1) / rings) * (Math.PI / 2);
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(lat);
    return { p: k <= rings ? -1 : 1, n: [Math.cos(a) * c, Math.sin(a) * c, Math.sin(lat)] };
  };
  for (let k = 0; k < rings * 2 + 1; k++)
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
      for (const v of [a, b, c, a, c, d]) out.push(0, 0, v.p, ...v.n);
    }
  return new Float32Array(out);
}

export function makeSolid(gl, style) {
  const poster = style === "poster";
  const W = poster ? 1280 : 640;
  const H = poster ? 640 : 320;
  const SHADOW = poster ? 2048 : 1024;
  const paint = program(gl, VERTEX, SOLID);
  const depthOnly = program(gl, VERTEX, DEPTH_ONLY);
  const sky = program(gl, FULLSCREEN, SKY);
  const finish = program(gl, FULLSCREEN, poster ? FINISH_POSTER : FINISH_SOLID);
  const skylineMap = texture(gl, 360, 1, { data: skylineBytes(), linear: true, repeat: true });
  const float = !!gl.getExtension("EXT_color_buffer_float");
  const src = texture(
    gl,
    W,
    H,
    float && !poster ? { internal: gl.R11F_G11F_B10F, format: gl.RGB, type: gl.HALF_FLOAT } : { linear: poster },
  );
  const about = texture(gl, W, H);
  const depthMap = texture(gl, W, H, { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT });
  const scene = target(gl, W, H, [src, about]);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthMap, 0);
  const shadowMap = texture(gl, SHADOW, SHADOW, {
    internal: gl.DEPTH_COMPONENT24,
    format: gl.DEPTH_COMPONENT,
    type: gl.UNSIGNED_INT,
    linear: true,
  });
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const shade = target(gl, SHADOW, SHADOW, []);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0);
  gl.drawBuffers([gl.NONE]);

  const world = groundSolids();
  const turf = [];
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ])
    turf.push(x * 420, 0, z * 420, 0, 1, 0, 0, 0, 0, 8);
  const faces = new Float32Array(world.faces.length + turf.length);
  faces.set(world.faces);
  faces.set(turf, world.faces.length);

  const attribute = (i, n, stride, at, each = 0) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, at * 4);
    gl.vertexAttribDivisor(i, each);
  };
  const facesVao = gl.createVertexArray();
  gl.bindVertexArray(facesVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, faces, gl.STATIC_DRAW);
  attribute(0, 3, 10, 0);
  attribute(1, 3, 10, 3);
  attribute(2, 4, 10, 6);
  const capsuleVao = (mesh, data, usage) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    attribute(0, 3, 6, 0);
    attribute(1, 3, 6, 3);
    const instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    for (let i = 0; i < 4; i++) attribute(3 + i, 4, CAPSULE_FLOATS, i * 4, 1);
    return { vao, instances, corners: mesh.length / 6 };
  };
  const scenery = world.capsules;
  const still = capsuleVao(
    capsuleMesh(poster ? 9 : 7, 2),
    scenery.data.subarray(0, scenery.count * CAPSULE_FLOATS),
    gl.STATIC_DRAW,
  );
  const people = new Capsules(700);
  const moving = capsuleVao(capsuleMesh(poster ? 16 : 10, poster ? 4 : 3), people.data, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(null);
  const empty = gl.createVertexArray();

  const drawPeople = (p) => {
    p.i("kind", 1);
    gl.bindVertexArray(moving.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, moving.corners, people.count);
  };

  return {
    width: W,
    height: H,
    draw(state, time, clock, camera) {
      const s = skyAt(time);
      people.clear();
      for (const f of state.figures) addFigure(people, f);
      addProps(people, state);
      gl.bindBuffer(gl.ARRAY_BUFFER, moving.instances);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, people.data, 0, people.count * CAPSULE_FLOATS);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);

      // The poster's light never drops below a slant that throws good long shapes.
      const flat = M.unit([0.82 * (camera.lightFrom ?? 1), Math.min(0.85, Math.max(0.5, s.sun[1])), 0.12]);
      const lamp = M.unit([LAMPS[0].x, LAMPS[0].y, LAMPS[0].z - 10]);
      const slant = s.sun[1] > 0.06 ? s.sun : M.unit([s.sun[0], 0.06, s.sun[2]]);
      const from = poster ? flat : s.lamps > 0.2 ? lamp : slant;
      const lightView = M.sunView(from, [0, 0, 9], 27);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      shade.bind();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      depthOnly.use();
      depthOnly.m("view", lightView);
      drawPeople(depthOnly);

      scene.bind();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const lens = M.lens(camera, W / H);
      const inks = inksAt(time);
      const common = (p) => {
        p.f("sun", ...s.sun);
        p.f("sunColour", ...s.sunColour);
        p.f("ambient", ...s.ambient);
        p.f("top", ...s.top);
        p.f("foot", ...s.foot);
        p.f("lampsOn", s.lamps);
        p.f("poster", poster ? 1 : 0);
        p.f("posterLight", ...flat);
        p.v3s("inks", inks);
      };
      gl.disable(gl.DEPTH_TEST);
      sky.use();
      common(sky);
      sky.f("time", clock);
      sky.f("ahead", ...lens.ahead);
      sky.f("across", ...lens.across);
      sky.f("upward", ...lens.upward);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
      paint.use();
      common(paint);
      paint.f("mist", s.mist);
      paint.f("eye", ...camera.eye);
      paint.m("view", lens.view);
      paint.m("lightView", lightView);
      paint.tex("shadows", 0, shadowMap);
      paint.tex("skylineMap", 1, skylineMap);
      paint.v3s("lampAt", new Float32Array(LAMPS.flatMap((l) => [l.x, l.y, l.z])));
      drawPeople(paint);
      paint.i("kind", 0);
      gl.bindVertexArray(facesVao);
      gl.drawArrays(gl.TRIANGLES, 0, faces.length / 10);
      paint.i("kind", 1);
      gl.bindVertexArray(still.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, still.corners, scenery.count);

      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      finish.use();
      finish.tex("src", 0, src);
      finish.tex("about", 1, about);
      finish.tex("depthMap", 2, depthMap);
      finish.f("size", W, H);
      finish.f("range", M.NEAR, M.FAR);
      finish.f("paper", 0.96, 0.92, 0.82);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
  };
}
