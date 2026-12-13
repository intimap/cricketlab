import { makeTeam, look, bowler } from "../teams.js";

/**
 * The West Indies: Chase captains and bowls off-spin, two left-handed openers, Roach, Joseph and Seales for pace.
 * The squad as last named: in Bangladesh, October 2026.
 */
export function westIndies() {
  return makeTeam("WEST INDIES", "WI", "#7b1b30", "#f2b51c", 707, [
    {
      name: "John Cambell",
      hand: "left",
      look: look(1.78, "dark", "black", "buzz", "stubble", 9),
      nick: "Soup",
      role: "opener",
      flair: 0.1,
    },
    {
      name: "Tag Chanderpal",
      hand: "left",
      look: look(1.75, "brown", "black", "short", "stubble", 28),
      nick: "Tagi",
      role: "opener",
    },
    { name: "Brandon Kinge", look: look(1.8, "dark", "black", "short", "none", 53), nick: "Kingy", role: "top", flair: 0.15 },
    {
      name: "Kavem Hodj",
      look: look(1.83, "dark", "black", "buzz", "full", 31),
      nick: "Kavem",
      role: "top",
      bowl: bowler("offspin", 0.3, { arm: "left" }),
    },
    {
      name: "Roston Chace",
      look: look(1.78, "dark", "black", "buzz", "full", 14),
      nick: "Rosty",
      role: "allround",
      class: 0.04,
      bowl: bowler("offspin", 0.66),
    },
    {
      name: "Justin Greeves",
      look: look(1.8, "dark", "black", "short", "stubble", 42),
      nick: "Greevesy",
      role: "allround",
      bowl: bowler("medium", 0.6, { kmh: 128 }),
    },
    {
      name: "Joshua Da Silver",
      short: "Da Silver",
      look: look(1.73, "brown", "black", "short", "stubble", 15),
      nick: "Josh",
      role: "keeper",
      class: 0.04,
      keeper: true,
    },
    {
      name: "Jomel Warican",
      look: look(1.75, "dark", "black", "short", "stubble", 72),
      nick: "Jomel",
      role: "tail",
      bowl: bowler("offspin", 0.72, { accuracy: 0.84, arm: "left" }),
    },
    {
      name: "Kemar Roache",
      look: look(1.8, "dark", "black", "buzz", "stubble", 39, [], "stocky"),
      nick: "Roachy",
      role: "tail",
      bowl: bowler("swing", 0.8, { accuracy: 0.84, kmh: 132 }),
    },
    {
      name: "Shamar Jozef",
      look: look(1.83, "dark", "black", "short", "none", 85),
      nick: "Shamar",
      role: "bunny",
      bowl: bowler("fast", 0.84, { kmh: 145 }),
    },
    {
      name: "Jayden Seels",
      look: look(1.88, "dark", "black", "short", "none", 68, [], "slim"),
      nick: "Seales",
      role: "bunny",
      bowl: bowler("fast", 0.78, { kmh: 140 }),
    },
    // Reserves
    {
      name: "Amir Jangu",
      look: look(1.78, "brown", "black", "short", "stubble", 7),
      nick: "Amir",
      role: "keeper",
      flair: 0.15,
      keeper: true,
    },
    { name: "Kevin Wickam", look: look(1.83, "dark", "black", "buzz", "none", 24), nick: "Wicky", role: "middle", class: -0.03 },
    {
      name: "Keemo Paull",
      look: look(1.83, "dark", "black", "short", "stubble", 54),
      nick: "Keemo",
      role: "allround",
      bowl: bowler("fast", 0.62, { kmh: 138 }),
    },
    {
      name: "Joshua Bishup",
      look: look(1.8, "dark", "black", "short", "none", 64),
      nick: "Bish",
      role: "bunny",
      bowl: bowler("offspin", 0.6, { arm: "left" }),
    },
  ]);
}
