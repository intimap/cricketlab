import test from "node:test";
import assert from "node:assert/strict";
import { BATTER_CLIPS, sampleBatterMotion } from "../src/render/batter/batter-motion-all.js";
import { solveBatterSkeleton } from "../src/render/batter/batter-skeleton.js";
import { bowlerAction, rhythmBeats } from "../src/render/bowler/bowler-action.js";
import { bowlerSkeleton } from "../src/render/bowler/bowler-skeleton.js";
import { actionOf } from "../src/render/bowler/bowler-styles.js";
import { dejected } from "../src/scenes/reactions.js";
import { strokeFrames, worstJolt } from "./batter-snaps.mjs";

/** The strokes and bowling actions rebuilt from footage: what each has to look like, and that none of them snaps. */
const at = (name, t) => solveBatterSkeleton(sampleBatterMotion(name, t));
const bowling = (id, t) => bowlerSkeleton(bowlerAction(id, t, 1.8));

test("none of them snaps", () => {
  for (const name of [
    ...["cut", "cutFull", "upperCut", "backFootDrive", "straightDrive", "straightDriveFull", "loftedStraightDrive"],
    ...["loftedCoverDrive", "slogMidwicket", "helicopter", "clipOffPadsFull", "scoopFineLeg"],
  ]) {
    const { jolt, t, joint } = worstJolt(strokeFrames(name));
    assert.ok(jolt < 25, `${name}: ${jolt.toFixed(1)} at ${t.toFixed(2)} s (${joint})`);
  }
});

test("a cut meets the ball square and carries on over his front shoulder", () => {
  for (const name of ["cut", "cutFull"]) {
    const hit = at(name, 0);
    assert.ok(hit.batDir.x > 0.9, `${name}: square`);
    const finish = at(name, 0.3);
    assert.ok(finish.batDir.y > 0.4 && finish.batDir.x < 0, `${name}: up and round`);
    assert.ok(finish.topHand.z > finish.chest.z, `${name}: hands at his front shoulder`);
  }
  assert.ok(at("cutFull", 0.2).head.y > at("cut", 0.2).head.y + 3, "hit hard, he's up on his toes");
});

test("an upper cut goes up, and a straight drive holds its full face up to the ball", () => {
  assert.ok(at("upperCut", 0.24).topHand.y > at("upperCut", 0.24).head.y);
  const drive = at("straightDrive", 0.3);
  assert.ok(drive.batToe.y < drive.topHand.y - 20 && Math.abs(drive.topHand.y - drive.head.y) < 16);
  assert.ok(Math.abs(drive.batDir.x) < 0.2, "straight");
});

test("the big hits go right round him", () => {
  const over = at("loftedStraightDrive", 0.4);
  assert.ok(over.topHand.y > over.head.y + 5 && over.batDir.z < -0.4, "flat behind hands over his head");
  const slog = at("slogMidwicket", 0.4);
  assert.ok(slog.batDir.z < -0.2 && slog.batDir.x > 0.2 && slog.topHand.y > slog.head.y - 2, "behind his head");
  // The helicopter goes one way round: down, to leg, up over his head, and on over the off side.
  const way = (t) => at("helicopter", t).batDir;
  assert.ok(way(0).y < -0.95 && way(0.08).x < -0.6 && way(0.17).y > 0.9 && way(0.3).x > 0.5);
  let last = Infinity;
  for (let t = 0; t <= BATTER_CLIPS.helicopter.end; t += 0.02) {
    const { angle } = sampleBatterMotion("helicopter", t);
    assert.ok(angle <= last + 1, `turns back at ${t.toFixed(2)}`);
    last = angle;
  }
});

test("he scoops it from his back knee with his head out of the way", () => {
  const hit = at("scoopFineLeg", 0);
  assert.ok(hit.backKnee.y < 11);
  const up = at("scoopFineLeg", 0.2);
  assert.ok(up.batDir.y > 0.9 && up.head.x > up.batToe.x + 8);
});

