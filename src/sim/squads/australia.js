import { makeTeam, look, bowler } from "../teams.js";

/**
 * Australia: two left-handers at the top, Smith at four, Green and a pace attack led by Cummins and Starc.
 * The squad as last named: v New Zealand, December 2026.
 */
export function australia() {
  return makeTeam("AUSTRALIA", "AUS", "#1f6b3a", "#f2c230", 101, [
    {
      name: "Travis Headley",
      hand: "left",
      look: look(1.79, "fair", "ginger", "short", "moustache", 62, ["sunglasses"]),
      nick: "Heady",
      role: "opener",
      flair: 0.15,
      class: 0.06,
      bowl: bowler("offspin", 0.1, { spin: 0.5, accuracy: 0.6 }),
    },
    {
      name: "Marty Renclaw",
      hand: "left",
      look: look(1.93, "fair", "lightBrown", "short", "none", 77, [], "slim"),
      nick: "Renny",
      role: "opener",
    },
    {
      name: "Jack Claytan",
      look: look(1.86, "fair", "brown", "short", "stubble", 15),
      nick: "Clayts",
      role: "top",
      class: -0.03,
    },
    {
      name: "Stan Smoth",
      look: look(1.74, "light", "darkBrown", "short", "none", 49, ["zinc", "sweatbands"], "stocky"),
      nick: "Smudge",
      role: "top",
      class: 0.1,
      bowl: bowler("legspin", 0.15, { spin: 0.55, accuracy: 0.55, stamina: 0.6 }),
    },
    {
      name: "Camden Greenwich",
      look: look(1.98, "fair", "lightBrown", "short", "none", 25),
      nick: "Greeny",
      role: "allround",
      flair: 0.1,
      class: 0.08,
      bowl: bowler("medium", 0.55, { kmh: 128 }),
    },
    { name: "Josh Ingleson", look: look(1.75, "light", "brown", "short", "full", 48), nick: "Ingo", role: "middle", flair: 0.1 },
    {
      name: "Allan Corey",
      hand: "left",
      look: look(1.78, "light", "brown", "short", "full", 4, ["sunglasses"]),
      nick: "Corey",
      role: "keeper",
      class: 0.1,
      keeper: true,
    },
    {
      name: "Pete Crimmins",
      look: look(1.92, "light", "darkBrown", "short", "stubble", 30, ["sweatbands"]),
      nick: "Crims",
      role: "tail",
      bowl: bowler("fast", 0.92, { kmh: 138 }),
    },
    {
      name: "Michael Stork",
      hand: "left",
      look: look(1.97, "fair", "sandy", "short", "none", 56, ["sunglasses"]),
      nick: "Storky",
      role: "tail",
      flair: 0.15,
      bowl: bowler("fast", 0.84, { kmh: 143, arm: "left" }),
    },
    {
      name: "Corey Rocchichoni",
      look: look(1.83, "light", "darkBrown", "short", "stubble", 88),
      nick: "Rocco",
      role: "tail",
      bowl: bowler("offspin", 0.66),
    },
    {
      name: "Scott Bowland",
      look: look(1.88, "brown", "black", "short", "stubble", 18),
      nick: "Bolly",
      role: "bunny",
      bowl: bowler("swing", 0.8, { kmh: 132 }),
    },
    // Reserves
    {
      name: "Jock Hazlenut",
      look: look(1.96, "fair", "brown", "buzz", "stubble", 38),
      nick: "Nutty",
      role: "bunny",
      bowl: bowler("swing", 0.85, { kmh: 137, accuracy: 0.9 }),
    },
    {
      name: "Mick Nesser",
      look: look(1.83, "fair", "brown", "short", "stubble", 31),
      nick: "Nes",
      role: "allround",
      bowl: bowler("swing", 0.72, { kmh: 130 }),
    },
    {
      name: "Jake Weatherall",
      hand: "left",
      look: look(1.85, "fair", "sandy", "short", "none", 29),
      nick: "Weathers",
      role: "opener",
      flair: 0.15,
      class: -0.04,
    },
  ]);
}
