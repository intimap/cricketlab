import { makeTeam, look, bowler } from "../teams.js";

/**
 * Sri Lanka: Kusal Mendis captains and keeps, Kamindu and de Silva bat in the middle, and Jayasuriya's left-arm spin leads.
 * The squad as last named: in Pakistan, November 2026.
 */
export function sriLanka() {
  return makeTeam("SRI LANKA", "SL", "#1c2f7a", "#f4c430", 606, [
    {
      name: "Pathum Nisanka",
      look: look(1.78, "tan", "black", "short", "stubble", 8),
      nick: "Pathum",
      role: "opener",
      flair: 0.1,
      class: 0.04,
    },
    {
      name: "Pasindu Suriyabanda",
      look: look(1.75, "tan", "black", "short", "none", 3),
      nick: "Pasi",
      role: "opener",
      class: -0.04,
    },
    {
      name: "Kusal Mendiss",
      look: look(1.73, "brown", "black", "short", "full", 13),
      nick: "Kusal",
      role: "keeper",
      flair: 0.15,
      class: 0.12,
      keeper: true,
    },
    {
      name: "Dinesh Chandimel",
      look: look(1.7, "brown", "black", "short", "full", 55),
      nick: "Chandi",
      role: "middle",
      class: 0.03,
    },
    {
      name: "Kamindu Mendez",
      hand: "left",
      look: look(1.78, "olive", "black", "short", "none", 89),
      nick: "Kamindu",
      role: "middle",
      flair: 0.1,
      class: 0.06,
      bowl: bowler("offspin", 0.5),
    },
    {
      name: "Dhananjaya de Silver",
      short: "de Silver",
      look: look(1.8, "tan", "black", "short", "full", 22),
      nick: "DDS",
      role: "allround",
      class: 0.06,
      bowl: bowler("offspin", 0.58),
    },
    {
      name: "Sonal Dinushaa",
      short: "Dinushaa",
      hand: "left",
      look: look(1.75, "tan", "black", "short", "stubble", 66),
      nick: "Sonal",
      role: "allround",
      bowl: bowler("offspin", 0.5, { arm: "left" }),
    },
    {
      name: "Prabath Jayasuria",
      look: look(1.8, "brown", "black", "short", "stubble", 25),
      nick: "Prabath",
      role: "tail",
      bowl: bowler("offspin", 0.82, { accuracy: 0.86, arm: "left" }),
    },
    {
      name: "Milan Ratnayaka",
      look: look(1.85, "tan", "black", "short", "stubble", 47),
      nick: "Milan",
      role: "tail",
      bowl: bowler("swing", 0.66, { kmh: 132 }),
    },
    {
      name: "Asitha Fernanda",
      look: look(1.83, "brown", "black", "short", "full", 95),
      nick: "Asitha",
      role: "bunny",
      bowl: bowler("fast", 0.76, { kmh: 139 }),
    },
    {
      name: "Lahiru Kumaara",
      look: look(1.83, "brown", "black", "short", "full", 77),
      nick: "Lahiru",
      role: "bunny",
      bowl: bowler("fast", 0.7, { kmh: 143 }),
    },
    // Reserves
    {
      name: "Dilshan Madushanko",
      look: look(1.85, "tan", "black", "short", "stubble", 98),
      nick: "Madu",
      role: "bunny",
      bowl: bowler("fast", 0.76, { swing: 0.75, arm: "left", kmh: 139 }),
    },
    {
      name: "Eshan Malingha",
      look: look(1.83, "brown", "black", "short", "none", 99),
      nick: "Eshan",
      role: "bunny",
      bowl: bowler("fast", 0.62, { kmh: 141 }),
    },
    {
      name: "Anjala Bandaara",
      look: look(1.75, "tan", "black", "short", "stubble", 16),
      nick: "Anjala",
      role: "keeper",
      class: -0.03,
      keeper: true,
    },
    {
      name: "Keshara Nuwanta",
      look: look(1.83, "tan", "black", "short", "none", 53),
      nick: "Keshara",
      role: "bunny",
      bowl: bowler("fast", 0.62, { kmh: 137 }),
    },
  ]);
}
