/**
 * Abbeyfield as a map (venue-map.js has the format): England's home ground, an old county ground in a
 * cathedral town. The pavilion end (end 0, bearing 0) has the white pavilion behind its terrace; the
 * Abbey end (end 1, bearing 180) the hand-turned scoreboard on a low bank, with the abbey's spire over
 * the elms behind it. The brick Old Stand on the right, marquees in the corner, and limes and oaks round
 * the rest.
 */
export const ABBEYFIELD_MAP = {
  name: "ABBEYFIELD",
  ends: ["PAVILION END", "ABBEY END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05 },
  grass: { light: "#5c9e3a", dark: "#4a8a30", stripe: 3.2, beyond: "#5a8a3c", path: "#b0a488" },
  parts: [
    // The pavilion end.
    { kind: "pavilion", bearing: 0, radius: 98, width: 40, depth: 12 },
    { kind: "terrace", bearing: 0, radius: 84, width: 50, depth: 11, rise: 3, seed: 111 },
    { kind: "stand", bearing: 30, radius: 80, width: 20, depth: 9, eave: 5.2, walls: "brick", seed: 112 },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    // The Old Stand, brick, square on the right.
    { kind: "stand", bearing: 88, radius: 78, width: 54, depth: 14, wall: 1.2, rise: 6, eave: 8.6, walls: "brick", seed: 113 },
    // Marquees in the corner, the scoreboard on the low bank at the Abbey end.
    { kind: "tents", from: 120, to: 150, radius: 80, colours: ["#f0ece0", "#2f4f8a", "#f0ece0", "#8a2f3a"] },
    { kind: "bank", from: 152, to: 214, r0: 76, r1: 86, height: 1.8, top: 92, people: 0.2, seed: 114, rugs: 0.18 },
    { kind: "scoreboard", bearing: 166, radius: 92, base: 1.8, width: 12 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "spire", bearing: 187, radius: 520, height: 46 },
    // The left: a members' stand, the nets and the groundsman's shed.
    { kind: "stand", bearing: 262, radius: 79, width: 36, depth: 11, rise: 4.4, eave: 7, roof: "red", seed: 115 },
    { kind: "terrace", bearing: 222, radius: 80, width: 22, depth: 8, rise: 2.4, seed: 116 },
    { kind: "nets", from: 296, to: 310, r0: 78, r1: 96, lanes: 3 },
    { kind: "shed", bearing: 322, radius: 86, width: 7, depth: 4.5 },
    { kind: "path", bearing: 0, r0: 74, r1: 84, width: 2.4 },
    { kind: "path", bearing: 238, r0: 74, r1: 80, width: 2.4 },
    // Short floodlight masts.
    { kind: "floodlight", bearing: 50, radius: 98, height: 32 },
    { kind: "floodlight", bearing: 132, radius: 98, height: 32 },
    { kind: "floodlight", bearing: 228, radius: 100, height: 32 },
    { kind: "floodlight", bearing: 312, radius: 102, height: 32 },
    // Limes and oaks behind the pavilion, elms round the Abbey end (low enough for the spire), oaks all round.
    { kind: "trees", from: 312, to: 48, r0: 112, r1: 130, count: 30, height: [16, 24], kinds: ["oak", "elm"], seed: 117 },
    {
      kind: "trees",
      from: 140,
      to: 176,
      r0: 100,
      r1: 124,
      count: 14,
      height: [11, 16],
      kinds: ["elm", "oak", "bush"],
      seed: 118,
    },
    { kind: "trees", from: 214, to: 226, r0: 100, r1: 124, count: 6, height: [11, 16], kinds: ["elm", "oak"], seed: 122 },
    { kind: "trees", from: 176, to: 214, r0: 98, r1: 106, count: 14, height: [3, 5], kinds: ["bush"], seed: 123 },
    { kind: "trees", from: 56, to: 128, r0: 100, r1: 124, count: 26, height: [14, 22], kinds: ["oak", "elm"], seed: 119 },
    { kind: "trees", from: 228, to: 300, r0: 96, r1: 124, count: 28, height: [13, 21], kinds: ["oak", "oak", "elm"], seed: 120 },
    {
      kind: "trees",
      from: 196,
      to: 170,
      r0: 134,
      r1: 200,
      count: 136,
      height: [12, 20],
      kinds: ["oak", "elm", "oak"],
      seed: 121,
    },
  ],
  life: { flags: ["pavilion", "scoreboard"], scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
