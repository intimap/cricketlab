/**
 * Shapla Stadium as a map (venue-map.js has the format): Bangladesh's home ground, named for the water lily. The
 * pavilion end (end 0, bearing 0) has a white arcade under the members' seats; the river end (end 1, bearing
 * 180) the video screen in a bowl of green seats, open at the corners by the pavilion, where palms look over the wall.
 */
export const SHAPLA_MAP = {
  name: "SHAPLA STADIUM",
  ends: ["PAVILION END", "RIVER END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05, style: "boards" },
  grass: { light: "#5fa63c", dark: "#4e9232", stripe: 4.4, beyond: "#7aa050", path: "#bcae8c", paved: true },
  // The players come out of the tunnel (the walk-outs: venue-map.js gateOf).
  gate: { bearing: 14 },
  parts: [
    { kind: "tunnel", bearing: 14, radius: 75, width: 6, depth: 4, height: 3.4 },
    {
      kind: "arcade",
      bearing: 0,
      radius: 78,
      width: 50,
      depth: 15,
      height: 5,
      colour: "#ece8da",
      roof: "#2f7a55",
      full: 0.92,
      seed: 211,
    },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    { kind: "bowl", from: 48, to: 312, r0: 76, full: 0.95, seat: "#2a7a4a", seed: 212 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "scoreboard", style: "screen", bearing: 166, radius: 87.4, base: 3.2, width: 13 },
    // Palms and rain trees in the open corners and behind the pavilion.
    {
      kind: "trees",
      from: 312,
      to: 48,
      r0: 100,
      r1: 122,
      count: 26,
      height: [12, 18],
      kinds: ["palm", "palm", "oak", "bush"],
      seed: 213,
    },
  ],
  life: { scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
