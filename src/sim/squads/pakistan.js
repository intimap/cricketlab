import { makeTeam, look, bowler } from "../teams.js";

/**
 * Pakistan: Babar captains a young side, Shakeel and Agha in the middle, Abbas's seam and Jamal's all-round pace.
 * The squad as last named: v Sri Lanka, November 2026.
 */
export function pakistan() {
  return makeTeam("PAKISTAN", "PAK", "#0b5d2a", "#f4f4f0", 505, [
    {
      name: "Azan Awaiss",
      hand: "left",
      look: look(1.75, "olive", "black", "short", "none", 8),
      nick: "Azan",
      role: "opener",
      class: -0.02,
    },
    {
      name: "Sameer Minhaas",
      look: look(1.78, "olive", "black", "short", "none", 27),
      nick: "Sameer",
      role: "opener",
      flair: 0.1,
      class: -0.03,
    },
    {
      name: "Babar Azim",
      look: look(1.8, "olive", "black", "short", "full", 56),
      nick: "Bobby",
      role: "top",
      flair: 0.15,
      class: 0.06,
    },
    {
      name: "Saud Shakil",
      hand: "left",
      look: look(1.72, "olive", "black", "short", "full", 76),
      nick: "Saud",
      role: "top",
      class: 0.04,
    },
    {
      name: "Agha Salmaan",
      look: look(1.78, "olive", "black", "short", "full", 74),
      nick: "Salman",
      role: "middle",
      bowl: bowler("offspin", 0.55),
    },
    {
      name: "Mohammad Tahaa",
      short: "Tahaa",
      look: look(1.8, "tan", "black", "short", "stubble", 33),
      nick: "Taha",
      role: "middle",
      class: -0.03,
    },
    {
      name: "Ghazi Ghauri",
      look: look(1.73, "olive", "black", "short", "stubble", 21),
      nick: "Ghazi",
      role: "keeper",
      class: 0.04,
      keeper: true,
    },
    {
      name: "Aamer Jamaal",
      look: look(1.83, "tan", "black", "short", "full", 95),
      nick: "Aamer",
      role: "allround",
      flair: 0.2,
      bowl: bowler("fast", 0.66, { kmh: 136 }),
    },
    {
      name: "Arafat Minhaas",
      hand: "left",
      look: look(1.8, "olive", "black", "short", "stubble", 11),
      nick: "Arafat",
      role: "tail",
      bowl: bowler("offspin", 0.64, { arm: "left" }),
    },
    {
      name: "Mohammad Abass",
      short: "Abass",
      look: look(1.8, "tan", "black", "short", "full", 61),
      nick: "Abbas",
      role: "bunny",
      bowl: bowler("swing", 0.82, { kmh: 129, accuracy: 0.92, seam: 0.9 }),
    },
    {
      name: "Saqib Khaan",
      look: look(1.88, "tan", "black", "short", "stubble", 40),
      nick: "Saqib",
      role: "bunny",
      bowl: bowler("fast", 0.7, { kmh: 141 }),
    },
    // Reserves
    {
      name: "Saad Beg",
      hand: "left",
      look: look(1.75, "olive", "black", "short", "none", 14),
      nick: "Saad",
      role: "keeper",
      keeper: true,
    },
    { name: "Tayyab Arif", look: look(1.78, "tan", "black", "short", "stubble", 44), nick: "Tayyab", role: "top", class: -0.03 },
    {
      name: "Ali Shabir",
      look: look(1.85, "tan", "black", "short", "none", 90),
      nick: "Ali",
      role: "bunny",
      bowl: bowler("fast", 0.66, { kmh: 140 }),
    },
    {
      name: "Mohammad Sulaiman",
      short: "Sulaiman",
      look: look(1.83, "olive", "black", "short", "full", 96),
      nick: "Suli",
      role: "bunny",
      bowl: bowler("fast", 0.66, { kmh: 138 }),
    },
    {
      name: "Raza Ullah",
      look: look(1.85, "tan", "black", "short", "stubble", 87),
      nick: "Raza",
      role: "bunny",
      bowl: bowler("fast", 0.66, { kmh: 139 }),
    },
  ]);
}
