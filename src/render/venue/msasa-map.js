/**
 * Msasa Park as a map (venue-map.js has the format): Zimbabwe's home ground, an old club ground among msasa trees.
 * The club end (end 0, bearing 0) has the red-roofed pavilion and stand; the kopje end (end 1, bearing 180) a
 * grass bank under the trees with granite hills beyond. Banks with rugs on the left, an open stand on the right.
 */
export const MSASA_MAP = {
  name: "MSASA PARK",
  ends: ["CLUB END", "KOPJE END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05 },
  grass: { light: "#84a844", dark: "#72963a", stripe: 4, beyond: "#a89c58", path: "#c69c6c" },
  parts: [
    { kind: "pavilion", bearing: 0, radius: 97, width: 34, depth: 11 },
    { kind: "terrace", bearing: 0, radius: 84, width: 40, depth: 10, rise: 2.8, seed: 241 },
    { kind: "stand", bearing: 28, radius: 80, width: 22, depth: 9, eave: 6, roof: "red", seed: 242 },
    { kind: "stand", bearing: 332, radius: 80, width: 22, depth: 9, eave: 6, roof: "red", seed: 243 },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    { kind: "stand", bearing: 92, radius: 79, width: 46, depth: 12, rise: 5, eave: 7.8, roof: "red", seed: 244 },
    { kind: "tents", from: 118, to: 140, radius: 80, colours: ["#f0ece0", "#c8232c", "#f4c81e", "#2f8a4a"] },
    // The kopje end: a bank, the scoreboard, the granite behind.
    { kind: "bank", from: 146, to: 216, r0: 76, r1: 90, height: 2, top: 96, people: 0.2, seed: 245, rugs: 0.2 },
    { kind: "scoreboard", bearing: 164, radius: 92, base: 2, width: 12 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "bank", from: 224, to: 316, r0: 76, r1: 94, height: 3.4, top: 102, people: 0.22, seed: 246, rugs: 0.24 },
    { kind: "floodlight", bearing: 48, radius: 106, height: 34 },
    { kind: "floodlight", bearing: 134, radius: 106, height: 34 },
    { kind: "floodlight", bearing: 226, radius: 106, height: 34 },
    { kind: "floodlight", bearing: 312, radius: 106, height: 34 },
    { kind: "ridge", from: 110, to: 260, radius: 1100, height: 16, colour: "#7c8450", seed: 37, peaks: [[150, 30, 24]] },
    {
      kind: "ridge",
      from: 120,
      to: 250,
      radius: 1700,
      height: 20,
      colour: "#8a8268",
      rock: "#b0a698",
      rocky: true,
      peaks: [
        [172, 78, 7],
        [188, 86, 9],
        [206, 64, 8],
      ],
      seed: 41,
    },
    // Msasas: flat-topped and wide, all round.
    { kind: "trees", from: 304, to: 56, r0: 108, r1: 130, count: 28, height: [12, 18], kinds: ["oak", "gum", "oak"], seed: 247 },
    { kind: "trees", from: 58, to: 134, r0: 102, r1: 130, count: 24, height: [11, 17], kinds: ["gum", "oak", "bush"], seed: 248 },
    {
      kind: "trees",
      from: 226,
      to: 314,
      r0: 104,
      r1: 126,
      count: 28,
      height: [12, 18],
      kinds: ["oak", "gum", "oak"],
      base: 3.4,
      seed: 249,
    },
    { kind: "trees", from: 148, to: 214, r0: 98, r1: 108, count: 12, height: [3, 5], kinds: ["bush"], base: 2, seed: 250 },
  ],
  life: { flags: ["pavilion"], scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
