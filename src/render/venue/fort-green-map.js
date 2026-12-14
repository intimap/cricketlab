/**
 * Fort Green as a map (venue-map.js has the format): Sri Lanka's home ground, beside an old sea fort. The
 * fort end (end 0, bearing 0) has the fort's stone rampart, with bastions, behind a small pavilion and a
 * grass bank; the lighthouse stands on the wall. The sea end (end 1, bearing 180) is open to the ocean
 * past a strip of sand and palms. Open stands and a terrace down the sides, coconut palms everywhere.
 *
 * The sand starts 90 m out towards the sea and the water at 98 m, as at Bayside: everything on that side
 * stays short of the beach.
 */
export const FORT_GREEN_MAP = {
  name: "FORT GREEN",
  ends: ["FORT END", "SEA END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05 },
  grass: { light: "#5aa63e", dark: "#489236", stripe: 3.6, beyond: "#6aa04a", path: "#d4c49c" },
  parts: [
    // The fort end: a pavilion and a bank under the rampart, the lighthouse on the wall.
    { kind: "rampart", from: 296, to: 64, radius: 116, height: 6.5, bastions: [326, 34], colour: "#b4a27c" },
    { kind: "pavilion", bearing: 352, radius: 94, width: 26, depth: 9 },
    { kind: "bank", from: 300, to: 340, r0: 76, r1: 92, height: 3, top: 100, people: 0.26, seed: 171, rugs: 0.1 },
    { kind: "bank", from: 8, to: 60, r0: 76, r1: 92, height: 3, top: 100, people: 0.26, seed: 172, rugs: 0.1 },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    // Stands and a terrace down the sides.
    { kind: "stand", bearing: 90, radius: 78, width: 46, depth: 12, rise: 5, eave: 8, roof: "red", seed: 173 },
    { kind: "terrace", bearing: 128, radius: 80, width: 26, depth: 9, rise: 2.6, seed: 174 },
    { kind: "stand", bearing: 270, radius: 78, width: 46, depth: 12, rise: 5, eave: 8, seed: 175 },
    { kind: "terrace", bearing: 232, radius: 80, width: 26, depth: 9, rise: 2.6, seed: 176 },
    // The sea end: sand, the ocean, the scoreboard beside the screen.
    { kind: "shore", bearing: 180, sand: 90, sea: 98 },
    // A headland out across the bay with the lighthouse on its point.
    { kind: "ridge", from: 146, to: 166, radius: 760, height: 10, colour: "#4a7a3e", peaks: [[152, 16, 8]], seed: 19 },
    { kind: "lighthouse", bearing: 160, radius: 740, base: 6, height: 26 },
    { kind: "scoreboard", bearing: 166, radius: 84, base: 1, width: 11 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "floodlight", bearing: 52, radius: 98, height: 36 },
    { kind: "floodlight", bearing: 140, radius: 84, height: 36 },
    { kind: "floodlight", bearing: 220, radius: 84, height: 36 },
    { kind: "floodlight", bearing: 308, radius: 98, height: 36 },
    // Coconut palms: inside the fort, along the beach, behind the stands.
    { kind: "trees", from: 302, to: 58, r0: 98, r1: 106, count: 14, height: [12, 18], kinds: ["palm"], seed: 177 },
    { kind: "trees", from: 126, to: 146, r0: 80, r1: 86, count: 5, height: [11, 16], kinds: ["palm"], seed: 178 },
    { kind: "trees", from: 214, to: 234, r0: 80, r1: 86, count: 5, height: [11, 16], kinds: ["palm"], seed: 179 },
    {
      kind: "trees",
      from: 60,
      to: 124,
      r0: 96,
      r1: 130,
      count: 28,
      height: [12, 19],
      kinds: ["palm", "palm", "bush"],
      seed: 180,
    },
    {
      kind: "trees",
      from: 236,
      to: 300,
      r0: 96,
      r1: 130,
      count: 28,
      height: [12, 19],
      kinds: ["palm", "palm", "oak"],
      seed: 181,
    },
  ],
  life: { flags: ["pavilion"], scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
