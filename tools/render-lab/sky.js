// The time of day as one slider (0 midday, 0.72 the sun on the horizon, 1 night), shared by all the renderers.
import { PARKLANDS_MAP } from "../../src/render/venue/parklands-map.js";
import { treePlacement } from "../../src/render/venue/venue-parts.js";
import { bearingOf, polar } from "../../src/render/venue/venue-map.js";

export const NIGHT_FROM = 0.86;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

/** Key times: how high the sun is (degrees), its light, the sky's, the top and foot of the sky, and mist. */
const KEYS = [
  {
    t: 0,
    up: 62,
    sun: [1.0, 0.96, 0.86],
    power: 1.2,
    sky: [0.3, 0.38, 0.52],
    top: rgb("#3f86d8"),
    foot: rgb("#b6dcf4"),
    mist: 0.0,
  },
  {
    t: 0.35,
    up: 34,
    sun: [1.0, 0.84, 0.56],
    power: 1.75,
    sky: [0.26, 0.32, 0.46],
    top: rgb("#4a86cc"),
    foot: rgb("#f2dfb8"),
    mist: 0.05,
  },
  {
    t: 0.6,
    up: 14,
    sun: [1.0, 0.61, 0.26],
    power: 3.3,
    sky: [0.16, 0.18, 0.33],
    top: rgb("#4460a8"),
    foot: rgb("#ffb860"),
    mist: 0.16,
  },
  {
    t: 0.72,
    up: 8,
    sun: [1.0, 0.4, 0.14],
    power: 3.2,
    sky: [0.13, 0.13, 0.29],
    top: rgb("#33407e"),
    foot: rgb("#ff8040"),
    mist: 0.3,
  },
  {
    t: 0.82,
    up: 1,
    sun: [0.8, 0.25, 0.2],
    power: 0.35,
    sky: [0.13, 0.14, 0.31],
    top: rgb("#1c2450"),
    foot: rgb("#c0648a"),
    mist: 0.4,
  },
  { t: 0.92, up: -6, sun: [0, 0, 0], power: 0, sky: [0.035, 0.05, 0.14], top: rgb("#080c22"), foot: rgb("#26315f"), mist: 0.4 },
  { t: 1, up: -12, sun: [0, 0, 0], power: 0, sky: [0.03, 0.042, 0.125], top: rgb("#050816"), foot: rgb("#1d2b55"), mist: 0.4 },
];
/** Where the sun goes down: beyond the bowler, to the right of the pavilion, so it lights everyone from behind. */
const SUN_BEARING = 13;

export function skyAt(time) {
  let i = 0;
  while (i < KEYS.length - 2 && time > KEYS[i + 1].t) i++;
  const [a, b] = [KEYS[i], KEYS[i + 1]];
  const k = Math.min(1, Math.max(0, (time - a.t) / (b.t - a.t)));
  const n = (key) => a[key] + (b[key] - a[key]) * k;
  const up = (n("up") * Math.PI) / 180;
  const round = ((SUN_BEARING + 40 * (1 - Math.min(1, time / 0.72))) * Math.PI) / 180;
  const power = n("power");
  // The towers come on as the sun goes.
  const lamps = Math.min(1, Math.max(0, (time - 0.74) / 0.12));
  return {
    time,
    sun: [Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)],
    sunColour: mix(a.sun, b.sun, k).map((c) => c * power),
    ambient: mix(a.sky, b.sky, k),
    top: mix(a.top, b.top, k),
    foot: mix(a.foot, b.foot, k),
    mist: n("mist"),
    lamps,
  };
}

/** The floodlight towers' heads, in the world. */
export const LAMPS = PARKLANDS_MAP.parts
  .filter((p) => p.kind === "floodlight")
  .map((p) => ({ ...polar(p.bearing, p.radius), y: p.height + 1.5 }))
  .map((p) => ({ x: p.x, y: p.y, z: p.z + 10.06 }));

/**
 * The skyline round the ground from the middle: for each degree of bearing, the slope (height over distance)
 * the sun must clear. One number per bearing is enough to shade the whole field from the stands and trees.
 * Returns [height, distance] per degree.
 */
export function skyline() {
  const out = Array.from({ length: 360 }, () => [0, 80]);
  const cover = (bearing, half, height, dist) => {
    for (let d = Math.floor(-half); d <= half; d++) {
      const i = (Math.round(bearing) + d + 720) % 360;
      if (height / dist > out[i][0] / out[i][1]) out[i] = [height, dist];
    }
  };
  for (const p of PARKLANDS_MAP.parts) {
    if (p.kind === "stand" || p.kind === "pavilion")
      cover(p.bearing, (Math.atan(p.width / 2 / p.radius) * 180) / Math.PI, p.kind === "stand" ? p.eave + 1 : 10, p.radius);
    if (p.kind === "bank") for (let b = p.from; b < p.to; b++) cover(b, 1, p.height, p.r1);
    if (p.kind === "trees" && p.r0 < 150)
      for (let i = 0; i < p.count; i++) {
        const t = treePlacement(p, i);
        const r = Math.hypot(t.x, t.z);
        cover(bearingOf(t.x, t.z), (Math.atan((t.height * 0.3) / r) * 180) / Math.PI, (t.height + t.base) * 0.86, r);
      }
  }
  return out;
}

/** GLSL: how much sun reaches ground point p (x, z) at height y past the skyline (0..1). `skylineMap` is 360 x 1. */
export const SKYLINE_GLSL = `
uniform sampler2D skylineMap;
float overSkyline(vec3 p, vec3 sun) {
  if (sun.y <= 0.0) return 0.0;
  vec2 way = normalize(sun.xz);
  vec2 q = vec2(p.x, p.z - 10.06);
  // Out along the sun's way to the ring of stands, then the bearing of that spot from the middle.
  float far = 92.0;
  float b = dot(q, way);
  float reach = -b + sqrt(max(0.0, b * b - dot(q, q) + far * far));
  vec2 spot = q + way * reach;
  float bearing = atan(spot.x, spot.y) / 6.2831853;
  vec2 top = texture(skylineMap, vec2(fract(bearing), 0.5)).rg * vec2(40.0, 200.0);
  float over = (p.y + (reach + top.y - far) * sun.y / length(sun.xz)) - top.x;
  return smoothstep(-0.9, 0.9, over);
}`;

/** The skyline as bytes for a 360 x 1 texture: height / 40 and distance / 200. */
export function skylineBytes() {
  const data = new Uint8Array(360 * 4);
  skyline().forEach(([h, d], i) => data.set([Math.min(255, (h / 40) * 255), Math.min(255, (d / 200) * 255), 0, 255], i * 4));
  return data;
}
