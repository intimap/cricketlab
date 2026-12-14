/**
 * Kloof Oval as a map (venue-map.js has the format): South Africa's home ground, under a flat-topped
 * mountain. The oaks end (end 0, bearing 0) has the pavilion and its stand under old oaks; the mountain
 * end (end 1, bearing 180) a grass bank and the screen, with the mountain's tabletop and its crags filling
 * the sky behind. Stands on the right, grass banks with picnics on the left.
 */
export const KLOOF_MAP = {
  name: "KLOOF OVAL",
  ends: ["OAKS END", "MOUNTAIN END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05 },
  grass: { light: "#64a83a", dark: "#519232", stripe: 4, beyond: "#6a9a40", path: "#c4b490" },
  parts: [
    // The oaks end.
    { kind: "pavilion", bearing: 0, radius: 98, width: 34, depth: 11 },
    { kind: "terrace", bearing: 0, radius: 84, width: 40, depth: 10, rise: 3, seed: 161 },
    { kind: "stand", bearing: 330, radius: 80, width: 22, depth: 10, eave: 6, roof: "red", seed: 162 },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    // Stands on the right.
    { kind: "stand", bearing: 64, radius: 79, width: 38, depth: 13, wall: 1.2, rise: 5.6, eave: 8.4, seed: 163 },
    { kind: "stand", bearing: 112, radius: 79, width: 38, depth: 13, wall: 1.2, rise: 5.6, eave: 8.4, seed: 164 },
    // The mountain end: a bank, the screen, the mountain behind.
    { kind: "bank", from: 146, to: 214, r0: 76, r1: 90, height: 2, top: 96, people: 0.2, seed: 165, rugs: 0.2 },
    { kind: "scoreboard", style: "screen", bearing: 198, radius: 90, base: 2, width: 12 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    // Picnic banks on the left, under the oaks.
    { kind: "bank", from: 222, to: 318, r0: 76, r1: 96, height: 3.6, top: 104, people: 0.24, seed: 166, rugs: 0.26 },
    { kind: "path", bearing: 218, r0: 74, r1: 80, width: 3 },
    { kind: "floodlight", bearing: 44, radius: 106, height: 40 },
    { kind: "floodlight", bearing: 136, radius: 104, height: 40 },
    { kind: "floodlight", bearing: 224, radius: 110, height: 40 },
    { kind: "floodlight", bearing: 316, radius: 106, height: 40 },
    // The mountain: a tabletop with crags either side, the foothills lower and nearer.
    { kind: "ridge", from: 120, to: 250, radius: 1400, height: 26, colour: "#4a6c42", peaks: [[204, 44, 26]], seed: 11 },
    {
      kind: "ridge",
      from: 100,
      to: 270,
      radius: 3200,
      height: 44,
      colour: "#4c5e56",
      rock: "#968e7e",
      rocky: true,
      peaks: [
        [178, 128, 13, true],
        [161, 112, 6],
        [196, 120, 5],
      ],
      seed: 13,
    },
    // Old oaks behind the pavilion and over the banks, pines on the mountain's slopes.
    { kind: "trees", from: 300, to: 60, r0: 108, r1: 130, count: 30, height: [17, 25], kinds: ["oak", "oak", "elm"], seed: 167 },
    {
      kind: "trees",
      from: 228,
      to: 316,
      r0: 106,
      r1: 126,
      count: 28,
      height: [15, 22],
      kinds: ["oak", "oak", "pine"],
      base: 3.6,
      seed: 168,
    },
    { kind: "trees", from: 150, to: 210, r0: 100, r1: 110, count: 14, height: [3, 5], kinds: ["bush"], base: 2, seed: 169 },
    { kind: "trees", from: 40, to: 140, r0: 108, r1: 140, count: 30, height: [12, 20], kinds: ["oak", "pine", "gum"], seed: 170 },
  ],
  life: { flags: ["pavilion"], scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
