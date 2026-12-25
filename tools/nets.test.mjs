import test from "node:test";
import assert from "node:assert/strict";
import { LANE, bulge, meetsNet, offNet, runsOn } from "../src/sim/net-lane.js";
import { createMatch } from "../src/sim/formats.js";
import { Rng } from "../src/sim/rng.js";
import { GROUND_CHOICES, GROUNDS, NETS_GROUND, groundFor } from "../src/render/grounds.js";
import { canBuild, buildScenery } from "../src/render/poster/poster-ground.js";
import { battingFeedback } from "../src/sim/coach.js";
import { endInNets, inLane, netsPlayTime, nextInNets, quickNets, shortRunup, startsItself } from "../src/scenes/nets-flow.js";

const bat = { x: -0.3, y: 0.6, z: 1.4 };

test("nets: a ball is stopped by whichever net it meets first, or gets away up the open end", () => {
  assert.equal(meetsNet(bat, { x: 1, y: 1, z: 4 }), null, "still inside");
  const cases = [
    [{ x: -6, y: 0.6, z: 5 }, "x", -LANE.half, -1],
    [{ x: 8, y: 2, z: 6 }, "x", LANE.half, 1],
    [{ x: 0, y: 1, z: -9 }, "z", LANE.back, -1],
    [{ x: 0, y: 9, z: 5 }, "y", LANE.height, 1],
  ];
  for (const [to, key, where, way] of cases) {
    const { at, out } = meetsNet(bat, to);
    assert.ok(Math.abs(at[key] - where) < 1e-9, `${key}: ${at[key]}`);
    assert.equal(out[key], way);
  }
  assert.ok(meetsNet(bat, { x: 0.2, y: 1, z: 40 }).open, "straight back past the bowler");
});

test("nets: the netting takes the ball out with it, then it drops at its foot and stays in the lane", () => {
  const hit = { at: { x: LANE.half, y: 1.6, z: 5 }, out: { x: 1, y: 0, z: 0 }, velocity: { x: 28, y: 3, z: 12 } };
  let last = offNet(hit, 0);
  let deepest = 0;
  for (let t = 1 / 60; t < 3; t += 1 / 60) {
    const now = offNet(hit, t);
    assert.ok(Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z) < 0.25, `it jumped at ${t.toFixed(2)} s`);
    assert.ok(now.y > 0);
    deepest = Math.max(deepest, now.x - LANE.half);
    last = now;
  }
  assert.ok(deepest > 0.3 && deepest < 0.7, `${deepest} m out`);
  assert.ok(last.y < 0.05 && last.x < LANE.half && last.x > 0, "on the ground, inside");
  assert.ok(Math.abs(bulge(30, 2)) < 0.001, "and the net's still again");
  assert.ok(runsOn({ at: bat, velocity: { x: 0, y: 0, z: 5 } }, 9).z < 6, "a push rolls to a stop");
});

test("nets: practice is on its own ground, which nobody can pick for a match", () => {
  assert.ok(!Object.values(GROUNDS).includes(NETS_GROUND) && !GROUND_CHOICES.includes("nets"));
  assert.equal(groundFor({ format: "nets", ground: "bayside" }), NETS_GROUND);
  assert.equal(groundFor({ format: "match", ground: "bayside" }), GROUNDS.bayside);
  assert.equal(groundFor({ format: "lesson", inNets: true, ground: "bayside" }), NETS_GROUND);
  assert.ok(canBuild(NETS_GROUND.venue));
  assert.equal(buildScenery(NETS_GROUND.venue).seats.length, 0, "nobody's watching");
});

/** As much of the match scene as the nets' flow needs, with `play` as its ball. */
function sceneWith(match, play, delivery) {
  const scene = { match, nets: true, cfg: { format: "nets" }, ground: NETS_GROUND, phaseT: 0, bigs: [], balls: 0 };
  Object.assign(scene, { cur: { play }, netsTally: { balls: 0, good: 0, streak: 0, best: 0 }, human: "bat" });
  scene.big = (text) => scene.bigs.push(text);
  scene.setPhase = (phase) => Object.assign(scene, { phase, phaseT: 0 });
  scene.nextBall = () => scene.balls++;
  scene.completeBall = () => {
    scene.cur.done = match.finish(play);
    scene.feedback = battingFeedback({ delivery, shot: play.shot, rec: scene.cur.done.rec, spinner: false, res: play.res });
  };
  return scene;
}

