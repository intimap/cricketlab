// Option A, lit pixels: the game's own pixel art, lit live on the graphics card. The ground's picture already
// knows how far off each pixel is and which way it faces; the players get theirs from their outlines.
import { program, texture, upload, target, FULLSCREEN } from "./gl.js";
import { groundLayers, figureLayers, W, H } from "./today.js";
import { skyAt, skylineBytes, SKYLINE_GLSL, LAMPS } from "./sky.js";

const FIGURES = 8;
/** The ground picture is drawn this many rows up. */
const ROWS_UP = 24;

const LIGHT = `
in vec2 uv; out vec4 colour;
uniform sampler2D ground, groundDepth, groundNormal, figures, owners, soft;
uniform vec3 eye, right, up, forward; uniform vec4 lens;
uniform vec3 sun, sunColour, ambient, top, foot; uniform float mist, lampsOn, time;
uniform vec3 lampAt[4];
uniform vec4 figure[${FIGURES}]; // x, z, feet x, feet y (px)
uniform vec4 figureB[${FIGURES}]; // px per metre, height, 1 for the ball
uniform int count;
${SKYLINE_GLSL}
const vec3 LAMP = vec3(1.0, 0.97, 0.86);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.15; }

// Each player is a flat cut-out facing the camera: follow the light back to his plane and look at his picture there.
float throughFigures(vec3 p, vec3 l, int self) {
  float lit = 1.0;
  if (abs(l.z) < 0.02) return 1.0;
  for (int i = 0; i < count; i++) {
    if (i == self) continue;
    float t = (figure[i].y - p.z) / l.z;
    if (t <= 0.02) continue;
    vec3 q = p + l * t;
    float tall = figureB[i].y;
    if (q.y < 0.0 || q.y > tall * 1.35 || abs(q.x - figure[i].x) > 1.5) continue;
    vec2 at = figure[i].zw + vec2(q.x - figure[i].x, -q.y) * figureB[i].x;
    vec2 st = vec2(at.x / ${W}.0, at.y / ${H}.0);
    if (st.x < 0.0 || st.x > 1.0 || st.y < 0.0 || st.y > 1.0) continue;
    vec4 o = texture(owners, st);
    if (o.a > 0.5 && int(o.r * 255.0 / 24.0 + 0.5) == i + 1) lit *= 0.0;
  }
  return lit;
}

vec3 sky(vec3 way) {
  float h = clamp(way.y * 3.4, 0.0, 1.0);
  vec3 c = mix(foot, top, pow(h, 0.7));
  float toSun = max(0.0, dot(way, sun));
  c += sunColour * (pow(toSun, 900.0) * 6.0 + pow(toSun, 40.0) * 0.22 + pow(toSun, 6.0) * 0.1);
  // Clouds catch the sun on the side towards it.
  vec2 at = way.xz / max(0.05, way.y + 0.12) * vec2(1.1, 0.9) + vec2(time * 0.006, 0.0);
  float body = fbm(at * 1.6), lee = fbm(at * 1.6 + sun.xz * 0.22);
  float cloud = smoothstep(0.5, 0.68, body);
  vec3 lined = ambient * 1.25 + foot * 0.25 + sunColour * (0.12 + 1.3 * max(0.0, body - lee));
  c = mix(c, lined, cloud * 0.75 * smoothstep(0.0, 0.12, way.y));
  vec2 cell = floor(way.xy * 260.0);
  c += step(0.9965, hash(cell)) * lampsOn * (0.4 + 0.6 * hash(cell + 9.0)) * (1.0 - cloud);
  return c;
}

void main() {
  vec2 px = vec2(uv.x * ${W}.0, (1.0 - uv.y) * ${H}.0);
  vec2 st = px / vec2(${W}.0, ${H}.0);
  vec2 lookAt = vec2((px.x - lens.z) / lens.x, -(px.y + ${ROWS_UP}.0 - lens.w) / lens.y);
  vec3 ray = right * lookAt.x + up * lookAt.y + forward;
  vec3 way = normalize(ray);
  ivec2 g = ivec2(px.x, px.y + ${ROWS_UP}.0);
  float depth = texelFetch(groundDepth, g, 0).r;
  vec4 n4 = texelFetch(groundNormal, g, 0);
  vec4 fig = texture(figures, st);
  vec4 own = texture(owners, st);
  bool isFigure = fig.a > 0.5;
  vec3 c;
  float dist;
  if (!isFigure && depth <= 0.0) {
    c = sky(way);
    dist = 260.0;
    c = mix(c, foot, mist * 0.5 * exp(-max(0.0, way.y) * 9.0));
    colour = vec4(c, 1.0);
    return;
  }
  vec3 p, n, albedo;
  int self = -1;
  float glow = 0.0, edge = 0.0;
  float fromLayer = 0.0;
  if (isFigure) {
    self = clamp(int(own.r * 255.0 / 24.0 + 0.5) - 1, 0, ${FIGURES - 1});
    vec4 f = figure[self]; vec4 b = figureB[self];
    p = vec3(f.x + (px.x - f.z) / b.x, max(0.02, (f.w - px.y) / b.x), f.y);
    dist = f.y - eye.z;
    // Round him out from his blurred outline: steep where it falls away, flat in the middle.
    vec2 e = vec2(1.5 / ${W}.0, 1.5 / ${H}.0);
    vec2 slope = vec2(texture(soft, st + vec2(e.x, 0)).a - texture(soft, st - vec2(e.x, 0)).a,
                      texture(soft, st - vec2(0, e.y)).a - texture(soft, st + vec2(0, e.y)).a);
    // His colours carry the folds and limbs inside the outline.
    vec3 w = vec3(0.3, 0.55, 0.15);
    slope += 0.35 * vec2(dot(texture(soft, st + vec2(e.x, 0)).rgb - texture(soft, st - vec2(e.x, 0)).rgb, w),
                         dot(texture(soft, st - vec2(0, e.y)).rgb - texture(soft, st + vec2(0, e.y)).rgb, w));
    vec2 bend = clamp(-slope * 4.2, -0.97, 0.97);
    n = normalize(vec3(bend, -sqrt(max(0.05, 1.0 - min(0.95, dot(bend, bend))))));
    albedo = pow(fig.rgb / fig.a, vec3(2.2));
    edge = 1.0 - smoothstep(0.45, 0.86, texture(soft, st).a);
    if (b.z > 0.5) glow = 0.12;
  } else {
    p = eye + ray * depth;
    dist = depth;
    n = normalize(n4.xyz * 255.0 / 127.0 - 1.0);
    albedo = pow(texelFetch(ground, g, 0).rgb, vec3(2.2));
    fromLayer = floor(n4.a * 255.0 / 16.0 + 0.5);
  }
  // Bring back the ground's colour that midday's picture has baked in.
  albedo *= 0.92;
  bool leafy = fromLayer == 1.0;
  // The painted turf is brighter than real grass: under live light it would glow.
  if (!isFigure && fromLayer == 6.0) albedo = mix(albedo, albedo * vec3(0.95, 0.72, 0.8), step(albedo.r * 1.25, albedo.g));

  float sunLit = overSkyline(p, sun);
  if (depth < 60.0 || isFigure) sunLit *= throughFigures(p, sun, self);
  float facing = dot(n, sun);
  float direct = leafy ? 0.35 + 0.65 * max(0.0, facing) : max(0.0, facing);
  // Flat grass still catches a low sun: the blades stand up.
  bool grass = !isFigure && n.y > 0.9;
  if (grass) direct = max(direct, 0.34 * smoothstep(0.0, 0.1, sun.y));
  if (isFigure) direct = max(0.0, facing) * 0.75 + edge * smoothstep(-0.1, 0.5, dot(normalize(n.xy + 1e-4), normalize(sun.xy + 1e-4))) * (sun.z > 0.0 ? 1.9 : 0.4);
  vec3 light = ambient * (isFigure ? 1.25 + 0.4 * n.y : 0.62 + 0.38 * n.y) + sunColour * direct * sunLit;
  // Light off the turf, up under everyone.
  light += vec3(0.32, 0.42, 0.14) * (ambient * 0.25 + sunColour * (isFigure ? 0.2 : 0.1) * max(sun.y, 0.12)) * max(0.0, 0.45 - n.y) * (isFigure ? 1.0 : 0.4);
  if (lampsOn > 0.0) for (int i = 0; i < 4; i++) {
    vec3 to = lampAt[i] - p;
    vec3 l = normalize(to);
    float k = isFigure ? max(0.0, dot(n, l)) * 1.05 + edge * smoothstep(0.0, 0.6, dot(normalize(n.xy + 1e-4), normalize(l.xy))) * (l.z > 0.0 ? 1.5 : 0.2) : max(0.0, dot(n, l)) * 0.85;
    if (k > 0.01 && length(p.xz - vec2(0.0, 10.0)) < 40.0) k *= mix(0.25, 1.0, throughFigures(p, l, self));
    // The towers are aimed at the middle: bright round the pitch, falling away to the fence.
    float pool = mix(0.1, 1.0, smoothstep(68.0, 8.0, length(p.xz - vec2(0.0, 9.0))));
    light += LAMP * lampsOn * (isFigure ? 0.62 : 0.52) * k * pool;
  }
  // A soft dark patch where each player meets the ground.
  if (grass) for (int i = 0; i < count; i++) {
    vec2 d = (p.xz - figure[i].xy) / vec2(0.42, 0.34);
    float drop = figureB[i].z > 0.5 ? 0.0 : 1.0;
    light *= 1.0 - 0.45 * drop * exp(-dot(d, d));
  }
  c = albedo * light + albedo * glow;
  float flags = mod(n4.a * 255.0, 16.0);
  if (!isFigure && mod(floor(flags / 2.0), 2.0) > 0.5) c += vec3(1.0, 0.62, 0.24) * lampsOn * 0.9;
  if (!isFigure && mod(floor(flags / 4.0), 2.0) > 0.5) c += LAMP * lampsOn * 7.0;

  // Haze with distance, warm towards the sun, and mist lying on the grass that drifts.
  float toSun = max(0.0, dot(way, normalize(sun + vec3(0.0, 0.0001, 0.0))));
  vec3 air = mix(foot * 0.7, ambient * 1.5, 0.45) + sunColour * 0.12 * pow(toSun, 6.0) + LAMP * lampsOn * 0.035;
  float haze = 1.0 - exp(-max(0.0, dist - 20.0) * (0.0009 + mist * 0.0040));
  float low = exp(-max(0.0, p.y) / 1.3) * smoothstep(9.0, 70.0, dist);
  float drift = 0.45 + 0.95 * fbm(vec2(p.x * 0.05 + time * 0.05, p.z * 0.035 + p.y * 0.5));
  c = mix(c, air, clamp(haze + mist * 0.8 * low * drift, 0.0, 0.85));
  colour = vec4(c, 1.0);
}`;

