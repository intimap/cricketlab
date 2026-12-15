// The walk-out caption's stats (sim/walkout-stats.js): every entry gives a line the caption can show, the most
// interesting wins, and a stat already shown this match gives way to the next.
import test from "node:test";
import assert from "node:assert/strict";
import { WALKOUT_STATS, walkoutStat } from "../src/sim/walkout-stats.js";

const base = { slot: 4, rating: 72, t20: false, score: { runs: 120, wkts: 2 }, chase: null, first: null, season: null };
const SAMPLES = [
  base,
  { ...base, slot: 0, score: { runs: 0, wkts: 0 } },
  { ...base, score: { runs: 31, wkts: 4 } },
  { ...base, first: { runs: 0, balls: 3, out: true } },
  { ...base, first: { runs: 112, balls: 180, out: true } },
  { ...base, first: { runs: 23, balls: 40, out: false } },
  { ...base, t20: true, chase: { runs: 45, balls: 30 }, season: { runs: 288, balls: 190, inns: 9, outs: 8, best: 71 } },
  { ...base, season: { runs: 40, balls: 90, inns: 4, outs: 4, best: 22 } },
  { ...base, season: { runs: 0, balls: 0, inns: 0, outs: 0, best: 0 } },
];

test("every stat gives a short line of capitals, digits and the caption's punctuation", () => {
  for (const s of WALKOUT_STATS)
    for (const ctx of SAMPLES) {
      if (!s.when(ctx)) continue;
      const line = s.text(ctx);
      assert.match(line, /^[A-Z0-9 :,.'-]+$/, `${s.id}: ${line}`);
      assert.ok(line.length <= 44, `${s.id} is too long for the caption: ${line}`);
      assert.ok(!/NaN|undefined|Infinity/.test(line), `${s.id}: ${line}`);
    }
});

test("each stat applies to at least one sample, and ids are unique", () => {
  const ids = WALKOUT_STATS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of WALKOUT_STATS)
    assert.ok(
      SAMPLES.some((c) => s.when(c)),
      `${s.id} never applies to a sample`,
    );
});

test("the most interesting stat wins, a used one gives way, and there's always a line", () => {
  assert.equal(walkoutStat(SAMPLES[3]).text, "OUT FOR A DUCK IN THE FIRST INNINGS");
  assert.equal(walkoutStat(base).text, "RATING: 72, NO. 5");
  assert.equal(walkoutStat(SAMPLES[1]).text, "RATING: 72, OPENER");
  const busy = SAMPLES[6];
  const first = walkoutStat(busy);
  assert.equal(first.text, "NEEDS 12 FOR 300 RUNS THIS SEASON");
  assert.equal(walkoutStat(busy, new Set([first.id])).text, "BEST THIS SEASON: 71");
  const all = new Set(WALKOUT_STATS.map((s) => s.id));
  assert.ok(walkoutStat(base, all).text.startsWith("RATING"));
});
