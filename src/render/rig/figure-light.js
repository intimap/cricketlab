import { fillCircle } from "../../engine/screen.js";
import { ramp } from "./figure-ramps.js";
import { dot3, unit3, v3 } from "./vec3.js";

/**
 * The light on the players: which side of the screen the sun is on (the scene sets it from the way the shadows
 * fall), turned into each figure's own frame, and the tones a colour takes as a surface turns towards the
 * light or away from it. Shared by every figure drawn on the shared skeleton (rig/figure-draw.js).
 */

/** -1: the sun is on the screen's left (the default, as the rest of the art is lit), 1: on its right. */
let sunSide = -1;

/** Set by the scene before it draws its players: the side of the screen the sun is on. */
export function setFigureLight(side) {
  sunSide = side > 0 ? 1 : -1;
}

/** The light in camera terms: across towards the sun's side, up, and towards the camera (unit length). */
const ACROSS = 0.68;
const UP = 0.63;
const TOWARDS = 0.37;

/**
 * The light and the way back to the camera in a figure's own frame, from his view (figure-draw.js):
 * screen x runs along -x * mirror * sx, and nearer the camera is -z * away, a little above (depthRise).
 */
export function lightingFor(view, depthRise) {
  const across = -(view.mirror ?? 1) * view.sx;
  return {
    light: unit3(v3(sunSide * ACROSS * across, UP, -TOWARDS * view.away)),
    toCamera: unit3(v3(0, depthRise, -view.away)),
    side: sunSide,
  };
}

/** A colour as [r, g, b]: "#rgb", "#rrggbb" or "rgb(r, g, b)". */
function rgbOf(colour) {
  if (colour[0] === "#") {
    const hex = colour.length === 4 ? [...colour.slice(1)].map((c) => c + c).join("") : colour.slice(1, 7);
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return (colour.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map(Number);
}

/** `a` taken `t` of the way to `b`, as "#rrggbb". */
export function mixColour(a, b, t) {
  const p = rgbOf(a);
  const q = rgbOf(b);
  const c = p.map((v, i) => Math.round(v + (q[i] - v) * t));
  return `#${((c[0] << 16) | (c[1] << 8) | c[2]).toString(16).padStart(6, "0")}`;
}

/** A colour's four tones as sprite art draws it: lit, as it is, in shade and deep in shade (rig/figure-ramps.js; `skin` for a skin tone's). */
export function tones(colour, skin = false) {
  return ramp(colour, skin);
}

/** The tone of a surface facing `normal` (unit) under `light`: banded, as hand-shaded pixel art is. */
export function toneFacing(normal, light, t) {
  const lambert = dot3(normal, light);
  // The shadow side takes a good share of the body, so its form reads as a block of shade.
  return lambert > 0.5 ? t.lit : lambert > 0.02 ? t.base : lambert > -0.5 ? t.shade : t.deep;
}

/**
 * A limb `r` px thick in bands: the deep tone right round it, then the shade, the base and a
 * lit stripe each laid a little further towards the light and thinner, so it turns like a hand-shaded
 * cylinder. Thin limbs get fewer bands (a band under a pixel only speckles). [{ colour, off, offY, trim }].
 */
export function limbBands(r, side, t) {
  if (r < 1.6) return [{ colour: t.base, off: 0, offY: 0, trim: 0 }];
  // The shade takes the far third of the limb; the base sits over the near two thirds, and on a big limb a
  // lit stripe down its sunny side, with the deep tone a pixel along the far edge.
  const band = (colour, off, trim) => ({ colour, off: side * off, offY: -off * 0.35, trim });
  if (r < 2.6) return [band(t.shade, 0, 0), band(t.base, Math.max(0.6, r * 0.35), r * 0.3)];
  const base = band(t.base, r * 0.32, r * 0.3);
  if (r < 4) return [band(t.shade, 0, 0), base];
  return [band(t.deep, 0, 0), band(t.shade, 0.6, 0.7), base, band(t.lit, r * 0.5, r * 0.68)];
}

/** A round part (a head, a shoulder), shaded as a ball lit from the sun's side. */
export function shadedDisc(x, y, r, t, side) {
  if (r < 1.5) {
    fillCircle(x, y, r, t.base);
    return;
  }
  // In bands: deep round its edge, then shade, base and a lit spot, each nudged up towards the sun.
  const a = Math.max(0.4, r * 0.14);
  fillCircle(x, y, r, r >= 3 ? t.deep : t.shade);
  if (r >= 3) fillCircle(x + side * a * 0.5, y - a * 0.3, r - a * 0.6, t.shade);
  fillCircle(x + side * a * 1.1, y - a * 0.7, r - a * 1.3, t.base);
  if (r >= 4) fillCircle(x + side * r * 0.38, y - r * 0.4, r * 0.32, t.lit);
}