const BLUR = `in vec2 uv; out vec4 colour; uniform sampler2D src; uniform vec2 way;
void main() { vec4 s = texture(src, uv) * 0.227;
  s += (texture(src, uv + way * 1.385) + texture(src, uv - way * 1.385)) * 0.316;
  s += (texture(src, uv + way * 3.231) + texture(src, uv - way * 3.231)) * 0.0703; colour = s; }`;

const BRIGHT = `in vec2 uv; out vec4 colour; uniform sampler2D src;
void main() { vec3 c = texture(src, uv).rgb; float l = max(c.r, max(c.g, c.b)); colour = vec4(c * smoothstep(0.85, 1.7, l), 1.0); }`;

const FINISH = `in vec2 uv; out vec4 colour; uniform sampler2D src, bloom, wide; uniform vec2 sunAt; uniform float shafts; uniform vec3 sunColour;
float bayer(ivec2 p) { int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return float(m[(p.y & 3) * 4 + (p.x & 3)]) / 16.0 - 0.47; }
void main() {
  vec3 c = texture(src, uv).rgb + texture(bloom, uv).rgb * 0.5 + texture(wide, uv).rgb * 0.55;
  if (shafts > 0.0) {
    vec2 step_ = (sunAt - uv) / 14.0; vec3 s = vec3(0.0);
    for (int i = 1; i <= 12; i++) s += texture(bloom, uv + step_ * float(i)).rgb;
    c += s / 12.0 * shafts;
  }
  c = c * (1.0 + c * 0.12) / (1.0 + c * 0.55);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2)) * 1.12;
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.06);
  // Few enough shades that it still reads as pixel art.
  colour = vec4(floor(c * 30.0 + 0.5 + bayer(ivec2(gl_FragCoord.xy)) * 0.9) / 30.0, 1.0);
}`;

