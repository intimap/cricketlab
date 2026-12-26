import test from "node:test";
import assert from "node:assert/strict";

const shelf = new Map();
let full = false;
globalThis.localStorage = {
  getItem: (k) => shelf.get(k) ?? null,
  setItem: (k, v) => {
    if (full) throw new Error("full");
    shelf.set(k, v);
  },
  removeItem: (k) => shelf.delete(k),
};
const { createMatch } = await import("../src/sim/formats.js");
const { Rng } = await import("../src/sim/rng.js");
const { createSeason, playerFixture, simOut } = await import("../src/sim/season.js");
const { saveSeason } = await import("../src/scenes/season-store.js");
const { dropMatch, keepMatch, keptFixture, keptMatch, restoreScene, unpack, waitingMatch } = await import(
  "../src/scenes/match-store.js"
);
const { clearTaps, tapAt, tapRow, tapZone } = await import("../src/engine/taps.js");

const T20 = { format: "match", overs: 20, mode: "bat", team: "AUS", opponent: "ENG", pitch: "green", ground: "parklands" };
const sceneOf = (cfg, balls = 30) => {
  const match = createMatch(cfg, new Rng(2));
  for (let i = 0; i < balls; i++) match.simBall();
  const target = { line: 0.1, length: 6 };
  return {
    cfg,
    match,
    nets: match.nets,
    walkStats: new Set(["a"]),
    target,
    bowlingSides: new Map([[3, "around"]]),
    teamWalked: true,
  };
};

test("saved matches: kept with its score, and put back on a new scene", () => {
  const scene = sceneOf(T20);
  keepMatch(scene);
  const kept = keptMatch("match");
  assert.match(kept.about.score, /^AUS \d+\/\d+ V ENG$/);
  assert.equal(unpack(kept).inn.runs, scene.match.inn.runs);
  const fresh = {};
  restoreScene(fresh, JSON.parse(shelf.get("cricketlab:matchSaved")).scene);
  assert.equal(fresh.bowlingSides.get(3), "around");
  assert.ok(fresh.walkStats.has("a") && fresh.teamWalked);
  dropMatch("match");
  assert.equal(keptMatch("match"), null);
});

test("saved matches: practice and lessons aren't kept, and a full browser holds no stale one", () => {
  keepMatch({ ...sceneOf(T20), nets: true });
  keepMatch(sceneOf({ ...T20, lesson: "chase" }));
  assert.equal(keptMatch("match"), null);
  keepMatch(sceneOf(T20, 10));
  full = true;
  keepMatch(sceneOf(T20, 40));
  full = false;
  assert.ok(!shelf.has("cricketlab:matchSaved"));
  assert.equal(unpack(keptMatch("match")).inn.balls, sceneOf(T20, 40).match.inn.balls, "still there for this visit");
  dropMatch("match");
});

test("saved matches: a season's waits only for its own fixture, and can be played out from where it is", () => {
  const season = createSeason(null, 7);
  season.club = season.rounds[0][0].home;
  saveSeason(season);
  const fixture = playerFixture(season);
  const cfg = { ...T20, format: "season", team: fixture.home, opponent: fixture.away, home: fixture.home };
  const scene = sceneOf({ ...cfg, fixture: fixture.id, seasonSeed: season.seed });
  keepMatch(scene);
  assert.ok(keptFixture(season, fixture) && waitingMatch("season"));
  assert.equal(keptFixture({ ...season, seed: 8 }, fixture), null);
  const sofar = scene.match.inn.runs;
  const result = simOut(unpack(keptMatch("season")), fixture);
  assert.ok(result.totals[0].runs >= sofar && result.text);
  dropMatch("season");
});

test("taps: what's drawn last is on top, and the left half of a value goes back", () => {
  clearTaps();
  tapZone(0, 0, 100, 100, { key: "Enter" });
  tapRow(2, 10, 10, 80, 10, 50, 80);
  assert.deepEqual(tapAt(5, 50), { key: "Enter" });
  assert.deepEqual(tapAt(15, 15), { row: 2, dir: 1 });
  assert.deepEqual(tapAt(55, 15), { row: 2, dir: -1 });
  assert.deepEqual(tapAt(75, 15), { row: 2, dir: 1 });
  clearTaps();
  assert.equal(tapAt(5, 50), null);
});
