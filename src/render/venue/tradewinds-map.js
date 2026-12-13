/**
 * Tradewinds Oval as a map (venue-map.js has the format): the West Indies' home ground, on an island. The
 * pavilion end (end 0, bearing 0) has the pavilion and a party stand under striped awnings, with the green
 * hills of the island rising behind. The beach end (end 1, bearing 180) opens onto the bay: sand, palms,
 * yachts at anchor. A double-decker stand on the right, a grass mound on the left.
 *
 * The sand starts 88 m out towards the bay and the water at 96 m.
 */
export const TRADEWINDS_MAP = {
  name: "TRADEWINDS OVAL",
  ends: ["PAVILION END", "BEACH END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05 },
  grass: { light: "#62ac3c", dark: "#509834", stripe: 3.8, beyond: "#68a446", path: "#d8c8a0" },
  parts: [
    // The pavilion end, and the party stand beside it under its awnings.
    { kind: "pavilion", bearing: 0, radius: 96, width: 30, depth: 10 },
    { kind: "terrace", bearing: 0, radius: 83, width: 36, depth: 10, rise: 2.8, seed: 191 },
    { kind: "tents", from: 22, to: 52, radius: 80, colours: ["#f2c230", "#2a8a4a", "#c8343a", "#f2c230", "#2a8a4a"] },
    { kind: "stand", bearing: 334, radius: 80, width: 22, depth: 9, eave: 6, roof: "red", seed: 192 },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    // The double-decker on the right.
    {
      kind: "arcade",
      bearing: 92,
      radius: 78,
      width: 52,
      depth: 14,
      height: 5,
      colour: "#e8d8b8",
      roof: "#b84a36",
      full: 0.8,
      seed: 193,
    },
    // The beach end: the bay, a scoreboard beside the screen.
    { kind: "shore", bearing: 180, sand: 88, sea: 96 },
    { kind: "yachts", from: 150, to: 212, r0: 130, r1: 300, count: 8, seed: 194 },
    { kind: "scoreboard", bearing: 194, radius: 83, base: 1, width: 11 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    // The mound on the left.
    { kind: "bank", from: 232, to: 306, r0: 76, r1: 94, height: 4.2, top: 100, people: 0.3, seed: 195, rugs: 0.06 },
    { kind: "carpark", from: 118, to: 136, r0: 80, r1: 94 },
    { kind: "floodlight", bearing: 50, radius: 100, height: 36 },
    { kind: "floodlight", bearing: 140, radius: 86, height: 36 },
    { kind: "floodlight", bearing: 220, radius: 86, height: 36 },
    { kind: "floodlight", bearing: 310, radius: 100, height: 36 },
    // The island's hills behind the pavilion.
    {
      kind: "ridge",
      from: 280,
      to: 80,
      radius: 1100,
      height: 34,
      colour: "#3e7a3a",
      peaks: [
        [350, 52, 20],
        [40, 46, 16],
      ],
      seed: 17,
    },
    // Palms along the beach and all round, and the hills' forest.
    { kind: "trees", from: 126, to: 146, r0: 80, r1: 86, count: 5, height: [11, 16], kinds: ["palm"], seed: 196 },
    { kind: "trees", from: 214, to: 234, r0: 80, r1: 86, count: 5, height: [11, 16], kinds: ["palm"], seed: 197 },
    {
      kind: "trees",
      from: 300,
      to: 60,
      r0: 108,
      r1: 130,
      count: 26,
      height: [12, 18],
      kinds: ["palm", "palm", "oak", "bush"],
      seed: 198,
    },
    {
      kind: "trees",
      from: 60,
      to: 124,
      r0: 100,
      r1: 130,
      count: 24,
      height: [12, 18],
      kinds: ["palm", "bush", "palm"],
      seed: 199,
    },
    {
      kind: "trees",
      from: 228,
      to: 302,
      r0: 104,
      r1: 130,
      count: 26,
      height: [12, 18],
      kinds: ["palm", "oak", "palm"],
      base: 2,
      seed: 200,
    },
  ],
  life: { flags: ["pavilion"], scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
