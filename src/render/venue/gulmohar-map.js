/**
 * Gulmohar Stadium as a map (venue-map.js has the format): India's home ground, a packed concrete bowl in
 * the heat. The pavilion end (end 0, bearing 0) has a cream arcade under the members' seats; the garden
 * end (end 1, bearing 180) the video screen. Two tiers round the rest, every seat taken, in the bright
 * colours of the crowd's flags; palms and flame trees outside, and a dusty, sun-baked concourse.
 */
export const GULMOHAR_MAP = {
  name: "GULMOHAR STADIUM",
  ends: ["PAVILION END", "GARDEN END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05, style: "boards" },
  grass: { light: "#78a840", dark: "#689636", stripe: 5, beyond: "#c4b28c", path: "#b8a27a", paved: true },
  // The players come out of the tunnel (the walk-outs: venue-map.js gateOf).
  gate: { bearing: 15 },
  parts: [
    { kind: "tunnel", bearing: 15, radius: 75, width: 6, depth: 4, height: 3.4 },
    // The pavilion: an arcade under the members' seats.
    {
      kind: "arcade",
      bearing: 0,
      radius: 78,
      width: 56,
      depth: 16,
      height: 5.5,
      colour: "#e6d4ae",
      roof: "#e8e2d4",
      full: 0.9,
      seed: 131,
    },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    // The bowl, packed, from either side of the pavilion round the garden end.
    { kind: "bowl", from: 32, to: 328, r0: 76, full: 0.98, seat: "#c86a2a", seed: 132 },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "scoreboard", style: "screen", bearing: 194, radius: 87.4, base: 3.2, width: 13 },
    // Palms and flame trees behind the pavilion, the city beyond.
    {
      kind: "trees",
      from: 330,
      to: 30,
      r0: 104,
      r1: 118,
      count: 16,
      height: [11, 16],
      kinds: ["palm", "palm", "oak"],
      seed: 133,
    },
  ],
  life: { scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
