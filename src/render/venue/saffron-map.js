/**
 * Saffron Park as a map (venue-map.js has the format): Afghanistan's home ground, on a high plain ringed with bare
 * mountains, snow on the tallest. The orchard end (end 0, bearing 0) has the pavilion and its terrace in front of
 * poplars and fruit trees; the pass end (end 1, bearing 180) low banks and the gap in the range. Stands
 * down both sides, flags along them.
 */
export const SAFFRON_MAP = {
  name: "SAFFRON PARK",
  ends: ["ORCHARD END", "PASS END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05 },
  grass: { light: "#7fa644", dark: "#6d9338", stripe: 4.2, beyond: "#b8a374", path: "#c9b58a" },
  parts: [
    { kind: "pavilion", bearing: 0, radius: 97, width: 32, depth: 10 },
    { kind: "terrace", bearing: 0, radius: 84, width: 42, depth: 10, rise: 3, seed: 221 },
    { kind: "tents", from: 24, to: 46, radius: 80, colours: ["#1c1c20", "#c8343a", "#2f8a4a"] },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    { kind: "stand", bearing: 78, radius: 79, width: 44, depth: 12, rise: 5, eave: 7.8, seed: 222 },
    { kind: "terrace", bearing: 118, radius: 80, width: 30, depth: 9, rise: 2.8, seed: 223 },
    { kind: "stand", bearing: 278, radius: 79, width: 44, depth: 12, rise: 5, eave: 7.8, seed: 224 },
    { kind: "terrace", bearing: 238, radius: 80, width: 30, depth: 9, rise: 2.8, seed: 225 },
    // The pass end: low banks either side of the screen.
    { kind: "bank", from: 142, to: 216, r0: 76, r1: 90, height: 2, top: 96, people: 0.3, seed: 226, rugs: 0.12 },
    { kind: "scoreboard", bearing: 196, radius: 92, base: 2, width: 12 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "floodlight", bearing: 48, radius: 104, height: 36 },
    { kind: "floodlight", bearing: 134, radius: 104, height: 36 },
    { kind: "floodlight", bearing: 226, radius: 104, height: 36 },
    { kind: "floodlight", bearing: 312, radius: 104, height: 36 },
    // Dry foothills, then the range all round, lowest at the pass.
    {
      kind: "ridge",
      from: 90,
      to: 270,
      radius: 1000,
      height: 18,
      colour: "#a08a62",
      peaks: [
        [128, 40, 18],
        [232, 44, 20],
      ],
      seed: 23,
    },
    {
      kind: "ridge",
      from: 0,
      to: 360,
      radius: 3000,
      height: 56,
      colour: "#8c7c68",
      rock: "#e4e4e0",
      rocky: true,
      peaks: [
        [142, 146, 16],
        [214, 150, 15],
        [24, 128, 22],
        [330, 134, 20],
        [270, 118, 18],
      ],
      seed: 29,
    },
    // Poplars and fruit trees at the orchard end, a few along the sides.
    {
      kind: "trees",
      from: 306,
      to: 54,
      r0: 108,
      r1: 130,
      count: 30,
      height: [13, 21],
      kinds: ["elm", "elm", "bush", "oak"],
      seed: 227,
    },
    { kind: "trees", from: 62, to: 136, r0: 100, r1: 122, count: 14, height: [9, 15], kinds: ["elm", "bush"], seed: 228 },
    { kind: "trees", from: 222, to: 298, r0: 100, r1: 122, count: 14, height: [9, 15], kinds: ["elm", "bush"], seed: 229 },
  ],
  life: { flags: ["pavilion"], scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
