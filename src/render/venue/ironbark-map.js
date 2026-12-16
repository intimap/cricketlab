/**
 * Ironbark Oval as a map (venue-map.js has the format): Australia's home ground, a big suburban oval.
 * The members' end (end 0, bearing 0) has the members' pavilion in the stadium style, and the bowl runs
 * round the right-hand side, two tiers under a roof. The Hill end (end 1, bearing 180) is a long grass
 * hill with gum trees on top and the video screen up on it; a red-roofed stand and a terrace on the left.
 */
export const IRONBARK_MAP = {
  name: "IRONBARK OVAL",
  ends: ["MEMBERS END", "HILL END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05, style: "boards" },
  grass: { light: "#6aa83c", dark: "#579236", stripe: 4.2, beyond: "#8c9a5a", path: "#c8b48a" },
  // The players come out of the tunnel (the walk-outs: venue-map.js gateOf).
  gate: { bearing: 15 },
  parts: [
    { kind: "tunnel", bearing: 15, radius: 75, width: 6, depth: 4, height: 3.4 },
    // The members' end and the bowl round the right.
    { kind: "bowl", from: 336, to: 24, r0: 76, members: true, full: 0.8, seed: 101 },
    { kind: "bowl", from: 24, to: 122, r0: 76, full: 0.88, seat: "#2a6a52", seed: 102 },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    // The Hill: a long grass slope, crowd all over it, the screen up on top.
    { kind: "bank", from: 136, to: 226, r0: 76, r1: 102, height: 7, top: 112, people: 0.34, seed: 103, rugs: 0.08 },
    { kind: "scoreboard", style: "screen", bearing: 200, radius: 88, base: 2.4, width: 14 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    // The left: a red-roofed stand and a terrace beside it.
    { kind: "stand", bearing: 262, radius: 79, width: 44, depth: 12, wall: 1.2, rise: 5, eave: 8, roof: "red", seed: 104 },
    { kind: "terrace", bearing: 302, radius: 80, width: 34, depth: 10, rise: 3, seed: 105 },
    { kind: "terrace", bearing: 232, radius: 80, width: 20, depth: 8, rise: 2.4, seed: 106 },
    { kind: "path", bearing: 130, r0: 74, r1: 80, width: 3 },
    { kind: "path", bearing: 328, r0: 74, r1: 82, width: 3 },
    // Light towers, tall over the stands.
    { kind: "floodlight", bearing: 52, radius: 120, height: 52 },
    { kind: "floodlight", bearing: 130, radius: 112, height: 48 },
    { kind: "floodlight", bearing: 230, radius: 104, height: 48 },
    { kind: "floodlight", bearing: 308, radius: 110, height: 52 },
    // Gums on the Hill and behind the left, the suburb's trees beyond.
    {
      kind: "trees",
      from: 138,
      to: 222,
      r0: 114,
      r1: 128,
      count: 26,
      height: [12, 20],
      kinds: ["gum", "gum", "bush"],
      base: 7,
      seed: 107,
    },
    { kind: "trees", from: 228, to: 330, r0: 100, r1: 130, count: 34, height: [10, 17], kinds: ["gum", "gum", "elm"], seed: 108 },
    { kind: "trees", from: 130, to: 330, r0: 140, r1: 210, count: 90, height: [11, 18], kinds: ["gum", "elm", "oak"], seed: 109 },
  ],
  life: { scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
