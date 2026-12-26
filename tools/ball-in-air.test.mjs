// A ball counts from the run-up (scenes/ball-in-air.js): leaving the match can't take it back.
import test from "node:test";
import assert from "node:assert/strict";

const shelf = new Map();
globalThis.localStorage = {
  getItem: (k) => shelf.get(k) ?? null,
  setItem: (k, v) => shelf.set(k, v),
  removeItem: (k) => shelf.delete(k),
};
const { createMatch } = await import("../src/sim/formats.js");
const { Rng } = await import("../src/sim/rng.js");
const { entryTags, resultEntry, sortEntries, validEntry } = await import("../src/sim/leaderboard.js");
const { keptMatch, unpack } = await import("../src/scenes/match-store.js");
const { ballLeft, ballLetGo, ballUnderWay, playOutBall, shotPlayed } = await import("../src/scenes/ball-in-air.js");
const { whyOf } = await import("../src/scenes/new-player.js");

const cfg = { format: "match", overs: 20, mode: "bat", team: "AUS", opponent: "ENG", pitch: "green", ground: "parklands" };

/** A scene with a ball about to be bowled, after a few overs. */
function setUp(mode, seed) {
  const match = createMatch({ ...cfg, mode }, new Rng(seed));
  for (let i = 0; i < 20; i++) match.simBall();
  if (match.needOver) match.startOver();
  const { intent, releaseError } = match.aiPlan();
  const scene = { cfg: { ...cfg, mode }, match, human: mode, nets: false, walkStats: new Set(), said: [], inn: match.inn };
  scene.cur = { intent, aiReleaseError: releaseError };
  return scene;
}

/** Come back to it: a new scene from what's stored. */
function comeBack(mode) {
  const kept = keptMatch("match");
  const match = unpack(kept);
  const scene = { cfg: kept.cfg, match, inn: match.inn, human: mode, nets: false, walkStats: new Set(), said: [] };
  scene.banner = (text) => scene.said.push(text);
  playOutBall(scene, ballLeft(kept));
  return scene;
}
const played = (m) => {
  const { inn } = m;
  return [inn.runs, inn.wkts, inn.legal, inn.extras.w, inn.extras.nb, inn.bat.map((b) => b.how)];
};

test("batting: a shot that got you out still does, however often you leave and come back", () => {
  let outs = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const scene = setUp("bat", seed);
    ballUnderWay(scene);
    const { cur, match } = scene;
    cur.delivery = match.deliver(cur.intent, cur.aiReleaseError);
    // A wild swing, far too late.
    cur.shot = {
      type: "loft",
      charge: 1,
      timingError: 0.2,
      windowMult: 1,
      footwork: 0,
      feet: { stride: "forward", across: 0, from: 0 },
    };
    shotPlayed(scene);
    const live = match.resolve(cur.intent, cur.delivery, cur.shot, false);
    for (let i = 0; !live.live.dead && i < 2000; i++) live.live.step(0.02);
    match.finish(live);
    const back = comeBack("bat").match;
    outs += match.inn.bat.filter((b) => b.how.startsWith("b ")).length;
    if (live.live.wicket?.how === "bowled") assert.equal(back.inn.wkts, match.inn.wkts, `seed ${seed}`);
  }
  assert.ok(outs > 0);
});

test("left before a shot was played: the computer plays it, the same way every time, and it's said", () => {
  for (const mode of ["bat", "bowl"]) {
    const scene = setUp(mode, 7);
    ballUnderWay(scene);
    if (mode === "bowl") ballLetGo(scene, 0.02);
    const before = scene.match.inn.legal + scene.match.inn.extras.w + scene.match.inn.extras.nb;
    const kept = keptMatch("match");
    const ball = ballLeft(kept);
    const outcomes = [0, 1].map(() => {
      const match = unpack(kept);
      const again = { cfg: kept.cfg, match, inn: match.inn, human: mode, nets: true, walkStats: new Set(), banner: () => {} };
      playOutBall(again, ball);
      return played(again.match);
    });
    assert.deepEqual(outcomes[0], outcomes[1]);
    const back = comeBack(mode);
    assert.match(back.said[0], /^THE BALL YOU LEFT: /);
    const { inn } = back.match;
    assert.ok(inn.legal + inn.extras.w + inn.extras.nb > before);
    // And once it's been played, it's done with.
    assert.equal(ballLeft(keptMatch("match")), null);
  }
});

test("a match with overs simulated says so on the high scores, and ranks below every played one", () => {
  const finish = (seed, simulated) => {
    const match = createMatch(cfg, new Rng(seed));
    for (;;) {
      while (!match.inn.isOver) match.simBall();
      if (!match.hasNextInnings) break;
      match.nextInnings();
    }
    match.simulated = simulated;
    const e = resultEntry(match);
    return validEntry({ ...e, board: "match-20", name: "A", at: seed });
  };
  const rows = [1, 2, 3, 4, 5, 6].map((seed) => finish(seed, seed % 2 === 0));
  const sorted = sortEntries(rows);
  assert.deepEqual(
    sorted.map((e) => e.simulated),
    [false, false, false, true, true, true],
  );
  assert.ok(sorted.every((e) => e.rank >= 0 && e.rank <= 6_000_000));
  assert.equal(entryTags({ assist: "hard", simulated: true }), "HARD SIM");
  assert.equal(entryTags({ assist: "normal" }), "");
});

test("catches and run-outs are credited to people, not positions", () => {
  const match = createMatch(cfg, new Rng(4));
  while (!match.inn.isOver) match.simBall();
  const { inn } = match;
  const names = inn.bowlTeam.players.map((p) => p.short);
  const caught = inn.bat.map((b) => b.how).filter((h) => /^c [^&]/.test(h));
  assert.ok(caught.length);
  for (const how of caught) assert.ok(names.includes(how.slice(2, how.lastIndexOf(" b "))), how);
});

test("why he's out, in plain words: no shot, too late, and nothing said of a good leave", () => {
  const swing = { type: "drive" };
  assert.match(whyOf({ wicket: { how: "bowled" } }, null, false), /DIDN'T PLAY A SHOT/);
  assert.match(whyOf({ wicket: { how: "bowled" }, timing: 2 }, swing, true), /TOO LATE/);
  assert.match(whyOf({ wicket: null }, { type: "leave" }, false), /HAVE A GO/);
  assert.equal(whyOf({ wicket: null }, { type: "leave" }, true), null);
  assert.match(whyOf({ wicket: null, contact: "none", beatBat: true, timing: -2 }, swing, true), /TOO EARLY/);
  assert.equal(whyOf({ wicket: null, contact: "middle", timing: 0 }, swing, true), null);
});
