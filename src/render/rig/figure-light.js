import { fillCircle } from "../../engine/screen.js";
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

export const figureLightSide = () => sunSide;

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

const toneCache = new Map();

/** A colour's four tones: lit, as it is, in shade (the kit's own shade if it has one) and deep in shade. */
export function tones(colour, shade = null) {
  const key = `${colour}|${shade}`;
  let t = toneCache.get(key);
  if (!t) {
    const s = shade ?? mixColour(colour, "#000000", 0.2);
    t = { lit: mixColour(colour, "#ffffff", 0.2), base: colour, shade: s, deep: mixColour(s, "#000000", 0.22) };
    toneCache.set(key, t);
  }
  return t;
}

/** The tone of a surface facing `normal` (unit) under `light`: banded, as hand-shaded pixel art is. */
export function toneFacing(normal, light, t) {
  const lambert = dot3(normal, light);
  return lambert > 0.55 ? t.lit : lambert > -0.15 ? t.base : lambert > -0.55 ? t.shade : t.deep;
}

/**
 * How far (px) a limb's colour is nudged towards the light over its shade, for a limb `r` px thick: the
 * shade shows as a rim on the far side, a pixel or so wide however big he is (rig/limb-chain.js light).
 */
export function limbLight(r, side) {
  const a = Math.max(0.35, r * 0.16);
  return { off: side * a, offY: -a * 0.5, trim: a };
}

/** A round part (a head, a shoulder) in shade with its colour over it, nudged up towards the light. */
export function shadedDisc(x, y, r, t, side) {
  if (r < 1.5) {
    fillCircle(x, y, r, t.base);
    return;
  }
  const a = Math.max(0.35, r * 0.15);
  fillCircle(x, y, r, t.shade);
  fillCircle(x + side * a, y - a * 0.6, r - a, t.base);
}
