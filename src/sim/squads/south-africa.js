import { makeTeam, look, bowler } from "../teams.js";

/** Who plays in each format, in batting order. */
const SIDES = {
  t20: {
    captain: "Markham",
    keeper: "de Kok",
    xi: ["de Kok", "Markham", "Rickeltan", "Brevais", "Millar", "Stubbes", "Janssen", "Bosh", "Maharajh", "Rabado", "Ngidy"],
  },
  odi: {
    captain: "Bavumo",
    keeper: "de Kok",
    xi: ["de Kok", "Markham", "Bavumo", "Breetzka", "Stubbes", "Brevais", "Janssen", "Bosh", "Maharajh", "Rabado", "Ngidy"],
  },
  test: {
    captain: "Bavumo",
    keeper: "Rickeltan",
    xi: ["Markham", "Rickeltan", "de Zorz", "Bavumo", "Beddingham", "Mulda", "Janssen", "Bosh", "Maharajh", "Rabado", "Ngidy"],
  },
};

/**
 * South Africa: Bavuma captains, Markram opens, and Rabada, Jansen and Ngidi lead a fast attack with Maharaj's spin.
 * The Test squad as last named: v England, December 2026.
 * The one-day and T20 sides are the first choices from their 2026 squads.
 */
export function southAfrica(format) {
  return makeTeam(
    "SOUTH AFRICA",
    "SA",
    "#0b6b3a",
    "#f2b81c",
    404,
    [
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
      // One-day and T20 players
      {
        name: "Quinton de Kok",
        short: "de Kok",
        hand: "left",
        look: look(1.7, "fair", "sandy", "short", "stubble", 12),
        nick: "Quinny",
        role: "opener",
        flair: 0.19,
        class: 0.08,
        keeper: true,
      },
      {
        name: "Matthew Breetzka",
        look: look(1.83, "fair", "brown", "short", "stubble", 35),
        nick: "Breezy",
        role: "top",
        flair: 0.08,
        class: 0.02,
      },
      {
        name: "Tristan Stubbes",
        look: look(1.83, "fair", "sandy", "short", "none", 30),
        nick: "Stubbo",
        role: "middle",
        flair: 0.14,
        class: 0.06,
        bowl: bowler("offspin", 0.2),
      },
      {
        name: "Dewald Brevais",
        look: look(1.8, "fair", "darkBrown", "short", "none", 52),
        nick: "Dewy",
        role: "middle",
        flair: 0.22,
        class: 0.04,
      },
      {
        name: "David Millar",
        hand: "left",
        look: look(1.83, "fair", "sandy", "short", "stubble", 10),
        nick: "Davey",
        role: "middle",
        flair: 0.19,
        class: 0.06,
      },
    ],
    SIDES,
    format,
  );
}