export function makeLit(gl) {
  const light = program(gl, FULLSCREEN, LIGHT);
  const blur = program(gl, FULLSCREEN, BLUR);
  const bright = program(gl, FULLSCREEN, BRIGHT);
  const finish = program(gl, FULLSCREEN, FINISH);
  const pic = groundLayers();
  const n = pic.w * pic.h;
  const depth = new Float32Array(n);
  const normal = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    depth[i] = Number.isFinite(pic.depth[i]) && pic.layer[i] ? pic.depth[i] : 0;
    for (let k = 0; k < 3; k++) normal[i * 4 + k] = pic.normal[i * 3 + k] + 127;
    normal[i * 4 + 3] = pic.layer[i] * 16 + (pic.flags[i] & 15);
  }
  const ground = texture(gl, pic.w, pic.h, { data: new Uint8Array(pic.rgba.buffer) });
  const groundDepth = texture(gl, pic.w, pic.h, { internal: gl.R32F, format: gl.RED, type: gl.FLOAT, data: depth });
  const groundNormal = texture(gl, pic.w, pic.h, { data: normal });
  const skylineMap = texture(gl, 360, 1, { data: skylineBytes(), linear: true, repeat: true });
  const figures = texture(gl, 1, 1);
  const owners = texture(gl, 1, 1);
  // Light brighter than white needs float targets; without them the bloom is weaker but it all still draws.
  const float = !!gl.getExtension("EXT_color_buffer_float");
  const hdr = float ? { internal: gl.R11F_G11F_B10F, format: gl.RGB, type: gl.HALF_FLOAT, linear: true } : { linear: true };
  const buffer = (w, h, opts) => {
    const t = texture(gl, w, h, opts);
    return { t, ...target(gl, w, h, [t]) };
  };
  const softA = buffer(W / 2, H / 2, { linear: true });
  const softB = buffer(W / 2, H / 2, { linear: true });
  const scene = buffer(W, H, hdr);
  const near = [buffer(W / 4, H / 4, hdr), buffer(W / 4, H / 4, hdr)];
  const far = [buffer(W / 16, H / 16, hdr), buffer(W / 16, H / 16, hdr)];
  const { eye, right, up, forward, fx, fy, cx, cy } = pic.cam;
  const fullscreen = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const blurInto = (src, to, x, y) => {
    to.bind();
    blur.use();
    blur.tex("src", 0, src);
    blur.f("way", x, y);
    fullscreen();
  };

  return {
    width: W,
    height: H,
    draw(state, time, clock) {
      const s = skyAt(time);
      const layers = figureLayers(state);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      upload(gl, figures, layers.colour);
      upload(gl, owners, layers.away);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      blurInto(figures, softA, 1.1 / W, 0);
      blurInto(softA.t, softB, 0, 1.1 / H);

      scene.bind();
      light.use();
      light.tex("ground", 0, ground);
      light.tex("groundDepth", 1, groundDepth);
      light.tex("groundNormal", 2, groundNormal);
      light.tex("figures", 3, figures);
      light.tex("owners", 4, owners);
      light.tex("soft", 5, softB.t);
      light.tex("skylineMap", 6, skylineMap);
      light.f("eye", eye.x, eye.y, eye.z + 10.06);
      light.f("right", right.x, right.y, right.z);
      light.f("up", up.x, up.y, up.z);
      light.f("forward", forward.x, forward.y, forward.z);
      light.f("lens", fx, fy, cx, cy);
      light.f("sun", ...s.sun);
      light.f("sunColour", ...s.sunColour);
      light.f("ambient", ...s.ambient);
      light.f("top", ...s.top);
      light.f("foot", ...s.foot);
      light.f("mist", s.mist);
      light.f("lampsOn", s.lamps);
      light.f("time", clock);
      light.v3s("lampAt", new Float32Array(LAMPS.flatMap((l) => [l.x, l.y, l.z])));
      const own = layers.owners.slice(0, FIGURES);
      light.i("count", own.length);
      light.v4s("figure", new Float32Array(own.flatMap((o) => [o.x, o.z, o.feetX, o.feetY])));
      light.v4s("figureB", new Float32Array(own.flatMap((o) => [o.ppm, o.tall, o.isBall ? 1 : 0, 0])));
      fullscreen();

      near[0].bind();
      bright.use();
      bright.tex("src", 0, scene.t);
      fullscreen();
      blurInto(near[0].t, near[1], 4 / W, 0);
      blurInto(near[1].t, near[0], 0, 4 / H);
      blurInto(near[0].t, far[1], 16 / W, 0);
      blurInto(far[1].t, far[0], 0, 16 / H);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      finish.use();
      finish.tex("src", 0, scene.t);
      finish.tex("bloom", 1, near[0].t);
      finish.tex("wide", 2, far[0].t);
      const ahead = s.sun[0] * forward.x + s.sun[1] * forward.y + s.sun[2] * forward.z;
      const sx = (cx + (fx * s.sun[0]) / ahead) / W;
      const sy = (cy - ROWS_UP - (fy * s.sun[1]) / ahead) / H;
      finish.f("sunAt", sx, 1 - sy);
      finish.f("shafts", ahead > 0.3 && s.sun[1] > 0 && sx > -0.2 && sx < 1.2 && sy > -0.3 ? 0.55 : 0);
      fullscreen();
    },
  };
}