/** Bowl at the computer till `wanted(play)`. */
function ballWhere(wanted) {
  const practice = { batter: 2, bowler: 9, side: "random", delivery: "random", length: "random", line: "stumps" };
  const match = createMatch({ format: "nets", mode: "bat", team: "WI", pitch: "green", practice }, new Rng(11));
  for (let i = 0; i < 4000; i++) {
    const { intent, releaseError } = match.aiPlan();
    const delivery = match.deliver(intent, releaseError);
    const play = match.resolve(intent, delivery, match.aiShot(delivery));
    if (wanted(play, delivery)) return sceneWith(match, play, delivery);
    while (!play.live.dead) play.live.step(1 / 60);
    match.finish(play);
  }
  throw new Error("never happened");
}

test("nets: an LBW is just given, and the next ball comes by itself", () => {
  const scene = ballWhere((play, d) => play.res.lbw && !d.noBall && !play.live.wicket);
  assert.ok(inLane(scene) && quickNets(scene));
  assert.ok(netsPlayTime(scene) < 0.5, "called at once");
  endInNets(scene);
  assert.deepEqual(scene.bigs, ["LBW"]);
  assert.equal(scene.phase, "after", "no appeal, decision or review");
  assert.equal(scene.cur.done.rec.wicket.how, "lbw");
  assert.equal(scene.match.inn.wkts, 0, "and he bats on");
  assert.equal(scene.netsTally.streak, 0);
  nextInNets(scene);
  assert.equal(scene.balls, 0);
  scene.phaseT = 1.2;
  nextInNets(scene);
  assert.equal(scene.balls, 1);
  assert.equal(startsItself(scene), false, "but the first of a session waits for him");
  scene.netsGoing = true;
  assert.equal(startsItself(scene), true);
});

test("nets: good balls one after another are counted, and the best run of them kept", () => {
  const scene = ballWhere((play) => !play.res.lbw && !play.res.bowled);
  const grades = ["good", "good", "good", "ok", "good"];
  const { completeBall } = scene;
  while (!scene.cur.play.live.dead) scene.cur.play.live.step(1 / 60);
  let first = true;
  scene.completeBall = () => {
    if (first) completeBall();
    first = false;
    scene.feedback = { ...scene.feedback, grade: grades.shift() };
  };
  for (let i = 0; i < 5; i++) endInNets(scene);
  assert.deepEqual(scene.netsTally, { balls: 5, good: 4, streak: 1, best: 3 });
});

test("nets: the run-up's shorter in practice only", () => {
  const nets = { nets: true, cfg: {} };
  assert.equal(shortRunup(nets, 2.5), 1.5);
  assert.ok(shortRunup(nets, 1.5) >= 1.2);
  assert.equal(shortRunup({ nets: false, cfg: {} }, 2.5), 2.5);
  assert.equal(shortRunup({ nets: true, cfg: { lesson: "batting" } }, 2.5), 2.5);
});

test("coach: the verdict in a line says how it was hit, how late, and what to change", () => {
  const delivery = {
    speed: 36,
    samples: [
      { t: 0, x: 0, y: 2, z: 18 },
      { t: 0.5, x: 0, y: 1, z: 0 },
    ],
    pitchedAt: { x: 0, y: 0, z: 9.5 },
    intent: { type: "seam", line: 0, length: 9 },
    atCrease: { x: 0, y: 1 },
    arm: 1,
  };
  const shot = { type: "drive", timingError: 0.02, feet: { stride: "forward", across: 0 } };
  const rec = { shot: "drive", contact: "middle", quality: 0.9, wicket: null, boundary: null, extra: {}, runsBat: 0 };
  const res = { feet: { stride: "forward", made: 1, across: 0, line: null } };
  const { brief } = battingFeedback({ delivery, shot, rec, spinner: false, res });
  assert.equal(brief.title, "MIDDLED IT");
  assert.equal(brief.detail, "20 MS LATE  -  WRONG FOOT: GO BACK");
});
