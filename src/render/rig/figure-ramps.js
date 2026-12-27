/**
 * The players' colour ramps, as 16-bit sprite art shades: four tones a material (lit, base, shade, deep), the
 * shadows turning cooler and bluer as they deepen and the lit tone warmer, so whites take a blue-grey shadow
 * off the sky and a cream highlight off the sun; skin shades towards red-brown. Built from each base colour by
 * one rule, with OVERRIDES for any colour the rule handles badly. How strongly, and how warm, is set by the
 * light of the day (setRampLight: overcast is flatter, evening warmer).
 */

/** A colour as [r, g, b]: "#rgb", "#rrggbb" or "rgb(r, g, b)". */
export function rgbOf(colour) {
  if (colour[0] === "#") {
    const hex = colour.length === 4 ? [...colour.slice(1)].map((c) => c + c).join("") : colour.slice(1, 7);
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return (colour.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map(Number);
}
