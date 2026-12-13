/**
 * Tussock Park as a map (venue-map.js has the format): New Zealand's home ground, a grass-bank ground in a
 * valley. The terrace end (end 0, bearing 0) has a small modern stand and the pavilion's terrace; the hills
 * end (end 1, bearing 180) is all grass bank, with green hills rising behind it and the snow-dusted range
 * beyond. Banks the whole way round the sides, people on rugs on them, poplars and pines.
 */
export const TUSSOCK_MAP = {
  name: "TUSSOCK PARK",
  ends: ["TERRACE END", "HILLS END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05 },
  grass: { light: "#5ea83e", dark: "#4c9434", stripe: 3.8, beyond: "#5e9a44", path: "#b8b090" },
  parts: [
    // The terrace end: the pavilion behind its terrace, a stand alongside.
    { kind: "pavilion", bearing: 0, radius: 98, width: 30, depth: 10 },
    { kind: "terrace", bearing: 0, radius: 84, width: 36, depth: 10, rise: 2.8, seed: 141 },
    { kind: "stand", bearing: 32, radius: 79, width: 30, depth: 10, rise: 4, eave: 7, seed: 142 },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    // Banks all round the rest.
    { kind: "bank", from: 56, to: 152, r0: 76, r1: 94, height: 4.5, top: 102, people: 0.2, seed: 143, rugs: 0.22 },
    { kind: "bank", from: 152, to: 208, r0: 76, r1: 94, height: 2.6, top: 100, people: 0.18, seed: 144, rugs: 0.25 },
    { kind: "scoreboard", bearing: 166, radius: 96, base: 2.6, width: 11 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "bank", from: 208, to: 318, r0: 76, r1: 94, height: 4.5, top: 102, people: 0.2, seed: 145, rugs: 0.22 },
    { kind: "tents", from: 320, to: 338, radius: 80, colours: ["#1e1e22", "#f0ece0", "#1e1e22"] },
    // Low light towers.
    { kind: "floodlight", bearing: 48, radius: 104, height: 34 },
    { kind: "floodlight", bearing: 132, radius: 108, height: 34 },
    { kind: "floodlight", bearing: 228, radius: 108, height: 34 },
    { kind: "floodlight", bearing: 312, radius: 104, height: 34 },
    // The valley: green hills close behind the hills end, the range far off all round.
    {
      kind: "ridge",
      from: 100,
      to: 260,
      radius: 900,
      height: 22,
      colour: "#4c7a40",
      peaks: [
        [172, 44, 22],
        [214, 38, 18],
      ],
      seed: 3,
    },
    {
      kind: "ridge",
      from: 0,
      to: 360,
      radius: 2600,
      height: 62,
      colour: "#647e74",
      rock: "#d8dcd8",
      rocky: true,
      peaks: [
        [196, 128, 16],
        [150, 116, 22],
        [18, 112, 26],
        [338, 104, 18],
      ],
      seed: 8,
    },
    // Poplars and pines on the banks' tops, the town's trees behind the pavilion.
    {
      kind: "trees",
      from: 60,
      to: 150,
      r0: 106,
      r1: 120,
      count: 24,
      height: [14, 22],
      kinds: ["pine", "elm", "pine"],
      base: 4.5,
      seed: 146,
    },
    {
      kind: "trees",
      from: 210,
      to: 312,
      r0: 106,
      r1: 120,
      count: 24,
      height: [14, 22],
      kinds: ["pine", "elm", "pine"],
      base: 4.5,
      seed: 147,
    },
    { kind: "trees", from: 154, to: 206, r0: 102, r1: 112, count: 12, height: [3, 5], kinds: ["bush"], base: 2.6, seed: 148 },
    { kind: "trees", from: 314, to: 52, r0: 112, r1: 140, count: 30, height: [12, 18], kinds: ["elm", "oak", "pine"], seed: 149 },
  ],
  life: { flags: ["pavilion", "scoreboard"], scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
