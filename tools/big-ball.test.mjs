// The big ball (sim/big-ball.js): what counts as one, what's said of it, and that there aren't too many.
import test from "node:test";
import assert from "node:assert/strict";
import { bigBall, bigBallResult } from "../src/sim/big-ball.js";
import { createMatch } from "../src/sim/formats.js";
import { Rng } from "../src/sim/rng.js";
import { replayWorthy } from "../src/scenes/replay.js";

const cfg = { format: "match", overs: 20, mode: "bat", team: "AUS", opponent: "ENG", pitch: "dust", ground: "parklands" };
const quiet = { lastBalls: new Map() };
const chase = (runsNeeded, ballsLeft, more = {}) => ({ runsNeeded, ballsLeft, wkts: 4, currentBowler: 0, ...more });

test("the last ball: only while it can still be won or tied", () => {
  assert.equal(bigBall(chase(4, 1), quiet).line, "LAST BALL. 4 RUNS TO WIN, 3 TO TIE.");
  assert.equal(bigBall(chase(1, 1), quiet).line, "LAST BALL. 1 RUN TO WIN.");
  assert.match(bigBall(chase(7, 1), quiet).line, /SIX TO TIE/);
  assert.equal(bigBall(chase(8, 1), quiet), null);
  assert.equal(bigBall(chase(null, 1), quiet), null);
});

test("the winning hit: near the end, once", () => {
  assert.equal(bigBall(chase(5, 9), quiet).kind, "winningHit");
  assert.equal(bigBall(chase(5, 9), quiet, true), null);
  assert.equal(bigBall(chase(5, 40), quiet), null);
  assert.equal(bigBall(chase(5, 40, { wkts: 9 }), quiet).kind, "winningHit");
});

test("a hat-trick ball, and what's said of every result", () => {
  const on = { lastBalls: new Map([[0, [true, true]]]) };
  const big = bigBall(chase(null, 60), on);
  assert.equal(big.kind, "hatTrick");
  assert.match(bigBallResult(big, { legal: true, wicket: { how: "bowled" } }, {}), /^HAT-TRICK!/);
  assert.match(bigBallResult(big, { legal: true, wicket: null }, {}), /NO HAT-TRICK/);
  assert.match(bigBallResult(big, { legal: false, wicket: null }, {}), /STILL ON/);
  const last = { kind: "lastBall" };
  const team = { bowlTeam: { name: "England" } };
  assert.match(bigBallResult(last, {}, { ...team, chaseWon: true }), /^WON/);
  assert.match(bigBallResult(last, {}, { ...team, isOver: true, runsNeeded: 1 }), /^TIED/);
  assert.match(bigBallResult(last, {}, { ...team, isOver: true, runsNeeded: 3 }), /^ENGLAND HOLD ON/);
});

test("they stay rare, and the ball that wins a match is always seen again", () => {
  let seen = 0;
  let [offered, taken] = [0, 0];
  const games = 40;
  for (let seed = 1; seed <= games; seed++) {
    const match = createMatch(cfg, new Rng(seed));
    for (;;) {
      let hit = false;
      let rec;
      let target;
      while (!match.inn.isOver) {
        if (match.needOver) match.startOver();
        const big = bigBall(match.inn, match.moments, hit);
        if (big) seen++;
        hit ||= big?.kind === "winningHit";
        ({ target } = match.inn);
        ({ rec } = match.simBall());
        if (big?.kind === "hatTrick") offered++;
        // Nobody takes one unannounced.
        if (rec.moment?.kind === "hatTrick") {
          taken++;
          assert.equal(big?.kind, "hatTrick");
        }
      }
      // (Rain can win it by bringing the target down, with nothing off the bat to show.)
      if (match.inn.chaseWon && match.inn.target === target) assert.ok(replayWorthy(rec));
      if (!match.hasNextInnings) break;
      match.nextInnings();
    }
  }
  assert.ok(offered > taken && taken > 0, `${taken} hat-tricks from ${offered} chances`);
  assert.ok(seen > 0 && seen / games < 2.5, `${seen} in ${games} matches`);
});
