import { fillCircle } from "../../engine/screen.js";
import { ramp } from "./figure-ramps.js";
import { dot3, unit3, v3 } from "./vec3.js";

/**
 * The light on the players: which side of the screen the sun is on (the scene sets it from the way the shadows
 * fall), turned into each figure's own frame, and the tones a colour takes as a surface turns towards the
 * light or away from it. Shared by every figure drawn on the shared skeleton (rig/figure-draw.js).
 */

/**
 * How the players are drawn: "sprite" (16-bit sprite art: four hue-shifted tones a material from
 * rig/figure-ramps.js, banded limbs and round parts, a selective outline) or "classic" (as they were: two
 * tones a limb, plain darker shades), kept so sheets can show the two side by side.
 */
let style = "sprite";

export function setFigureStyle(next) {
  style = next === "classic" ? "classic" : "sprite";
}

export const figureStyle = () => style;
export const spriteStyle = () => style === "sprite";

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

/**
 * A colour's four tones: lit, as it is, in shade and deep in shade. Drawn as sprites, from its ramp
 * (rig/figure-ramps.js; `skin` for a skin tone's); classic, the kit's own shade if it has one.
 */
export function tones(colour, shade = null, skin = false) {
  if (style === "sprite") return ramp(colour, skin);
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
  // Sprite style: the shadow side takes more of the body, so its form reads as a block of shade.
  if (style === "sprite") return lambert > 0.5 ? t.lit : lambert > 0.02 ? t.base : lambert > -0.5 ? t.shade : t.deep;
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

/**
 * Drawn as sprites, a limb `r` px thick in bands: the deep tone right round it, then the shade, the base and a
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

/** A round part (a head, a shoulder) in shade with its colour over it, nudged up towards the light. */
export function shadedDisc(x, y, r, t, side) {
  if (r < 1.5) {
    fillCircle(x, y, r, t.base);
    return;
  }
  if (style === "sprite") {
    // A ball in bands: deep round its edge, then shade, base and a lit spot, each nudged up towards the sun.
    const a = Math.max(0.4, r * 0.14);
    fillCircle(x, y, r, r >= 3 ? t.deep : t.shade);
    if (r >= 3) fillCircle(x + side * a * 0.5, y - a * 0.3, r - a * 0.6, t.shade);
    fillCircle(x + side * a * 1.1, y - a * 0.7, r - a * 1.3, t.base);
    if (r >= 4) fillCircle(x + side * r * 0.38, y - r * 0.4, r * 0.32, t.lit);
    return;
  }
  const a = Math.max(0.35, r * 0.15);
  fillCircle(x, y, r, t.shade);
  fillCircle(x + side * a, y - a * 0.6, r - a, t.base);
}