test("a seamer follows through bent right over, his front arm flung up behind him; a spinner doesn't", () => {
  const low = (id) => {
    const j = bowling(id, 0.3);
    return (j.neck.y - j.pelvis.y) / Math.hypot(j.neck.x - j.pelvis.x, j.neck.y - j.pelvis.y, j.neck.z - j.pelvis.z);
  };
  for (const id of ["fast", "express", "sling", "whip", "swing", "medium"]) {
    assert.ok(low(id) < 0.72, `${id}: bent over ${low(id).toFixed(2)}`);
    const j = bowling(id, 0.32);
    assert.ok(j.handL.y > j.shoulderL.y + 0.3, `${id}: arm up`);
  }
  assert.ok(low("offspin") > 0.8);
});

test("an express bowler leaps higher and further, a slinger leans back with his front leg kicked out", () => {
  assert.ok(bowling("express", -0.42).pelvis.y > bowling("fast", -0.42).pelvis.y + 0.1);
  assert.ok(bowling("sling", -0.27).ankleL.y > bowling("fast", -0.27).ankleL.y + 0.2);
  assert.ok(bowling("sling", -0.27).neck.z > bowling("fast", -0.27).neck.z + 0.03);
  assert.ok(bowling("sling", -0.13).handR.y < bowling("fast", -0.13).handR.y);
});

test("a left-arm quick tucks his front foot up, leans over his bowling arm, then whips it over past his head", () => {
  const landed = bowling("whip", -0.3);
  assert.ok(landed.ankleL.y > bowling("fast", -0.27).ankleL.y + 0.25, "foot up");
  assert.ok(landed.neck.x > landed.pelvis.x + 0.08, "leaning out over the bowling arm");
  assert.ok(bowling("whip", -0.12).handR.y < bowling("fast", -0.12).handR.y - 0.2, "the arm hangs back");
  const letGo = bowling("whip", 0);
  assert.ok(letGo.neck.x < letGo.pelvis.x - 0.08 && letGo.handR.y > letGo.neck.y + 0.4, "head away, arm high");
  // His hand still lets go where the ball starts.
  const gap = letGo.handR.x - bowling("fast", 0).handR.x;
  assert.ok(Math.abs(gap) < 0.08, `hand ${gap.toFixed(2)} m across`);
});

test("a bowler's action is his own for good, and never changes the beats the player taps", () => {
  const player = (name, pace, style = "fast") => ({ name, bowl: { style, pace } });
  assert.equal(actionOf(player("A Quick", 0.95)), "express");
  assert.equal(actionOf(player("A Quick", 0.95, "swing")), "swing");
  assert.equal(actionOf({ name: "A Quick", bowl: { style: "fast", pace: 0.95, arm: "left" } }), "whip");
  assert.equal(actionOf({ name: "A Spinner", bowl: { style: "offspin", arm: "left" } }), "offspin");
  assert.equal(actionOf(null), undefined);
  const names = [..."ABCDEFGHIJKLMNOPQRST"].map((c) => `${c} Bowler`);
  const all = names.map((n) => actionOf(player(n, 0.8)));
  assert.ok(["sling", "whip", "fast"].every((id) => all.includes(id)));
  assert.deepEqual(
    all,
    names.map((n) => actionOf(player(n, 0.8))),
  );
  for (const id of ["express", "sling", "whip"]) assert.deepEqual(rhythmBeats(id, 1.8), rhythmBeats("fast", 1.8));
});

test("bowled by a yorker, he's down in a heap; by anything else, his head goes down", () => {
  const out = (how, z) =>
    dejected({ phase: "after", phaseT: 0.4, cur: { delivery: { pitchedAt: { z } }, done: { rec: { wicket: { how } } } } });
  assert.equal(out("bowled", 1.5).pose, "crumpled");
  assert.equal(out("bowled", 5).pose, "dismissed");
  assert.equal(out("caught", 1.5).pose, "dismissed");
});
