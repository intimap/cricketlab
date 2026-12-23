// Option C's inks: four printings of the same poster (morning, afternoon, dusk, night), each from one small
// pot of colours, blended as the day goes. Pairs are light then shadow, in the order of solids.js INK.
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const printing = (p) => [
  p.paper,
  p.cool, // cream things
  p.blue,
  p.navy, // the fielding side
  p.gold,
  p.rust, // the batting side
  p.skin,
  p.rust, // skin
  p.gold,
  p.rust, // wood (and the pitch)
  p.leaf,
  p.pine, // trees and banks
  p.rust,
  p.navy, // brick and roofs
  p.navy,
  p.navy, // dark things
  p.grass,
  p.stripe,
  p.pine, // 16: the field: light, striped, in shadow
  p.far,
  p.farShade, // 19: the trees beyond
  p.cloud,
  p.sky,
  p.rays,
  p.halo,
  p.sun, // 21: the sky
];

const PRINTINGS = [
  {
    t: 0,
    p: {
      paper: "#f6ecd2",
      cool: "#8fb0b4",
      blue: "#2f62a0",
      navy: "#16294e",
      gold: "#efb23c",
      rust: "#a8502c",
      skin: "#eab389",
      leaf: "#4f8f4a",
      pine: "#1f4a40",
      sky: "#7fc0cc",
      rays: "#93ccd2",
      halo: "#f4dc94",
      sun: "#fbf0cc",
      grass: "#8cb84e",
      stripe: "#7aa845",
      far: "#5f9c78",
      farShade: "#3a7468",
      cloud: "#f6ecd2",
    },
  },
  {
    t: 0.4,
    p: {
      paper: "#f7e8c4",
      cool: "#9aa58c",
      blue: "#2c5a92",
      navy: "#1a2848",
      gold: "#f0a832",
      rust: "#a34a28",
      skin: "#ecae7c",
      leaf: "#6a8c3c",
      pine: "#27473a",
      sky: "#efc878",
      rays: "#f4d48c",
      halo: "#f7a84a",
      sun: "#fdf0c4",
      grass: "#a8b448",
      stripe: "#98a43e",
      far: "#7c9458",
      farShade: "#4c6a50",
      cloud: "#fbeed0",
    },
  },
  {
    t: 0.7,
    p: {
      paper: "#fbdcae",
      cool: "#8a6c84",
      blue: "#3a4c8c",
      navy: "#1d1a40",
      gold: "#f49a34",
      rust: "#8c2f34",
      skin: "#f0a070",
      leaf: "#6c6a3e",
      pine: "#2a2c40",
      sky: "#e4683c",
      rays: "#ec7c44",
      halo: "#f8b048",
      sun: "#fde8a8",
      grass: "#a88a3c",
      stripe: "#967a38",
      far: "#8a4a48",
      farShade: "#4c2c48",
      cloud: "#f8b878",
    },
  },
  {
    t: 0.95,
    p: {
      paper: "#e8ecd8",
      cool: "#5c7ca4",
      blue: "#3c64b0",
      navy: "#0c1434",
      gold: "#e8b448",
      rust: "#5c3c5c",
      skin: "#dca484",
      leaf: "#2c5a5c",
      pine: "#0f2440",
      sky: "#1c2c5c",
      rays: "#22346a",
      halo: "#4a66a0",
      sun: "#e8ecd8",
      grass: "#3f8068",
      stripe: "#36725f",
      far: "#1f3c5c",
      farShade: "#142a4a",
      cloud: "#34508c",
    },
  },
].map(({ t, p }) => ({ t, inks: printing(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, rgb(v)]))) }));

export function inksAt(time) {
  let i = 0;
  while (i < PRINTINGS.length - 2 && time > PRINTINGS[i + 1].t) i++;
  const [a, b] = [PRINTINGS[i], PRINTINGS[i + 1]];
  const k = Math.min(1, Math.max(0, (time - a.t) / (b.t - a.t)));
  return new Float32Array(a.inks.flatMap((c, n) => c.map((v, j) => v + (b.inks[n][j] - v) * k)));
}
