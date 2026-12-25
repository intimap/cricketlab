/**
 * The practice ground (venue-map.js has the format): a row of nets on the grass behind a club ground, a small
 * pavilion and a shed past them, and trees all round. Nobody's watching, so there are no stands, boards or
 * scoreboard, and no rope. `lanes`: how many nets there are left and right of the one in use (sim/net-lane.js).
 */
export const NETS_MAP = {
  name: "THE NETS",
  ends: ["PAVILION END", "CAR PARK END"],
  boundary: 66,
  fence: { radius: 62, height: 1.05 },
  grass: { light: "#62a637", dark: "#4f9130", stripe: 3.6, beyond: "#5a8f3a", path: "#b5a98a" },
  lanes: { left: 2, right: 1 },
  parts: [
    { kind: "pavilion", bearing: 347, radius: 104, width: 18, depth: 9 },
    { kind: "shed", bearing: 12, radius: 72, width: 8, depth: 5 },
    { kind: "shed", bearing: 196, radius: 66, width: 9, depth: 5 },
    { kind: "carpark", from: 160, to: 186, r0: 66, r1: 80 },
    { kind: "floodlight", bearing: 38, radius: 52, height: 17 },
    { kind: "floodlight", bearing: 322, radius: 52, height: 17 },
    { kind: "path", bearing: 347, r0: 60, r1: 100, width: 2.4 },
    // Trees close behind it all, and a deeper belt past them.
    { kind: "trees", from: 14, to: 78, r0: 70, r1: 96, count: 34, height: [10, 17], kinds: ["oak", "elm", "gum"], seed: 311 },
    { kind: "trees", from: 282, to: 338, r0: 70, r1: 96, count: 30, height: [10, 17], kinds: ["elm", "oak", "gum"], seed: 312 },
    { kind: "trees", from: 334, to: 16, r0: 100, r1: 130, count: 34, height: [13, 20], kinds: ["elm", "oak", "pine"], seed: 313 },
    { kind: "trees", from: 78, to: 160, r0: 72, r1: 100, count: 34, height: [10, 16], kinds: ["oak", "gum", "elm"], seed: 314 },
    { kind: "trees", from: 200, to: 282, r0: 72, r1: 100, count: 34, height: [10, 16], kinds: ["oak", "elm", "elm"], seed: 315 },
    { kind: "trees", from: 158, to: 204, r0: 88, r1: 120, count: 30, height: [12, 19], kinds: ["elm", "oak", "pine"], seed: 316 },
    { kind: "trees", from: 16, to: 338, r0: 64, r1: 70, count: 60, height: [2, 4], kinds: ["bush"], seed: 317 },
    { kind: "trees", from: 0, to: 360, r0: 130, r1: 190, count: 150, height: [14, 22], kinds: ["oak", "elm", "gum"], seed: 318 },
  ],
  life: {},
  painted: {},
};
