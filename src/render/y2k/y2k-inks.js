import { INKS, inksFor } from "../poster/inks.js";

/**
 * The Y2K look's colours, by the names the poster's inks go by (render/poster/inks.js), so the same scenery takes
 * them: photographed-looking greens and concrete, a blue sky going pale at the horizon ("rays"), and for each
 * surface what it is in the sun and out of it.
 */
const DAY = {
  paper: "#d8d8d0", cool: "#6c7688", wood: "#c08c48", rust: "#5e3c24", leaf: "#3e6c2a", pine: "#182e1a",
  brick: "#984a36", navy: "#2c2434", dark: "#1a2434", grass: "#568a34", stripe: "#487c2c", turfShade: "#1e3c1c",
  far: "#5c8458", farShade: "#3c5c4c", cloud: "#eef2f6", sky: "#2864c0", rays: "#a8d0ec", halo: "#d8ecfa", sun: "#ffffff",
  pitch: "#c4a468", pitchShade: "#5c4a34", worn: "#94784c", tint: "#ffffff", shade: "#141c34",
  sea: "#1c5c94", glint: "#a0d8f0", sand: "#d8c48c", hill: "#587c58", hillShade: "#38544c", stone: "#aca494", stoneShade: "#585464", pave: "#9c9a94",
}; // prettier-ignore

const POTS = {
  midday: DAY,
  afternoon: {
    ...DAY, paper: "#e4d8bc", cool: "#706c78", grass: "#6c8a30", stripe: "#5c7a28", turfShade: "#26361a", leaf: "#54702a",
    sky: "#3c6cb0", rays: "#f0d4a0", halo: "#ffe8b0", sun: "#fffce0", cloud: "#fff0d8", pitch: "#d0a45c", tint: "#fff4e0", shade: "#201c34",
  },
  evening: {
    ...DAY, paper: "#e8b48c", cool: "#5c4c70", grass: "#6c6c2c", stripe: "#5c5c26", turfShade: "#24241c", leaf: "#54502a", pine: "#1c1c24",
    sky: "#3c2c78", rays: "#ff8040", halo: "#ffb850", sun: "#fff4b0", cloud: "#d8608c", far: "#5c4448", farShade: "#382c40",
    pitch: "#c88448", pitchShade: "#54343c", worn: "#9c6038", tint: "#ffd8b0", shade: "#241438", stone: "#a87c6c", stoneShade: "#4c3854",
    hill: "#5c4454", hillShade: "#382c48", sea: "#54407c", glint: "#ffb070",
  },
  night: {
    ...DAY, paper: "#a8b8d0", cool: "#2c3c60", grass: "#46743e", stripe: "#3b6636", turfShade: "#0c2c1c", leaf: "#1c4428", pine: "#081418",
    brick: "#54364c", navy: "#0c1024", dark: "#060a1c", sky: "#050c30", rays: "#34509c", halo: "#6c84b8", sun: "#e8f0ff", cloud: "#2c3c74",
    far: "#1a3450", farShade: "#0e1e34", pitch: "#b4a070", pitchShade: "#3c3c44", worn: "#84745c", tint: "#f0f6ff", shade: "#040a24",
    sea: "#0c2850", glint: "#5c88c4", sand: "#64686c", hill: "#14243c", hillShade: "#0a1428", stone: "#5c688c", stoneShade: "#1c2444", pave: "#3c485c",
  },
}; // prettier-ignore

/** As inksFor. Each ground has the colours of its own that it has in the poster look. */
export function y2kInksFor(time, weather, pitch, place) {
  const inks = inksFor(time, weather, pitch, place, POTS, 0.4);
  const { named } = inks;
  const towards = (ink, to, share) => (named[ink] = named[ink].map((v, i) => v * (1 - share) + to[i] * share));
  // A sunset goes up into violet, whatever colour the ground's own is at the horizon.
  if (time === "evening") towards("sky", VIOLET, 0.75);
  // Most far hills are green; bare ones are rock.
  else if (time !== "night" && ROCK[place]) for (const [ink, to] of Object.entries(ROCK[place])) towards(ink, to, 0.85);
  else return inks;
  return { ...inks, floats: new Float32Array(INKS.flatMap((k) => named[k])) };
}
/** Bare hills and mountains, by the map's name, in the sun and in the shade. */
const ROCK = {
  "SAFFRON PARK": { hill: [0.62, 0.48, 0.34], hillShade: [0.4, 0.3, 0.26] },
  "MSASA PARK": { hill: [0.6, 0.55, 0.48], hillShade: [0.38, 0.36, 0.34] },
};
const VIOLET = [0.16, 0.12, 0.42];
