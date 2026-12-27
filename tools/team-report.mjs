// How the teams compare: a round-robin of whole AI-vs-AI matches, each team with its side for the format.
//
//   node tools/team-report.mjs t20 6     six matches for each pair (about 90 s; odi 3 is much the same)
//   node tools/team-report.mjs test 1    one Test for each pair
//
// Same seeds every run, so differences are the change. A team should win somewhere from a quarter to three quarters.
import { createMatch, MATCH_TYPES } from "../src/sim/formats.js";
import { Rng } from "../src/sim/rng.js";
import { teamRatings } from "../src/sim/ratings.js";
import { TEAMS, TEAM_IDS } from "../src/sim/team-list.js";

const type = MATCH_TYPES.find((t) => t.side === (process.argv[2] ?? "t20"));
const rounds = Number(process.argv[3] ?? 2);
const PITCHES = ["green", "road", "dust", "cracked"];

const wins = Object.fromEntries(TEAM_IDS.map((id) => [id, 0]));
const played = { ...wins };
const firsts = [];
const t = { runs: 0, legal: 0, wkts: 0, chased: 0, matches: 0 };
for (let r = 0; r < rounds; r++)
  for (const a of TEAM_IDS)
    for (const b of TEAM_IDS.slice(TEAM_IDS.indexOf(a) + 1)) {
      const seed = ++t.matches;
      const [team, opponent] = r % 2 ? [a, b] : [b, a];
      const cfg = { format: type.format, overs: type.overs, mode: "bat", ground: "parklands", team, opponent };
      const m = createMatch({ ...cfg, pitch: PITCHES[seed % 3] }, new Rng(seed));
      for (;;) {
        while (!m.inn.isOver) m.simBall();
        if (!m.hasNextInnings) break;
        m.nextInnings();
      }
      for (const inn of m.innings) {
        t.runs += inn.runs;
        t.legal += inn.legal;
        t.wkts += inn.wkts;
      }
      firsts.push(m.innings[0].runs);
      played[a]++;
      played[b]++;
      const winner = m.result?.winner?.abbr;
      if (winner) wins[winner]++;
      // A draw or a tie is half a win each.
      else for (const id of [a, b]) wins[id] += 0.5;
      if (winner === opponent) t.chased++;
    }

firsts.sort((a, b) => a - b);
console.log(
  `${type.title}: ${t.matches} matches   runs/over ${((6 * t.runs) / t.legal).toFixed(2)}   ` +
    `balls/wicket ${(t.legal / t.wkts).toFixed(1)}   median first innings ${firsts[firsts.length >> 1]}   ` +
    `side batting second won ${Math.round((100 * t.chased) / t.matches)}%`,
);
for (const id of [...TEAM_IDS].sort((a, b) => wins[b] / played[b] - wins[a] / played[a])) {
  const { bat, bowl } = teamRatings(TEAMS[id](type.side));
  console.log(`${id.padEnd(4)} won ${String(Math.round((100 * wins[id]) / played[id])).padStart(3)}%   bat ${bat}  bowl ${bowl}`);
}
