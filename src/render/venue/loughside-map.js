/**
 * Loughside as a map (venue-map.js has the format): Ireland's home ground, a small green club ground by the water.
 * The church end (end 0, bearing 0) has the white pavilion and a spire over the trees; the lough end (end 1,
 * bearing 180) is open to the lough, boats on it and low hills on the far shore. Marquees and banks down the sides.
 *
 * The shingle starts 89 m out towards the lough and the water at 93 m: everything on that side stays short of it.
 */
export const LOUGHSIDE_MAP = {
  name: "LOUGHSIDE",
  ends: ["CHURCH END", "LOUGH END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05 },
  grass: { light: "#4fa03c", dark: "#3f8c32", stripe: 3.4, beyond: "#4f9440", path: "#aca68c" },
  parts: [
    { kind: "pavilion", bearing: 0, radius: 97, width: 32, depth: 10 },
    { kind: "terrace", bearing: 0, radius: 84, width: 38, depth: 10, rise: 2.8, seed: 231 },
    { kind: "spire", bearing: 342, radius: 420, height: 38 },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    { kind: "stand", bearing: 40, radius: 80, width: 24, depth: 9, eave: 6, seed: 232 },
    { kind: "bank", from: 58, to: 118, r0: 76, r1: 92, height: 2.8, top: 98, people: 0.2, seed: 233, rugs: 0.2 },
    { kind: "tents", from: 300, to: 336, radius: 80, colours: ["#f0ece0", "#1f8a4c", "#f0ece0", "#1c2f5c"] },
    { kind: "bank", from: 238, to: 292, r0: 76, r1: 92, height: 2.8, top: 98, people: 0.2, seed: 234, rugs: 0.2 },
    // The lough end: the water and the far shore, the scoreboard by the screen.
    { kind: "shore", bearing: 180, sand: 89, sea: 93 },
    { kind: "yachts", from: 152, to: 206, r0: 140, r1: 320, count: 6, seed: 235 },
    {
      kind: "ridge",
      from: 112,
      to: 248,
      radius: 1500,
      height: 24,
      colour: "#4a7c56",
      peaks: [
        [164, 44, 22],
        [206, 52, 20],
      ],
      seed: 31,
    },
    { kind: "scoreboard", bearing: 194, radius: 82, base: 1, width: 11 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "floodlight", bearing: 50, radius: 100, height: 32 },
    { kind: "floodlight", bearing: 138, radius: 84, height: 32 },
    { kind: "floodlight", bearing: 222, radius: 84, height: 32 },
    { kind: "floodlight", bearing: 310, radius: 100, height: 32 },
    // Beech and ash behind the pavilion and over the banks.
    { kind: "trees", from: 306, to: 54, r0: 110, r1: 132, count: 32, height: [15, 23], kinds: ["oak", "elm", "oak"], seed: 236 },
    {
      kind: "trees",
      from: 58,
      to: 120,
      r0: 102,
      r1: 126,
      count: 24,
      height: [13, 20],
      kinds: ["oak", "elm", "pine"],
      base: 2.8,
      seed: 237,
    },
    {
      kind: "trees",
      from: 240,
      to: 302,
      r0: 102,
      r1: 126,
      count: 24,
      height: [13, 20],
      kinds: ["oak", "elm", "pine"],
      base: 2.8,
      seed: 238,
    },
  ],
  life: { flags: ["pavilion", "scoreboard"], scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
