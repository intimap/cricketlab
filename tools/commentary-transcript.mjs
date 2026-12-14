// What the commentators say through a simulated match, and how often the box speaks.
//   node tools/commentary-transcript.mjs [t20|odi|test] [seed]     the transcript, then the counts
//   node tools/commentary-transcript.mjs t20 1 quiet                just the counts
// Each ball: the caller's call (on the HUD line in the game), then the box's remarks from the other two, with
// the run-up remark and the start-of-over remark where there is one. Presentation dice are seeded so a run
// can be repeated. A whole match is played (both innings; a Test to its end), as the computer against itself.
import { kindOf } from "../src/sim/lines.js";
import { COMMENTATORS } from "../src/sim/commentators.js";
import { playMatch } from "./commentary-play.mjs";
import { varietyTally, note, summary } from "./commentary-variety.mjs";

const [format = "t20", seedArg = "1", mode = ""] = process.argv.slice(2);
const seed = Number(seedArg);
const quiet = mode === "quiet";
const name = (who) => COMMENTATORS[who].name.split(" ").pop().padEnd(8);
const say = (line) => quiet || console.log(line);

const tally = { balls: 0, spoken: 0, runup: 0, overStart: 0, exchanges: 0, kinds: {}, topics: {} };
const count = (topic) => {
  tally.topics[topic] = (tally.topics[topic] ?? 0) + 1;
  const kind = topic === "overSummary" ? "recap" : kindOf(topic.replace(/\d+$/, ""));
  tally.kinds[kind] = (tally.kinds[kind] ?? 0) + 1;
};

const variety = varietyTally();
const m = playMatch(format, seed, {
  onInnings: (inn) => say(`\n=== ${inn.batTeam.name} BATTING (${format.toUpperCase()}) ===`),
  onBall: ({ rec, primary, box, runup, overStart }) => {
    note(variety, { primary, box });
    if (overStart) {
      tally.overStart++;
      count(overStart.topic);
      say(`        [over] ${name(overStart.who)} ${overStart.text}`);
    }
    if (runup) {
      tally.runup++;
      count(runup.topic);
      say(`        [run-up] ${name(runup.who)} ${runup.text}`);
    }
    tally.balls++;
    if (box.some((c) => c.topic !== "overSummary")) tally.spoken++;
    if (box.some((c, i) => i > 0 && c.topic === box[i - 1].topic && c.topic !== "overSummary")) tally.exchanges++;
    say(`${rec.over}.${rec.ball}  ${name(rec.over % 3)} ${primary?.text ?? "-"}`);
    for (const c of box) {
      count(c.topic);
      say(`        ${name(c.who)} ${c.text}`);
    }
  },
});

const pct = (n) => `${((100 * n) / tally.balls).toFixed(0)}%`;
console.log(`\n${format.toUpperCase()}, seed ${seed}: ${m.result?.text ?? ""}`);
console.log(`${tally.balls} balls; the box remarked on ${tally.spoken} (${pct(tally.spoken)}), not counting recaps.`);
console.log(`Run-up remarks ${tally.runup}, start-of-over remarks ${tally.overStart}, exchanges ${tally.exchanges}.`);
console.log(
  `By kind: ${Object.entries(tally.kinds)
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${k} ${n}`)
    .join(", ")}`,
);
console.log(
  `Most said: ${Object.entries(tally.topics)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([k, n]) => `${k} ${n}`)
    .join(", ")}`,
);
const v = summary(variety);
console.log(
  `Repeats: the box ${(100 * v.boxRepeat).toFixed(1)}% of its remarks, the caller ${(100 * v.callRepeat).toFixed(1)}% ` +
    `(${v.distinctCalls} different calls; ${v.nearCalls} repeated within 12 balls).` +
    (v.topBox ? ` Most said: "${v.topBox.text}" x${v.topBox.times}.` : ""),
);
