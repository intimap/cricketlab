import { clamp } from "../../math.js";
import { usualTraits } from "../../sim/pitch-traits.js";
import { DUSKS, LOCAL, LOCAL_SKY, PLACES } from "./place-inks.js";

/**
 * The poster's inks: four printings of the same picture (render/light.js ids), each from one small pot of
 * colours, then dulled or bleached by the weather. Everything is printed in one of two flat tones: in the
 * light or in the shade.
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

const PRINTINGS = {
  midday: {
    paper: "#f8efd8", cool: "#8fb0b4", wood: "#f0c050", rust: "#a8502c", leaf: "#4f8f4a", pine: "#1f4a40",
    brick: "#c4553a", navy: "#1c3358", dark: "#16294e", grass: "#8cb84e", stripe: "#7fae48", turfShade: "#3f7446",
    far: "#5f9c78", farShade: "#3a7468", cloud: "#f8efd8", sky: "#7fc0cc", rays: "#93ccd2", halo: "#f4dc94", sun: "#fbf0cc",
    pitch: "#e3bd74", pitchShade: "#9c7448", worn: "#c79a58", tint: "#fffaf0", shade: "#1f3a60",
    sea: "#3f9fae", glint: "#bfe4dc", sand: "#efd9a0", hill: "#5f8f62", hillShade: "#37675c", stone: "#dcc89c", stoneShade: "#8a8078", pave: "#cdc6b4",
  },
  afternoon: {
    paper: "#f9ebca", cool: "#a3a78c", wood: "#f0a832", rust: "#a34a28", leaf: "#6a8c3c", pine: "#27473a",
    brick: "#c04a2c", navy: "#1f2c4c", dark: "#1a2848", grass: "#a8b448", stripe: "#9ba840", turfShade: "#5c7038",
    far: "#7c9458", farShade: "#4c6a50", cloud: "#fbeed0", sky: "#efc878", rays: "#f4d48c", halo: "#f7a84a", sun: "#fdf0c4",
    pitch: "#eab458", pitchShade: "#a8642e", worn: "#cc8f40", tint: "#fff2d8", shade: "#3c2c48",
    sea: "#5f9c94", glint: "#fbe0a0", sand: "#f2d090", hill: "#8a8c4c", hillShade: "#5a5c50", stone: "#e2bc80", stoneShade: "#8c6c5c", pave: "#dcc498",
  },
  evening: {
    paper: "#fcdfb2", cool: "#94728a", wood: "#f49a34", rust: "#8c2f34", leaf: "#6c6a3e", pine: "#2a2c40",
    brick: "#a83434", navy: "#241c48", dark: "#1d1a40", grass: "#b0983e", stripe: "#a28a39", turfShade: "#5c4c3a",
    far: "#8a4a48", farShade: "#4c2c48", cloud: "#f8b878", sky: "#e4683c", rays: "#ec7c44", halo: "#f8b048", sun: "#fde8a8",
    pitch: "#ee9a42", pitchShade: "#9a4436", worn: "#cf7a3a", tint: "#ffdcae", shade: "#3a1c48",
    sea: "#8a4c6c", glint: "#fcb860", sand: "#e8a468", hill: "#8c4444", hillShade: "#542c4c", stone: "#d8905c", stoneShade: "#6c3c50", pave: "#c08458",
  },
  night: {
    paper: "#eef0dc", cool: "#6a88ae", wood: "#e8b448", rust: "#6c4460", leaf: "#2c5a5c", pine: "#0f2440",
    brick: "#6c4468", navy: "#101a40", dark: "#0c1434", grass: "#3f8068", stripe: "#387662", turfShade: "#1f4c50",
    far: "#1f3c5c", farShade: "#142a4a", cloud: "#34508c", sky: "#1c2c5c", rays: "#22346a", halo: "#4a66a0", sun: "#eef0dc",
    pitch: "#d0b078", pitchShade: "#6e6a74", worn: "#a88a60", tint: "#f2f6ff", shade: "#101c48",
    sea: "#1c4470", glint: "#6c9cc4", sand: "#8c8c88", hill: "#22406a", hillShade: "#162c54", stone: "#7c88a0", stoneShade: "#34446c", pave: "#5c6c88",
  },
}; // prettier-ignore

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

/** The inks for a time, a weather, a pitch and a ground (its map's name), from the poster's pots or another look's (`own`: how much of the ground's own colours show): { floats (for the shader), named, cloud, soft }. */
export function inksFor(time, weather = "sunny", pitch = "dust", place = "", pots = PRINTINGS, own = 1) {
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
