import { homeGroundOf } from "./home-grounds.js";
import { rgbOf } from "./rig/figure-ramps.js";
import { teamKit } from "./skins.js";

/**
 * What the two sides wear. The home side always has its own colours; the visitors wear theirs too unless the
 * shirts are too alike to tell apart, when they change into their other kit (render/skins.js). Tests are in whites.
 */

/** Shirts closer than this (CIE Lab, where about 2 is only just visible) look alike across a ground. */
export const TOO_ALIKE = 34;

/** A colour as the eye measures it (CIE Lab), so distances match how different two look. */
function labOf(colour) {
  const [r, g, b] = rgbOf(colour).map((v) => (v / 255 > 0.04045 ? ((v / 255 + 0.055) / 1.055) ** 2.4 : v / 255 / 12.92));
  const curve = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const x = curve((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
  const y = curve(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = curve((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** How different two colours look: 0 the same, over 100 black and white. */
export function colourGap(a, b) {
  const [p, q] = [labOf(a), labOf(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/**
 * The home side's abbreviation: the season fixture's, or whoever's own ground it is; at a neutral ground, the
 * player's side.
 */
export function homeSide(cfg, a, b) {
  const own = [a, b].map((t) => t.abbr);
  return (
    own.find((abbr) => abbr === cfg.home) ??
    own.find((abbr) => homeGroundOf(abbr) && homeGroundOf(abbr) === cfg.ground) ??
    own.find((abbr) => abbr === cfg.team) ??
    own[0]
  );
}

/** Both sides' kits for a match, by abbreviation. */
export function kitsFor(cfg, a, b) {
  if (cfg.format === "test") return { [a.abbr]: teamKit(a), [b.abbr]: teamKit(b) };
  const [home, away] = homeSide(cfg, a, b) === a.abbr ? [a, b] : [b, a];
  const first = teamKit(home, true);
  const theirs = teamKit(away, true);
  const clash = colourGap(first.shirt, theirs.shirt) < TOO_ALIKE;
  return { [home.abbr]: first, [away.abbr]: clash ? teamKit(away, "change") : theirs };
}
