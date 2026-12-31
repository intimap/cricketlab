import { dropCost, dropWords } from "./drops.js";

/** What the stats card beside a close-up says (render/y2k/y2k-stat-card.js): rows of [label, value], only what the match knows. */

/** His innings so far: for a fifty or a hundred. */
export function inningsCard(batter) {
  const { runs, balls, fours, sixes } = batter;
  const rows = [
    ["RUNS", String(runs)],
    ["BALLS", String(balls)],
    ["FOURS / SIXES", `${fours} / ${sixes}`],
    ["STRIKE RATE", balls ? ((100 * runs) / balls).toFixed(0) : "-"],
  ];
  if (!batter.drops?.length) return { rows, foot: "" };
  return { rows: [...rows, ["RUNS SINCE THE DROP", String(dropCost(batter))]], foot: dropWords(batter) };
}
