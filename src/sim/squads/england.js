import { makeTeam, look, bowler } from "../teams.js";

/**
 * England: Root captains a young batting order round himself and Brook, with Archer and Atkinson leading the pace.
 * The squad as last named: v South Africa, December 2026.
 */
export function england() {
  return makeTeam("ENGLAND", "ENG", "#1d2f6f", "#c8102e", 202, [
    {
      name: "Benny Dackett",
      hand: "left",
      look: look(1.7, "fair", "brown", "short", "stubble", 17, ["zinc"]),
      nick: "Ducky",
      role: "opener",
      flair: 0.2,
      class: 0.03,
    },
    {
      name: "Danny Lawrance",
      look: look(1.84, "fair", "darkBrown", "short", "full", 28),
      nick: "Lozza",
      role: "opener",
      flair: 0.1,
      class: -0.03,
      bowl: bowler("offspin", 0.2, { spin: 0.5, accuracy: 0.62 }),
    },
    {
      name: "Jacob Betham",
      hand: "left",
      look: look(1.88, "fair", "sandy", "short", "none", 34),
      nick: "Beth",
      role: "top",
      flair: 0.1,
      bowl: bowler("offspin", 0.35, { arm: "left" }),
    },
    {
      name: "Joey Rutt",
      look: look(1.83, "fair", "brown", "short", "none", 66, ["sweatbands"]),
      nick: "Rutty",
      role: "top",
      class: 0.1,
      bowl: bowler("offspin", 0.3, { spin: 0.6, accuracy: 0.72, stamina: 0.75 }),
    },
    {
      name: "Harry Brookes",
      look: look(1.83, "light", "brown", "short", "none", 88, ["sunglasses"]),
      nick: "Brooky",
      role: "middle",
      flair: 0.2,
      class: 0.08,
    },
    {
      name: "Jordan Coxon",
      look: look(1.78, "fair", "brown", "short", "stubble", 50),
      nick: "Coxy",
      role: "keeper",
      flair: 0.15,
      class: 0.06,
      keeper: true,
    },
    {
      name: "Gus Atkinsonne",
      look: look(1.88, "light", "darkBrown", "curly", "none", 37),
      nick: "Gussie",
      role: "tail",
      bowl: bowler("fast", 0.82, { kmh: 139 }),
    },
    {
      name: "Liam Patterson-Wight",
      short: "Patterson-Wight",
      hand: "left",
      look: look(1.85, "fair", "brown", "short", "stubble", 39),
      nick: "LPW",
      role: "tail",
      bowl: bowler("offspin", 0.62, { accuracy: 0.8, arm: "left" }),
    },
    {
      name: "Joffrey Archard",
      look: look(1.88, "dark", "black", "buzz", "stubble", 22, ["sunglasses"]),
      nick: "Archie",
      role: "tail",
      bowl: bowler("fast", 0.86, { kmh: 145 }),
    },
    {
      name: "Sam Cooke",
      look: look(1.85, "fair", "brown", "short", "none", 44),
      nick: "Cookie",
      role: "bunny",
      bowl: bowler("swing", 0.74, { kmh: 130, accuracy: 0.86 }),
    },
    {
      name: "Sonny Bakker",
      look: look(1.9, "fair", "lightBrown", "short", "none", 95),
      nick: "Bakes",
      role: "bunny",
      bowl: bowler("fast", 0.7, { kmh: 144 }),
    },
    // Reserves
    {
      name: "Josh Tung",
      look: look(1.88, "fair", "brown", "short", "stubble", 81),
      nick: "Tonguey",
      role: "bunny",
      bowl: bowler("fast", 0.74, { kmh: 141 }),
    },
    {
      name: "Ollie Robson",
      look: look(1.96, "fair", "brown", "short", "stubble", 11),
      nick: "Robbo",
      role: "tail",
      bowl: bowler("swing", 0.76, { kmh: 131, accuracy: 0.88 }),
    },
  ]);
}
