import { makeTeam, look, bowler } from "../teams.js";

/**
 * South Africa: Bavuma captains, Markram opens, and Rabada, Jansen and Ngidi lead a fast attack with Maharaj's spin.
 * The squad as last named: v England, December 2026.
 */
export function southAfrica() {
  return makeTeam("SOUTH AFRICA", "SA", "#0b6b3a", "#f2b81c", 404, [
    {
      name: "Aidan Markham",
      look: look(1.83, "fair", "brown", "short", "stubble", 4),
      nick: "Marky",
      role: "opener",
      flair: 0.1,
      class: 0.05,
      bowl: bowler("offspin", 0.35),
    },
    {
      name: "Ryan Rickeltan",
      hand: "left",
      look: look(1.8, "fair", "brown", "short", "stubble", 17),
      nick: "Ricky",
      role: "keeper",
      flair: 0.15,
      class: 0.12,
      keeper: true,
    },
    {
      name: "Tony de Zorz",
      short: "de Zorz",
      hand: "left",
      look: look(1.78, "fair", "darkBrown", "short", "none", 47),
      nick: "Tony",
      role: "top",
    },
    {
      name: "Temba Bavumo",
      look: look(1.62, "dark", "black", "buzz", "full", 11, [], "stocky"),
      nick: "Temba",
      role: "top",
      class: 0.05,
    },
    {
      name: "David Beddingham",
      look: look(1.8, "fair", "brown", "short", "full", 31),
      nick: "Bedders",
      role: "middle",
      class: 0.02,
    },
    {
      name: "Wiaan Mulda",
      look: look(1.85, "fair", "brown", "short", "stubble", 12),
      nick: "Wiaan",
      role: "allround",
      class: 0.04,
      bowl: bowler("medium", 0.62, { kmh: 130 }),
    },
    {
      name: "Marco Janssen",
      hand: "left",
      look: look(2.06, "fair", "sandy", "short", "stubble", 70, [], "slim"),
      nick: "Jano",
      role: "allround",
      flair: 0.15,
      bowl: bowler("fast", 0.84, { kmh: 139, seam: 0.88, arm: "left" }),
    },
    {
      name: "Corbin Bosh",
      look: look(1.88, "fair", "brown", "short", "full", 72),
      nick: "Boschy",
      role: "tail",
      flair: 0.1,
      bowl: bowler("fast", 0.68, { kmh: 137 }),
    },
    {
      name: "Keshav Maharajh",
      look: look(1.67, "brown", "black", "short", "full", 16),
      nick: "Kesh",
      role: "tail",
      bowl: bowler("offspin", 0.8, { accuracy: 0.84, arm: "left" }),
    },
    {
      name: "Kagiso Rabado",
      look: look(1.85, "dark", "black", "buzz", "stubble", 25),
      nick: "KG",
      role: "tail",
      bowl: bowler("fast", 0.95, { kmh: 139 }),
    },
    {
      name: "Lungi Ngidy",
      look: look(1.93, "dark", "black", "buzz", "none", 22, [], "stocky"),
      nick: "Lungi",
      role: "bunny",
      bowl: bowler("fast", 0.78, { kmh: 139 }),
    },
    // Reserves
    {
      name: "Lhuan-dre Pretorious",
      short: "Pretorious",
      hand: "left",
      look: look(1.78, "fair", "brown", "short", "none", 9),
      nick: "Lhuan",
      role: "top",
      flair: 0.2,
      class: -0.03,
    },
    { name: "Zubayr Hamzah", look: look(1.75, "olive", "black", "short", "full", 26), nick: "Zubi", role: "top" },
    {
      name: "Simon Harma",
      look: look(1.88, "fair", "brown", "short", "stubble", 61),
      nick: "Harms",
      role: "tail",
      bowl: bowler("offspin", 0.8, { accuracy: 0.84 }),
    },
    {
      name: "Anrich Nortjie",
      look: look(1.88, "fair", "brown", "short", "full", 20, ["sunglasses"]),
      nick: "Nortjie",
      role: "bunny",
      bowl: bowler("fast", 0.8, { kmh: 145 }),
    },
    {
      name: "Marques Akerman",
      look: look(1.83, "fair", "brown", "short", "stubble", 19),
      nick: "Marques",
      role: "middle",
      class: -0.03,
    },
  ]);
}
