import { clamp } from "../../math.js";
import { usualTraits } from "../../sim/pitch-traits.js";
import { DUSKS, LOCAL, LOCAL_SKY, PLACES } from "./place-inks.js";

/**
 * The scenery's colours ("inks", by name): four pots of them, one for each time of day (render/light.js ids), then each
 * ground's own, then dulled or bleached by the weather.
 */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** The order the shader knows them in (render/poster/shaders.js). */
export const INKS = [
  "paper", "cool", // cream things, lit and shaded
  "wood", "rust",
  "leaf", "pine",
  "brick", "navy",
  "dark", "dark",
  "grass", "stripe", "turfShade",
  "far", "farShade",
  "cloud", "sky", "rays", "halo", "sun",
  "pitch", "pitchShade", "worn",
  "sea", "glint", "sand",
  "hill", "hillShade", "stone", "stoneShade", "pave",
  "tint", "shade", // what a kit's own colour is multiplied by in the light, and mixed with out of it
]; // prettier-ignore

// prettier-ignore

/** What each weather does (sim/weather.js ids): how far to grey it, darken it, thicken the cloud and hide the sun. */
const WEATHER = {
  sunny: { grey: 0, dark: 1, cloud: 0, sun: 1, soft: 0 },
  hot: { grey: -0.12, dark: 1.02, cloud: -0.25, sun: 1, soft: 0 },
  humid: { grey: 0.18, dark: 1.02, cloud: 0.05, sun: 0.7, soft: 0.25 },
  overcast: { grey: 0.45, dark: 0.93, cloud: 0.16, sun: 0, soft: 0.55 },
  rain: { grey: 0.55, dark: 0.84, cloud: 0.24, sun: 0, soft: 0.65 },
};
export const weatherOf = (id) => WEATHER[id] ?? WEATHER.sunny;

/**
 * The colour each kind of strip goes, and how far, so the four are told apart at a glance: green with grass, a road
 * pale and smooth, dust orange, a cracked one grey. More crumbling, a redder dust; less, a paler, baked one.
 */
const STRIPS = {
  road: { to: rgb("#f0e2b4"), far: 0.6 },
  dust: { to: rgb("#c2673a"), far: 0.6 },
  cracked: { to: rgb("#a9a69c"), far: 0.72 },
};
/** The share of the turf's green on a strip at full grass, and how much a dust pitch's redness moves with its crumbling. */
const GRASSY = 0.78;
const REDDER = 0.7;

/** Colour the strip's inks. `pitch`: a kind, or what's printed of a match's own (pitch-print.js pitchPrint). */
function dyeStrip(named, pitch) {
  const id = pitch.id ?? pitch;
  const usual = usualTraits(id);
  const [grass, crumble] = pitch.strip ?? [usual.grass, usual.crumble];
  const { to, far } = STRIPS[id] ?? { to: named.pitch, far: 0 };
  const share = clamp(far + (id === "dust" ? REDDER * (crumble - usual.crumble) : 0));
  // At night and in the dusk it's the light's colour as much as its own.
  const lit = to.map((v, i) => v * (0.45 + 0.55 * Math.min(1, named.paper[i])) * (named.pitch[1] > 0.7 ? 1 : 0.92));
  named.pitch = mix(mix(named.pitch, lit, share), named.grass, GRASSY * grass);
  named.pitchShade = mix(
    mix(
      named.pitchShade,
      lit.map((v) => v * 0.5),
      share * 0.6,
    ),
    named.turfShade,
    GRASSY * grass,
  );
  named.worn = mix(
    named.worn,
    named.pitch.map((v) => v * (id === "dust" ? 0.76 : 0.8)),
    id === "green" ? 0 : 0.75,
  );
}

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const SKY = new Set(["cloud", "sky", "rays", "halo", "sun"]);

/** The inks for a time, a weather, a pitch and a ground (its map's name), from the `pots` of colour for each time (`own`: how much of the ground's own colours show): { floats (for the shader), named, cloud, soft }. */
export function inksFor(time, weather = "sunny", pitch = "dust", place = "", pots = {}, own = 1) {
  const w = weatherOf(weather);
  const named = Object.fromEntries(Object.entries(pots[time] ?? pots.midday).map(([k, h]) => [k, rgb(h)]));
  for (const [k, h] of Object.entries(PLACES[place] ?? {}))
    named[k] = mix(named[k], rgb(h), own * ((SKY.has(k) ? LOCAL_SKY : LOCAL)[time] ?? 1));
  if (time === "evening" && DUSKS[place]) [named.sky, named.rays, named.cloud] = DUSKS[place].map(rgb);
  dyeStrip(named, pitch);
  // Behind thick cloud there's no disc and no rays to print.
  for (const k of ["halo", "sun", "rays"]) named[k] = mix(named.sky, named[k], w.sun);
  for (const [k, c] of Object.entries(named)) {
    const grey = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
    const cool = [grey * 0.94, grey, grey * 1.07];
    // The players and the ball keep more of their colour than the sky, so they still stand out.
    const amount = w.grey * (SKY.has(k) ? 1.3 : k === "tint" || k === "paper" ? 0.4 : 1);
    named[k] = mix(c, cool, amount).map((v) => Math.min(1, Math.max(0, v * w.dark)));
  }
  return { named, floats: new Float32Array(INKS.flatMap((k) => named[k])), cloud: w.cloud, soft: w.soft };
}
