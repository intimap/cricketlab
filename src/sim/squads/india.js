import { makeTeam, look, bowler } from "../teams.js";

/**
 * India: Gill captains a young top order, Pant keeps, three spinning all-rounders, and Bumrah leads the pace.
 * The squad as last named: v New Zealand, November 2026.
 */
export function india() {
  return makeTeam("INDIA", "IND", "#1a3f8f", "#f28c28", 404, [
    {
      name: "Yashasvi Jaiswel",
      hand: "left",
      look: look(1.74, "tan", "black", "short", "none", 64),
      nick: "Jaissy",
      role: "opener",
      flair: 0.15,
      class: 0.07,
    },
    { name: "KL Rahool", look: look(1.8, "olive", "black", "short", "full", 1), nick: "Rahul", role: "opener", class: 0.04 },
    { name: "Sai Sudarshen", hand: "left", look: look(1.83, "tan", "black", "short", "stubble", 30), nick: "Sai", role: "top" },
    {
      name: "Shubman Gil",
      look: look(1.78, "olive", "black", "short", "stubble", 77),
      nick: "Shubh",
      role: "top",
      flair: 0.1,
      class: 0.07,
    },
    {
      name: "Rishabh Pantt",
      hand: "left",
      look: look(1.7, "tan", "black", "short", "stubble", 17, [], "stocky"),
      nick: "Spidey",
      role: "keeper",
      flair: 0.3,
      class: 0.14,
      keeper: true,
      // Heavy for his size, on a short handle.
      blade: { weight: 1.3, edges: 43, handle: "short" },
    },
    {
      name: "Ravindra Jadeya",
      hand: "left",
      look: look(1.73, "tan", "black", "short", "full", 8),
      nick: "Jaddu",
      role: "allround",
      flair: 0.15,
      class: 0.06,
      bowl: bowler("offspin", 0.8, { accuracy: 0.88, arm: "left" }),
    },
    {
      name: "Nitish Kumar Reddi",
      short: "Reddi",
      look: look(1.76, "tan", "black", "short", "stubble", 91),
      nick: "Nitish",
      role: "allround",
      flair: 0.1,
      bowl: bowler("medium", 0.5, { kmh: 128 }),
    },
    {
      name: "Washington Sundaram",
      hand: "left",
      look: look(1.83, "tan", "black", "short", "full", 5),
      nick: "Washi",
      role: "allround",
      bowl: bowler("offspin", 0.72, { accuracy: 0.84 }),
    },
    {
      name: "Kuldeep Yadev",
      hand: "left",
      look: look(1.68, "tan", "black", "short", "none", 23),
      nick: "Kuldeep",
      role: "tail",
      bowl: bowler("legspin", 0.8, { arm: "left" }),
    },
    {
      name: "Jasprit Bumrow",
      look: look(1.78, "tan", "black", "short", "stubble", 93),
      nick: "Boom",
      role: "bunny",
      bowl: bowler("fast", 0.96, { kmh: 141, accuracy: 0.92 }),
    },
    {
      name: "Mohammed Siraaj",
      look: look(1.78, "brown", "black", "short", "full", 73),
      nick: "Miyan",
      role: "bunny",
      bowl: bowler("fast", 0.82, { kmh: 139 }),
    },
    // Reserves
    {
      name: "Devdutt Padikal",
      hand: "left",
      look: look(1.88, "tan", "black", "short", "full", 37),
      nick: "Devdutt",
      role: "top",
    },
    {
      name: "Dhruv Jurell",
      look: look(1.75, "olive", "black", "short", "stubble", 21),
      nick: "Jurel",
      role: "keeper",
      class: 0.06,
      keeper: true,
    },
    {
      name: "Akaash Deep",
      look: look(1.83, "brown", "black", "short", "full", 41),
      nick: "AD",
      role: "bunny",
      bowl: bowler("fast", 0.76, { kmh: 136 }),
    },
    {
      name: "Prasidh Krishnah",
      look: look(1.93, "brown", "black", "short", "stubble", 43, [], "slim"),
      nick: "Prasidh",
      role: "bunny",
      bowl: bowler("fast", 0.72, { kmh: 141 }),
    },
    {
      name: "Anshul Kambojh",
      look: look(1.88, "tan", "black", "short", "stubble", 62),
      nick: "Anshul",
      role: "tail",
      bowl: bowler("swing", 0.7, { kmh: 132 }),
    },
  ]);
}
