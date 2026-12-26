import test from "node:test";
import assert from "node:assert/strict";
import { createMatch } from "../src/sim/formats.js";
import { Rng } from "../src/sim/rng.js";
import { freeze, thaw, SAVE_VERSION } from "../src/sim/match-saving.js";

const cfg = (more) => ({ mode: "bat", team: "AUS", opponent: "ENG", pitch: "dust", ground: "parklands", ...more });
const T20 = cfg({ format: "match", overs: 20 });
const TEST = cfg({ format: "test" });
const CLUBS = cfg({ format: "season", team: "RIC", opponent: "CAR", overs: 20 });

/** Kept as the browser keeps it: through text. */
const kept = (match) => thaw(JSON.parse(JSON.stringify(freeze(match))));

/** Play `balls` more, over innings if need be, and say how every one of them went. */
function play(match, balls) {
  const log = [];
  for (let i = 0; i < balls; i++) {
    if (match.inn.isOver) {
      if (!match.hasNextInnings) break;
      match.nextInnings(true);
    }
    const { rec, applied } = match.simBall();
    log.push(`${rec.over}.${rec.ball} ${rec.shotName} ${rec.total} ${rec.wicket?.text ?? ""} ${rec.call} ${applied.milestones}`);
  }
  return log;
}

for (const [name, choice, stops] of [
  ["a T20", T20, [1, 40, 130, 200]],
  ["a Test", TEST, [70, 600, 900]],
])
  test(`saving: ${name} goes on ball for ball as it would have`, () => {
    const match = createMatch(choice, new Rng(8));
    let played = 0;
    for (const stop of stops) {
      play(match, stop - played);
      played = stop;
      const again = kept(match);
      const twin = kept(match);
      assert.equal(again.inn.runs, match.inn.runs);
      assert.deepEqual(play(again, 60), play(twin, 60), "two copies agree");
      const straight = kept(match);
      const onwards = play(match, 60);
      played += 60;
      assert.deepEqual(play(straight, 60), onwards, `after ${stop} balls`);
    }
  });

test("saving: what's shared stays shared, and the result still knows the player's side", () => {
  const match = createMatch(T20, new Rng(3));
  play(match, 50);
  const again = kept(match);
  assert.equal(again.inn, again.innings.at(-1));
  assert.equal(again.inn.rng, again.rng);
  assert.equal(again.humanTeam, again.inn.batTeam);
  assert.ok(again.inn.bat.every((b) => again.inn.batTeam.players.includes(b.p)));
  play(again, 400);
  assert.ok([again.innings[0].batTeam, again.innings[0].bowlTeam, null].includes(again.result.winner));
});

test("saving: Infinity, undefined and the like come back as they were", () => {
  const odd = { a: Infinity, b: -Infinity, c: undefined, d: NaN, e: null, f: [0, "x", true], g: new Map([["k", new Set([1])]]) };
  odd.self = odd;
  const back = thaw(JSON.parse(JSON.stringify(freeze(odd))));
  assert.deepEqual({ ...back, self: 0 }, { ...odd, self: 0 });
  assert.equal(back.self, back);
  assert.ok("c" in back);
});

test("saving: another version's match is left alone, and something new in a match is pointed out", () => {
  const saved = freeze({ a: 1 });
  assert.equal(thaw({ ...saved, version: SAVE_VERSION + 1 }), null);
  assert.equal(thaw(null), null);
  class Novelty {}
  assert.throws(() => freeze({ a: new Novelty() }), /Novelty/);
});

test("saving: a whole Test is small enough for a browser to keep, and quick to save", () => {
  const match = createMatch(TEST, new Rng(5));
  play(match, 3000);
  const t0 = performance.now();
  const text = JSON.stringify(freeze(match));
  const took = performance.now() - t0;
  assert.ok(text.length < 1.5e6, `${text.length} characters`);
  assert.ok(took < 120, `${took.toFixed(0)} ms`);
});
