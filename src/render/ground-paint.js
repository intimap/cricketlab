import { clamp } from "../math.js";
import { PITCH_LENGTH } from "../sim/geometry.js";
import { PITCH_LOOKS } from "./grounds.js";

/** The ground painter's kit: pitch and crease sizes, colour helpers, noise, clouds, cracks. */

export const W = 640;
export const H = 360;
// The pitch: 3.05 m wide, running a little past each set of stumps.
export const PITCH_HALF = 1.52;
export const PITCH_FROM = -1.3;
export const PITCH_TO = PITCH_LENGTH + 1.3;
// The creases (m).
export const POPPING = 1.22;
export const POPPING_HALF = 1.83;
export const RETURN_X = 1.32;
export const CREASE_HALF = 0.025;
export const STUMP_X = [-0.114, 0, 0.114];
export const STUMP_HEIGHT = 0.71;

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const shade = (c, d) => c.map((v) => v + d);

/** Deterministic noise in [0, 1) for pixel (x, y). */
export function hash(x, y, seed) {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** A surface pixel: the base colour with a little jitter, and now and then a lighter blade or a darker speck. */
export function texture(base, x, y, seed, speck) {
  const h = hash(x, y, seed);
  if (h < 0.03) return shade(base, 16);
  if (h < 0.06) return speck ?? shade(base, -14);
  return shade(base, (hash(x + 911, y, seed) - 0.5) * 6);
}

/** The separate sprites on a sheet: bounding boxes of its opaque islands (cached on the image). */
export function sheetSprites(img) {
  if (img.sprites) return img.sprites;
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  const a = g.getImageData(0, 0, img.width, img.height).data;
  const seen = new Uint8Array(img.width * img.height);
  const sprites = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || a[i * 4 + 3] === 0) continue;
    // Flood-fill this island and take its box.
    let x0 = img.width;
    let y0 = img.height;
    let x1 = 0;
    let y1 = 0;
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop();
      const x = j % img.width;
      const y = Math.floor(j / img.width);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (const k of [j - 1, j + 1, j - img.width, j + img.width]) {
        if (k < 0 || k >= seen.length || seen[k] || a[k * 4 + 3] === 0) continue;
        if (Math.abs((k % img.width) - x) > 1) continue;
        seen[k] = 1;
        stack.push(k);
      }
    }
    if (x1 - x0 > 3 && y1 - y0 > 2) sprites.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  img.sprites = sprites;
  return sprites;
}

/**
 * The layer's clouds from the sheet, scattered by seed. `weather` (render/weather-look.js) changes how many
 * (a cloudy day's pile up and overlap) and greys them.
 */
export function scatterClouds(ctx, sheet, layer, seed, weather = null) {
  const sprites = sheetSprites(sheet);
  if (!sprites.length) return;
  const count = Math.round(layer.count * (weather?.count ?? 1));
  const overlap = (weather?.count ?? 1) > 2;
  let target = ctx;
  if (weather?.amount) {
    target = document.createElement("canvas").getContext("2d");
    target.canvas.width = W;
    target.canvas.height = H;
  }
  const placed = [];
  for (let i = 0, tries = 0; placed.length < count && tries < 300; tries++, i++) {
    const s = sprites[Math.floor(hash(i, 1, seed) * sprites.length)];
    const x = Math.round(hash(i, 2, seed) * (W + s.w) - s.w);
    const y = Math.round(layer.top + hash(i, 3, seed) * Math.max(0, layer.bottom - layer.top - s.h));
    const clash = placed.some((p) => x < p.x + p.w + 8 && x + s.w + 8 > p.x && y < p.y + p.h && y + s.h > p.y);
    if (clash && !overlap) continue;
    placed.push({ x, y, w: s.w, h: s.h });
    target.drawImage(sheet, s.x, s.y, s.w, s.h, x, y, s.w, s.h);
  }
  if (target === ctx) return;
  // Greyed for the weather, then laid on the sky.
  target.globalCompositeOperation = "source-atop";
  target.globalAlpha = weather.amount;
  target.fillStyle = weather.colour;
  target.fillRect(0, 0, W, H);
  ctx.drawImage(target.canvas, 0, 0);
}

/** The pitch's colours for its type and wear. */
export function pitchColours(pitch) {
  const look = PITCH_LOOKS[pitch.type.id] ?? PITCH_LOOKS.green;
  const wear = clamp(pitch.wear * 1.6, 0, 0.75);
  return { look, base: mix(rgb(look.base), rgb(look.worn), wear), speck: rgb(look.speck) };
}

/** Seeded crack lines across the pitch, in world coordinates. */
export function cracks(count, seed) {
  const out = [];
  for (let i = 0; i < count; i++) {
    let x = (hash(i, 1, seed) - 0.5) * 2.4;
    let z = 1 + hash(i, 2, seed) * (PITCH_LENGTH - 2);
    let a = hash(i, 3, seed) * Math.PI * 2;
    const line = [{ x, z }];
    const steps = 4 + Math.floor(hash(i, 4, seed) * 5);
    for (let s = 0; s < steps; s++) {
      a += (hash(i, 10 + s, seed) - 0.5) * 1.6;
      x = clamp(x + Math.cos(a) * 0.12, -PITCH_HALF + 0.05, PITCH_HALF - 0.05);
      z += Math.sin(a) * 0.35;
      line.push({ x, z });
    }
    out.push(line);
  }
  return out;
}

// --- Close view ------------------------------------------------------------
