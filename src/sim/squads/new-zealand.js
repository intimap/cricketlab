import { makeTeam, look, bowler } from "../teams.js";

/**
 * New Zealand: Latham captains two left-handed openers, Ravindra and Mitchell bat in the middle, and a tall seam attack.
 * The squad as last named: in Australia, December 2026.
 */
export function newZealand() {
  return makeTeam("NEW ZEALAND", "NZ", "#141414", "#b8bcc2", 303, [
    {
      name: "Tom Lathem",
      hand: "left",
      look: look(1.75, "fair", "brown", "short", "stubble", 48),
      nick: "Lath",
      role: "opener",
      flair: 0.05,
      class: 0.04,
    },
    {
      name: "Devlin Conroy",
      hand: "left",
      look: look(1.83, "light", "brown", "short", "full", 88),
      nick: "Conny",
      role: "opener",
      class: 0.04,
    },
    { name: "Will Yung", look: look(1.79, "fair", "brown", "short", "stubble", 32), nick: "Youngy", role: "top" },
    {
      name: "Rachin Ravindran",
      hand: "left",
      look: look(1.78, "olive", "black", "short", "none", 8),
      nick: "Rach",
      role: "top",
      flair: 0.15,
      class: 0.05,
      bowl: bowler("offspin", 0.45, { accuracy: 0.7, arm: "left" }),
    },
    {
      name: "Darryl Mitchum",
      look: look(1.92, "fair", "sandy", "short", "full", 75, [], "stocky"),
      nick: "Mitch",
      role: "middle",
      flair: 0.1,
      class: 0.07,
    },
    {
      name: "Glen Phillipson",
      look: look(1.8, "light", "brown", "short", "stubble", 23, ["sunglasses"]),
      nick: "Phillo",
      role: "allround",
      flair: 0.2,
      bowl: bowler("offspin", 0.6),
    },
    {
      name: "Tom Blundel",
      look: look(1.78, "fair", "brown", "short", "stubble", 66),
      nick: "Blunders",
      role: "keeper",
      class: 0.08,
      keeper: true,
    },
    {
      name: "Nathan Smithe",
      look: look(1.85, "fair", "brown", "short", "none", 50),
      nick: "Smithy",
      role: "allround",
      bowl: bowler("medium", 0.62, { kmh: 133 }),
    },
    {
      name: "Matt Henri",
      look: look(1.84, "fair", "brown", "short", "stubble", 21),
      nick: "Henners",
      role: "tail",
      bowl: bowler("fast", 0.86, { kmh: 139 }),
    },
    {
      name: "Kyle Jameison",
      look: look(2.03, "fair", "brown", "short", "full", 64, [], "slim"),
      nick: "Jamo",
      role: "tail",
      bowl: bowler("fast", 0.8, { kmh: 139, seam: 0.9 }),
    },
    {
      name: "Will O'Rourk",
      look: look(1.93, "fair", "lightBrown", "short", "none", 82, [], "slim"),
      nick: "Rourky",
      role: "bunny",
      bowl: bowler("fast", 0.78, { kmh: 146 }),
    },
    // Reserves
    {
      name: "Henry Nicolls",
      hand: "left",
      look: look(1.78, "fair", "brown", "short", "stubble", 86),
      nick: "Nicho",
      role: "middle",
    },
    {
      name: "Jacob Duffey",
      look: look(1.9, "fair", "brown", "short", "full", 92),
      nick: "Duff",
      role: "bunny",
      bowl: bowler("swing", 0.76, { kmh: 133 }),
    },
    {
      name: "Dean Foxcraft",
      look: look(1.85, "fair", "brown", "short", "stubble", 45),
      nick: "Foxy",
      role: "allround",
      bowl: bowler("offspin", 0.5),
    },
    {
      name: "Michael Raye",
      look: look(1.88, "fair", "sandy", "short", "stubble", 77),
      nick: "Raysie",
      role: "bunny",
      bowl: bowler("fast", 0.68, { kmh: 138 }),
    },
    {
      name: "Matt Fischer",
      look: look(1.86, "fair", "brown", "short", "none", 13),
      nick: "Fish",
      role: "bunny",
      bowl: bowler("fast", 0.68, { kmh: 140 }),
    },
  ]);
}
