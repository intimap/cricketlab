import test from "node:test";
import assert from "node:assert/strict";
import { PITCH_IDS, PITCH_TYPES, Pitch, layPitch } from "../src/sim/conditions.js";
import { TRAITS, crackHit, crackX, pitchCase, pitchLook, rollCracks, usualTraits } from "../src/sim/pitch-traits.js";
import { SITUATIONS } from "../src/sim/situations.js";
import { pitchPrint, usualPitchPrint } from "../src/render/poster/pitch-print.js";
import { y2kInksFor } from "../src/render/y2k/y2k-inks.js";
import { Match } from "../src/sim/match.js";
import { TEAMS } from "../src/sim/team-list.js";
import { Rng } from "../src/sim/rng.js";

const lay = (id, seed, where) => layPitch(id, new Rng(seed * 7919), where);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

test("each match's pitch is its own, inside what its kind allows, and the same seed lays the same one", () => {
  for (const id of PITCH_IDS) {
    const laid = Array.from({ length: 60 }, (_, i) => lay(id, i + 1, { ground: "gulmohar", weather: "hot" }));
    for (const { traits } of laid)
      for (const [name, [lo, hi]] of Object.entries(TRAITS[id]))
        assert.ok(traits[name] >= lo && traits[name] <= hi, `${id} ${name}`);
    assert.ok(new Set(laid.map((p) => p.turn.toFixed(3))).size > 30, `${id} varies`);
    assert.deepEqual(lay(id, 5).traits, lay(id, 5).traits);
  }
});

test("laying it takes nothing from the match's dice", () => {
  const rng = new Rng(9);
  const { state } = rng;
  layPitch("dust", rng);
  assert.equal(rng.state, state);
});

test("crumbling turns more and bounces less evenly; grass seams more and turns less", () => {
  const made = (id, more) => new Pitch(PITCH_TYPES[id], { ...usualTraits(id), ...more });
  const [baked, crumbling] = [made("dust", { crumble: 0.4 }), made("dust", { crumble: 0.95 })];
  assert.ok(crumbling.turn > baked.turn * 1.3 && crumbling.variability > baked.variability);
  assert.ok(crumbling.straightOn > baked.straightOn);
  const [thin, thick] = [made("green", { grass: 0.5 }), made("green", { grass: 0.95 })];
  assert.ok(thick.seam > thin.seam * 1.2 && thick.turn < thin.turn);
});

test("a ground and the weather lean the roll", () => {
  const average = (where, name, id) => mean(Array.from({ length: 200 }, (_, i) => lay(id, i + 1, where).traits[name]));
  assert.ok(average({ ground: "gulmohar", weather: "hot" }, "crumble", "dust") > average({}, "crumble", "dust") + 0.05);
  assert.ok(average({ weather: "rain" }, "damp", "green") > average({ weather: "hot" }, "damp", "green") + 0.2);
});

test("damp dries out in a dozen overs", () => {
  const pitch = new Pitch(PITCH_TYPES.green, { ...usualTraits("green"), damp: 0.8 });
  assert.equal(pitchCase(pitch), "greenDamp");
  pitch.addOvers(10);
  assert.equal(pitch.damp, 0);
  assert.equal(pitchCase(pitch), "green");
});

test("a crack only matters to a ball that lands on it, and what's drawn is where they are", () => {
  const pitch = lay("cracked", 3);
  assert.ok(pitch.cracks[0].length >= 3);
  const [crack] = pitch.cracks[0];
  const z = (crack.z0 + crack.z1) / 2;
  assert.equal(crackHit([crack], crackX(crack, z), z, 0), crack);
  assert.equal(crackHit([crack], crackX(crack, z) + 0.12, z, 1), null);
  const print = pitchPrint(pitch, 0);
  assert.equal(print.cracks[0], crack);
  assert.equal(print.cracks.length, pitch.cracks[0].length + pitch.cracks[1].length);
  assert.equal(rollCracks(0, new Rng(1)).length, 0);
});

test("the balls of a match leave their marks, and only so many are kept", () => {
  const m = new Match(TEAMS.AUS("t20"), TEAMS.ENG("t20"), "dust", 20, new Rng(2), "bat");
  for (let i = 0; i < 20 && !m.inn.isOver; i++) m.simBall();
  assert.ok(m.pitch.marks.length > 10 && m.pitch.marks.length <= 20);
  for (let i = 0; i < 100; i++) m.pitch.mark(0, 5, 0, true);
  assert.equal(m.pitch.marks.length, 48);
});

test("the four kinds are told apart by colour, and a crumbling dust bowl is redder than a baked one", () => {
  const ink = (print) => y2kInksFor("midday", "sunny", print).named.pitch;
  const all = PITCH_IDS.map((id) => ink(usualPitchPrint(id)));
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++)
      assert.ok(Math.hypot(...all[i].map((v, k) => v - all[j][k])) > 0.14, `${PITCH_IDS[i]} and ${PITCH_IDS[j]}`);
  const dust = (crumble) => {
    const [r, , b] = ink(pitchPrint(new Pitch(PITCH_TYPES.dust, { ...usualTraits("dust"), crumble }), 0));
    return r - b;
  };
  assert.ok(dust(0.95) > dust(0.4));
});

test("the booth and the card have words for every kind", () => {
  for (const id of PITCH_IDS)
    for (let seed = 1; seed < 30; seed++) {
      const pitch = lay(id, seed);
      assert.ok(SITUATIONS.pitch.cases.includes(pitchCase(pitch)));
      assert.ok(pitchLook(pitch).length > 3);
    }
});
