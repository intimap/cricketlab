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

/** Rows enough: the picture's of him, not of these. */
const MOST = 5;

/**
 * A batter coming in: `ctx` as sim/walkout-stats.js has it, with `partner` (his entry in the innings) and `bowled`
 * (his bowling figures in this match, or null). What's come of him before first, then what he's walking into.
 */
export function arrivalCard({ hand = "right", score, chase, first, season, partner, bowled }) {
  const rows = [];
  if (first) rows.push(["FIRST INNINGS", `${first.runs}${first.out ? "" : "*"} (${first.balls})`]);
  if (season?.inns) {
    rows.push(["SEASON RUNS", String(season.runs)]);
    if (season.outs) rows.push(["AVERAGE", (season.runs / season.outs).toFixed(1)]);
    if (season.balls) rows.push(["STRIKE RATE", ((100 * season.runs) / season.balls).toFixed(0)]);
    rows.push(["BEST", String(season.best)]);
  }
  if (bowled?.balls) rows.push(["WITH THE BALL", `${bowled.wkts}-${bowled.runs}`]);
  if (rows.length < 2) rows.unshift(["BATS", `${hand.toUpperCase()}-HANDED`]);
  const now = [["COMES IN AT", `${score.runs}/${score.wkts}`]];
  if (chase) now.push(["STILL NEEDED", `${chase.runs} OFF ${chase.balls}`]);
  if (partner) now.push(["JOINS", `${partner.p.short.toUpperCase()} ${partner.runs}*`]);
  return { rows: [...rows.slice(0, MOST - now.length), ...now], foot: "" };
}
