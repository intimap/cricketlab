/**
 * Five Rivers Stadium as a map (venue-map.js has the format): Pakistan's home ground, an open stadium on
 * the plains. The gate end (end 0, bearing 0) has the long arcade of the old enclosure, the pavilion end
 * (end 1, bearing 180) the pavilion's arched front with the screen beside it. Open stands without roofs
 * round the sides, palms and eucalyptus behind, and dust in the air.
 */
export const FIVE_RIVERS_MAP = {
  name: "FIVE RIVERS STADIUM",
  ends: ["GATE END", "PAVILION END"],
  boundary: 66,
  fence: { radius: 72, height: 1.05, style: "boards" },
  grass: { light: "#6ea23c", dark: "#5c8e32", stripe: 4.8, beyond: "#c8b890", path: "#bca880", paved: true },
  // The players come out of the tunnel (the walk-outs: venue-map.js gateOf).
  gate: { bearing: 195 },
  parts: [
    { kind: "tunnel", bearing: 195, radius: 75, width: 6, depth: 4, height: 3.4 },
    // The gate end: the old enclosure's arcade.
    {
      kind: "arcade",
      bearing: 0,
      radius: 78,
      width: 60,
      depth: 14,
      height: 5,
      colour: "#d8c098",
      roof: false,
      full: 0.9,
      seed: 151,
    },
    { kind: "sightscreen", bearing: 0, radius: 69.8, width: 12, height: 5 },
    // Open stands round the sides, no roof.
    { kind: "bowl", from: 30, to: 150, r0: 76, full: 0.9, seat: "#2a7a44", roof: false, seed: 152 },
    { kind: "bowl", from: 210, to: 330, r0: 76, full: 0.9, seat: "#2a7a44", roof: false, seed: 153 },
    // The pavilion end: green-roofed arches, the screen beside the sightscreen.
    {
      kind: "arcade",
      bearing: 180,
      radius: 80,
      width: 50,
      depth: 14,
      height: 6,
      colour: "#c8805a",
      roof: "#3c7a4a",
      full: 0.7,
      seed: 154,
    },
    { kind: "sightscreen", bearing: 180, radius: 69.8, width: 12, height: 5 },
    { kind: "scoreboard", style: "screen", bearing: 154, radius: 92, base: 3, width: 12 },
    { kind: "scoreboard", style: "screen", bearing: 206, radius: 92, base: 3, width: 12 },
    // Floodlights at the corners.
    { kind: "floodlight", bearing: 30, radius: 116, height: 44 },
    { kind: "floodlight", bearing: 150, radius: 116, height: 44 },
    { kind: "floodlight", bearing: 210, radius: 116, height: 44 },
    { kind: "floodlight", bearing: 330, radius: 116, height: 44 },
    // Palms and eucalyptus all round, behind the stands.
    {
      kind: "trees",
      from: 330,
      to: 30,
      r0: 102,
      r1: 116,
      count: 14,
      height: [12, 17],
      kinds: ["palm", "gum", "palm"],
      seed: 155,
    },
    {
      kind: "trees",
      from: 150,
      to: 210,
      r0: 104,
      r1: 118,
      count: 14,
      height: [12, 17],
      kinds: ["palm", "palm", "gum"],
      seed: 156,
    },
    { kind: "trees", from: 0, to: 360, r0: 124, r1: 170, count: 70, height: [12, 20], kinds: ["gum", "palm", "oak"], seed: 157 },
  ],
  life: { scoreboard: "scoreboard", crowd: "crowd" },
  painted: {},
};
