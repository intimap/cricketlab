import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../src/sim/lessons.js";
import { CHASE, FED_BALL, lessonMatch, setLessonBall, stagePlay, SUITS } from "../src/sim/lesson-balls.js";
import { Rng } from "../src/sim/rng.js";
import { cardFor, CUE_WORDS, inputOf, PRAISE, whyNot } from "../src/scenes/lesson-words.js";
import { wrapText } from "../src/engine/text.js";

const STEPS = L.LESSONS.flatMap((lesson) => lesson.steps.map((step) => ({ lesson, step })));
const TRIES = 25;

/** The step's ball, hit for you, on dice of its own. */
function staged(lesson, step, seed) {
  const match = lessonMatch(lesson, { team: "AUS" }, new Rng(seed));
  setLessonBall(match, L.ballFor(step, 0), step.field);
  const intent = lesson.mode === "bat" ? match.aiPlan().intent : FED_BALL;
  return stagePlay(match, intent, match.deliver(intent, 0), step.stage);
}
/** Play it out, `act(live, since)` each hundredth. */
function playOut(play, act) {
  const { live } = play;
  for (let i = 0; i < 4000 && !live.dead; i++) {
    live.step(0.01);
    act(live, live.t - play.res.start.t);
  }
  return live.outcome();
}

for (const { lesson, step } of STEPS.filter((s) => s.step.stage)) {
  test(`${step.id}: the shot played for you always suits the step`, () => {
    for (let seed = 1; seed <= TRIES; seed++) assert.ok(SUITS[step.stage](staged(lesson, step, seed)), `seed ${seed}`);
  });
}

test("the run called when the lesson asks is there to be had", () => {
  const { lesson, step } = STEPS.find((s) => s.step.id === "run");
  let made = 0;
  for (let seed = 1; seed <= TRIES; seed++) {
    const out = playOut(staged(lesson, step, seed), (live, since) => since > 0.6 && !live.runsAttempted && live.requestRun());
    made += L.judge(step, { runs: out.runs, out: !!out.wicket }).ok;
  }
  assert.ok(made >= TRIES * 0.9, `${made} of ${TRIES}`);
});

test("a batter sent back as soon as the lesson says is nearly always safe", () => {
  const { lesson, step } = STEPS.find((s) => s.step.id === "sendBack");
  let safe = 0;
  for (let seed = 1; seed <= TRIES; seed++) {
    let back = false;
    const out = playOut(staged(lesson, step, seed), (live, since) => {
      if (since > 0.6 && !live.runsAttempted && !back) live.requestRun();
      if (!back && live.runners[0].progress > 0.2) {
        live.recall();
        back = true;
      }
    });
    safe += !out.wicket;
  }
  assert.ok(safe >= TRIES * 0.85, `${safe} of ${TRIES}`);
});

test("the last lesson is a real over to win, from the match's own rules", () => {
  const match = lessonMatch(L.lessonOf("chase"), { team: "AUS" }, new Rng(1));
  assert.equal(match.inn.runsNeeded, CHASE.target);
  assert.equal(match.inn.ballsLeft, CHASE.overs * 6);
});

test("a step's done after enough good balls, and help fades with them and comes back with misses", () => {
  const steps = [{ need: 3 }, { need: 1 }];
  let p = L.newProgress();
  assert.equal(L.helpLevel(p), 0);
  p = L.advance(p, steps, true);
  assert.equal(L.helpLevel(p), 1);
  p = L.advance(p, steps, true);
  assert.equal(L.helpLevel(p), 2);
  p = L.advance(p, steps, false);
  assert.deepEqual([p.step, p.hits, L.helpLevel(p)], [0, 2, 1]);
  p = L.advance(p, steps, true);
  assert.deepEqual([p.step, p.hits], [1, 0]);
});

test("a ball is judged on what the step asked for, and says why not", () => {
  const judge = (wants, ball) => L.judge({ wants }, ball);
  assert.ok(judge("hit", { shot: "drive", touched: true, timing: 0.05 }).ok);
  assert.equal(judge("hit", { shot: "drive", touched: false, timing: -0.1 }).why, "early");
  assert.equal(judge("hit", { shot: "defend", touched: true }).why, "blocked");
  assert.equal(judge("block", { shot: "drive", touched: true }).why, "swung");
  assert.ok(judge("leave", { shot: "leave" }).ok);
  assert.equal(judge("two", { runs: 1 }).why, "onlyOne");
  assert.equal(judge("catch", { press: null }).why, "noPress");
  assert.ok(judge("release", { error: 0.03, gold: 0.03 }).ok);
});

test("every step has its words and controls on every device", () => {
  for (const { lesson, step } of STEPS)
    for (const device of ["keys", "pad", "touch"]) {
      if (device === "touch" && step.notOn === "touch") continue;
      const bowling = lesson.mode === "bowl";
      const { title, words, caps } = cardFor(step, { device, bowling });
      assert.ok(title && words, `${step.id} on ${device}`);
      assert.doesNotMatch(words, /undefined|[{}]/, `${step.id} on ${device}`);
      assert.ok(wrapText(words, 30).length <= 7, `${step.id} on ${device} is too long for the card`);
      for (const cap of caps) assert.ok(inputOf(cap, device, bowling).cap, `${step.id}'s ${cap} on ${device}`);
      if (step.wants && step.wants !== "win") assert.ok(PRAISE[step.id], step.id);
    }
  assert.match(whyNot("late", { wants: "release" }), /HOLD ON LESS/);
  assert.ok(CUE_WORDS.catch);
});

test("a touch screen is never told to press a key", () => {
  for (const { lesson, step } of STEPS.filter((s) => s.step.notOn !== "touch")) {
    const { words } = cardFor(step, { device: "touch", bowling: lesson.mode === "bowl" });
    assert.doesNotMatch(words, /SPACE|ARROW KEYS|THE (UP|DOWN) ARROW|PRESS/, step.id);
  }
});
