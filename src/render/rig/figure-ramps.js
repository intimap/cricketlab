/**
 * The players' colour ramps, as 16-bit sprite art shades: four tones a material (lit, base, shade, deep), the
 * shadows turning cooler and bluer as they deepen and the lit tone warmer, so whites take a blue-grey shadow
 * off the sky and a cream highlight off the sun; skin shades towards red-brown. Built from each base colour by
 * one rule, with OVERRIDES for any colour the rule handles badly. How strongly, and how warm, is set by the
 * light of the day (setRampLight: overcast is flatter, evening warmer).
 */

/** What lit and shaded surfaces are mixed towards: a warm sunlit cream, a cool sky blue, a deep blue-violet. */
const WARM = [255, 238, 196];
const COOL = [70, 86, 140];
const DEEP = [36, 40, 78];
/** Skin shades towards red-brown instead, and lights towards a warm peach. */
const SKIN_WARM = [255, 222, 186];
const SKIN_COOL = [130, 52, 44];
const SKIN_DEEP = [70, 26, 28];

/** How far each tone goes towards its target (0..1), in full sun: the lit tone brightened, then warmed. */
const AMOUNT = { bright: 0.36, lit: 0.16, shade: 0.3, deep: 0.55 };
const SKIN_AMOUNT = { bright: 0.18, lit: 0.18, shade: 0.24, deep: 0.46 };

/**
 * Hand-picked ramps where the rule doesn't suit: base colour (lower case "#rrggbb") -> { lit, shade, deep }.
 * (Strong yellows go green-grey towards blue, so they shade towards an orange-brown instead.)
 */
export const OVERRIDES = {
  "#f2c230": { lit: "#fde27a", shade: "#c98a1c", deep: "#8a5216" },
  "#f0b030": { lit: "#fbd46a", shade: "#c47e1a", deep: "#844c14" },
  "#f4c430": { lit: "#fde07a", shade: "#c98a1c", deep: "#8a5216" },
  // Near-black kit: a cool grey sheen in the light, and shade and deep a clear step darker each.
  "#1b1b1b": { lit: "#4a4d58", shade: "#101114", deep: "#060608" },
  "#141414": { lit: "#44474f", shade: "#0b0c0e", deep: "#040405" },
};

/** The day's light on the ramps: `contrast` (1 full sun, less overcast) and `warmth` (-1..1: cool..warm). */
let light = { contrast: 1, warmth: 0 };

export function setRampLight({ contrast = 1, warmth = 0 } = {}) {
  if (contrast === light.contrast && warmth === light.warmth) return;
  light = { contrast, warmth };
  cache.clear();
}

export const rampLight = () => light;

/** A colour as [r, g, b]: "#rgb", "#rrggbb" or "rgb(r, g, b)". */
export function rgbOf(colour) {
  if (colour[0] === "#") {
    const hex = colour.length === 4 ? [...colour.slice(1)].map((c) => c + c).join("") : colour.slice(1, 7);
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return (colour.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map(Number);
}

const hex = (c) =>
  `#${c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/**
 * A light colour's shadow goes most of the way to its target; a dark one's barely moves, so it's darkened by
 * multiplying instead (a navy cap's shadow is darker navy, not sky blue).
 */
function shadeOf(c, target, t) {
  const lum = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
  const tinted = mix(c, target, t);
  const darker = c.map((v) => v * (1 - t * 0.75));
  return mix(darker, tinted, Math.min(1, lum * 1.4));
}

/** Brightened (keeping its hue, a step up) and then warmed, so a light colour isn't greyed or a dark one washed out. */
function litOf(c, warm, amount, k) {
  // Each channel up by a share of itself, but no more than part of the way to full, so bright colours don't clip.
  const bright = c.map((v) => v + Math.min(v * amount.bright + 18, (255 - v) * 0.6) * k);
  return mix(bright, warm, amount.lit * k);
}

/** Warm yellows and golds (hue about 35-65 degrees, strong): towards blue they'd go olive, so they shade orange-brown. */
const GOLD_COOL = [160, 72, 24];
const GOLD_DEEP = [92, 40, 18];
function golden([r, g, b]) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 120 || max - min < max * 0.5 || max !== r) return false;
  const hue = (60 * (g - b)) / (max - min);
  return hue >= 35 && hue <= 65;
}

const cache = new Map();

/** The four tones for `colour` (`skin`: a skin tone's ramp). */
export function ramp(colour, skin = false) {
  const key = `${colour}|${skin}`;
  let r = cache.get(key);
  if (r) return r;
  const base = rgbOf(colour);
  const over = OVERRIDES[hex(base)];
  const amount = skin ? SKIN_AMOUNT : AMOUNT;
  const k = light.contrast;
  // Evening warms the light and the shadows' cool fades; a cold day the other way.
  const warm = mix(skin ? SKIN_WARM : WARM, light.warmth > 0 ? [255, 200, 140] : [230, 240, 255], Math.abs(light.warmth) * 0.6);
  const gold = !skin && golden(base);
  const cool = skin ? SKIN_COOL : gold ? GOLD_COOL : COOL;
  const deep = skin ? SKIN_DEEP : gold ? GOLD_DEEP : DEEP;
  r = over
    ? { lit: over.lit, base: colour, shade: over.shade, deep: over.deep }
    : {
        lit: hex(litOf(base, warm, amount, k)),
        base: colour,
        shade: hex(shadeOf(base, cool, amount.shade * k)),
        deep: hex(shadeOf(base, deep, amount.deep * k)),
      };
  cache.set(key, r);
  return r;
}
