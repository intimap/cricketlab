import test from "node:test";
import assert from "node:assert/strict";
import { Ball, PITCH_TYPES, Pitch } from "../src/sim/conditions.js";
import { bowlDelivery, crossingAtZ, expectedTurnAtBat, simulateFlight } from "../src/sim/delivery.js";
import { resolveDelivery } from "../src/sim/batting.js";
import { caughtBetween, steppedWith } from "../src/sim/spin-read.js";
import { spinnerPace } from "../src/sim/spin.js";
import { swingFrom, GAP } from "../src/sim/step-swing.js";
import { Match } from "../src/sim/match.js";
import { TEAMS } from "../src/sim/team-list.js";
import { Rng } from "../src/sim/rng.js";

const players = Object.values(TEAMS).flatMap((t) => t("test").players);
const spinners = players.filter((p) => /spin/.test(p.bowl?.style ?? ""));
const off = spinners.find((p) => p.bowl.style === "offspin" && p.bowl.arm !== "left").bowl;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

function bowl(more, { pitch = "dust", n = 120, at, wear = 0.05 } = {}) {
  const rng = new Rng(3);
  return Array.from({ length: n }, () => {
    const strip = new Pitch(PITCH_TYPES[pitch]);
    strip.wear = wear;
    return bowlDelivery(
      { type: "offspin", length: 5, line: 0.2, effort: "med", ...more },
      off,
      1,
      new Ball(1),
      strip,
      0,
      rng,
      at,
    );
  });
}

test("spinners have paces of their own", () => {
  const paces = spinners.map((p) => spinnerPace(p.bowl) * 3.6);
  assert.ok(Math.max(...paces) - Math.min(...paces) > 7, `${Math.min(...paces)} to ${Math.max(...paces)} km/h`);
  assert.ok(Math.min(...paces) >= 75 && Math.max(...paces) <= 91);
});

test("a loop goes up over the eyes and takes its time; a dart hurries on and turns less", () => {
  const [loop, dart] = ["low", "high"].map((effort) => bowl({ effort }));
  const climb = (d) => Math.max(...d.samples.slice(0, d.bounceIndex).map((s) => s.y)) - d.release.y;
  assert.ok(mean(loop.map(climb)) > 0.08 && mean(dart.map(climb)) < 0.02);
  assert.ok(mean(dart.map((d) => d.speed)) / mean(loop.map((d) => d.speed)) > 1.3);
  assert.ok(mean(loop.map((d) => Math.abs(d.spinKick))) > 1.2 * mean(dart.map((d) => Math.abs(d.spinKick))));
});

test("the run-up trick is a share of the turn he'd get anyway: next to nothing on a green top", () => {
  const extra = (pitch) =>
    mean(bowl({ aftertouch: -1 }, { pitch }).map((d) => Math.abs(d.spinKick))) -
    mean(bowl({}, { pitch }).map((d) => Math.abs(d.spinKick)));
  assert.ok(extra("dust") > 1.5 * extra("green"));
  assert.ok(extra("dust") < 0.9, "and never the old 0.8 m/s on top of everything");
});

test("to the pitch of it, or right back: caught in between is where the turn beats him", () => {
  assert.equal(caughtBetween(0.03), 0);
  assert.equal(caughtBetween(0.17), 1);
  assert.equal(caughtBetween(0.4), 0);
  assert.ok(caughtBetween(0.4, true) > 0.5, "lunging forward at a short one is no answer");
  assert.equal(steppedWith(0.1, 1.5), 1);
  assert.equal(steppedWith(-0.1, 1.5), -1);
  assert.equal(steppedWith(0.1, 0), -1, "stepping across for turn that isn't there costs him");
});

/** Clean hits per 100 from a stride, off balls the same length. */
function clean(stride, across, length, lineUp = "own") {
  const { bat } = players.find((p) => p.bat.vsSpin > 0.6 && p.bat.vsSpin < 0.72);
  const rng = new Rng(8);
  // Pitched to finish on the stumps, so it's the turn that's tested and not his reach.
  const ball = { type: "offspin", length, effort: "med" };
  const line = 0.12 - expectedTurnAtBat(ball, off, new Ball(1), new Pitch(PITCH_TYPES.dust));
  const balls = bowl({ length, line }, { n: 300 });
  const hits = balls.filter((d) => {
    const feet = { stride, across, from: stride === "down" ? 0.1 : null };
    const shot = { type: "drive", charge: 0.25, timingError: rng.normal(0, 0.02), footwork: across, feet, windowMult: 1, lineUp };
    const state = { settled: 0.4, concentration: 0.9, fatigue: 0 };
    return resolveDelivery({ ...d, facing: 1, arm: 1 }, shot, bat, state, new Ball(1), true, rng).contact.kind === "middle";
  });
  return hits.length / 3;
}

test("no one stride works for every ball, and stepping the way it turns pays", () => {
  assert.ok(clean("down", 0, 3.5) > clean("back", 0, 3.5) + 8, "a full one: go and meet it");
  assert.ok(clean("back", 0, 6.2) > clean("down", 0, 6.2) + 10, "a shorter one: stay back and watch it");
  // The off-break turns towards leg (-).
  assert.ok(clean("forward", -0.1, 5.6) > clean("forward", 0.1, 5.6) + 8);
  assert.ok(clean("forward", 0, 5.6, "auto") > clean("forward", 0.1, 5.6), "EASY lines it up for you");
});

test("feet early and hands late isn't punished against spin", () => {
  const held = GAP.stale * 1.4;
  assert.equal(swingFrom(held, true).name, "FULL SWING");
  assert.equal(swingFrom(held).name, "HELD TOO LONG");
  assert.ok(swingFrom(held, true).window > swingFrom(held).window);
});

test("a ball that keeps low rolls on: it never stops dead on the pitch", () => {
  const start = { t: 0, x: 0, y: 1.95, z: 18.7, vx: 0, vy: 1, vz: -19 };
  const { samples } = simulateFlight(start, { bounce: 0.12, paceKept: 0.75 });
  assert.ok(crossingAtZ(samples, 0), "it reaches the stumps");
});

test("a left-armer's footmarks and cracks are where they're drawn", () => {
  const seen = { x: null };
  const strip = new Pitch(PITCH_TYPES.dust);
  strip.crackAt = (x) => ((seen.x = x), null);
  const d = bowlDelivery({ type: "offspin", length: 5, line: 0.4, effort: "med" }, off, 1, new Ball(1), strip, 0, new Rng(2), {
    mirror: -1,
  });
  assert.equal(seen.x, -d.pitchedAt.x);
});

test("the computer's spinner mixes his flight", () => {
  const m = new Match(TEAMS.AUS("odi"), TEAMS.IND("odi"), "dust", 50, new Rng(6), "bat");
  const spinner = m.inn.bowl.findIndex((b) => /spin/.test(b.p.bowl.style));
  m.startOver(spinner);
  const used = { low: 0, med: 0, high: 0 };
  for (let i = 0; i < 300; i++) used[m.aiPlan().intent.effort]++;
  assert.ok(used.low > 20 && used.med > 60 && used.high > 20, JSON.stringify(used));
});
