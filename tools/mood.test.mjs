import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/sim/match.js";
import { Rng } from "../src/sim/rng.js";
import { TEAMS } from "../src/sim/team-list.js";
import { moodEffect, newMood, nextMood } from "../src/sim/mood.js";

const pair = (aggression, temperament) => ({ p: { bat: { aggression, temperament } } });
const innings = (o = {}) => ({
  test: true,
  tempo: 0,
  legal: 120,
  wkts: 4,
  striker: 0,
  nonStriker: 1,
  bat: [pair(0.5, 0.5), pair(0.5, 0.5)],
  partnership: { runs: 5, balls: 60 },
  mood: newMood(),
  ...o,
});

test("two quick wickets rattle them, and they calm down in time", () => {
  const inn = innings({ partnership: { runs: 0, balls: 0 } });
  inn.mood = nextMood(inn, true);
  assert.notEqual(inn.mood.name, "rattled");
  inn.legal += 10;
  inn.mood = nextMood(inn, true);
  assert.equal(inn.mood.name, "rattled");
  inn.legal += 30;
  inn.partnership = { runs: 8, balls: 60 };
  inn.mood = nextMood(inn, false);
  assert.equal(inn.mood.name, "steady");
});

test("in trouble, a cavalier pair hits back and a careful one digs in", () => {
  const of = (bat) => nextMood(innings({ bat, partnership: { runs: 4, balls: 12 } }), false).name;
  assert.equal(of([pair(0.8, 0.4), pair(0.7, 0.5)]), "counter");
  assert.equal(of([pair(0.3, 0.8), pair(0.4, 0.7)]), "digging");
});

test("a mood lasts a while, and shows most in a Test", () => {
  const inn = innings({ mood: { name: "digging", at: 115, wickets: [] } });
  assert.equal(nextMood(inn, false), inn.mood);
  const push = (o) => moodEffect(innings({ mood: { ...newMood(), name: "counter" }, ...o })).aggression;
  assert.ok(
    push({}) > push({ test: false, tempo: 0.2 }) && push({ test: false, tempo: 0.2 }) > push({ test: false, tempo: 0.73 }),
  );
  assert.ok(push({ test: false, tempo: 1 }) > 0);
});

test("an innings goes through more than one mood, the same each time it's played", () => {
  const play = () => {
    const m = new Match(TEAMS.AUS("test"), TEAMS.ENG("test"), "cracked", 0, new Rng(4), "bat", {
      test: true,
      ground: "abbeyfield",
    });
    const moods = [];
    while (!m.inn.isOver) {
      m.simBall();
      moods.push(m.inn.mood.name);
    }
    return moods;
  };
  const once = play();
  assert.ok(new Set(once).size > 1);
  assert.deepEqual(play(), once);
});
