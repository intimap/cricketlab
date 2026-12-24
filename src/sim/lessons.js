/**
 * The tutorial's lessons, as data: what each step asks for, the ball it's asked of, and whether a ball did it.
 * The same lessons serve every device; only the words and the pictures of the controls differ
 * (scenes/lesson-words.js). No rules of the game change in a lesson.
 *
 * `about` is the list's line on it, `done` what's said at the end.
 * A step: { id, wants (what counts: JUDGES), need (how many times), ball or balls (what's bowled, as practice
 * settings: sim/practice.js; `balls` one after another), assist, stage (a ball hit for you: sim/lesson-balls.js),
 * field, notOn ("touch": the touch screen has no control for it), only ("step": for CONTROLS: STEP AND SWING) }.
 */

import { BIG, SMALL } from "./step-swing.js";

const FULL = { length: "full", line: "stumps" };
const GOOD = { length: "good", line: "stumps" };

export const LESSONS = [
  {
    id: "batting",
    name: "BATTING",
    mode: "bat",
    about: "FACE UP, TIME A SHOT, BLOCK, HIT OVER THE TOP, LEAVE ONE ALONE AND USE YOUR FEET.",
    done: "YOU CAN FACE UP, TIME A SHOT, KEEP ONE OUT AND LEAVE ONE ALONE. PLAY EARLY AND IT GOES SQUARER, LATE AND IT GOES FINER.",
    steps: [
      { id: "hands", ball: FULL },
      { id: "faceUp", ball: FULL },
      { id: "hit", wants: "hit", need: 3, ball: FULL },
      {
        id: "side",
        wants: "hit",
        need: 2,
        balls: [
          { length: "full", line: "off" },
          { length: "full", line: "leg" },
        ],
      },
      { id: "poke", wants: "poke", need: 1, ball: GOOD, only: "step" },
      { id: "big", wants: "big", need: 2, ball: FULL, only: "step" },
      { id: "block", wants: "block", need: 1, ball: GOOD },
      { id: "loft", wants: "air", need: 2, ball: FULL },
      { id: "leave", wants: "leave", need: 1, ball: { length: "good", line: "off" } },
      { id: "forward", wants: "forward", need: 1, ball: FULL, assist: "normal" },
      { id: "back", wants: "back", need: 1, ball: { length: "short", line: "stumps" }, assist: "normal" },
    ],
  },
  {
    id: "running",
    name: "RUNNING",
    mode: "bat",
    about: "CALL A RUN, COME BACK FOR TWO, SEND YOUR PARTNER BACK, AND DIVE. THE SHOTS ARE PLAYED FOR YOU.",
    done: "IF IT'S WIDE OF THE FIELDERS, GO. IF IT'S STRAIGHT AT ONE, STAY. IF YOU'RE NOT SURE, STAY.",
    steps: [
      { id: "run", wants: "run", need: 2, ball: FULL, stage: "single", field: "defensive" },
      { id: "two", wants: "two", need: 1, ball: FULL, stage: "two", field: "attacking" },
      { id: "sendBack", wants: "sendBack", need: 1, ball: FULL, stage: "toFielder", field: "balanced" },
      { id: "dive", wants: "dive", need: 1, ball: FULL, stage: "single", field: "defensive" },
    ],
  },
  {
    id: "bowling",
    name: "BOWLING",
    mode: "bowl",
    about: "AIM, CHOOSE A DELIVERY, LET GO AT THE RIGHT MOMENT, THEN FIND YOUR RUN-UP'S RHYTHM.",
    done: "HIT A GOOD LENGTH OFTEN AND WICKETS COME. MIX IN A DIFFERENT BALL WHEN THE BATTER SETTLES.",
    steps: [
      { id: "aim" },
      { id: "delivery" },
      { id: "release", wants: "release", need: 3 },
      { id: "rhythm", wants: "rhythm", need: 2 },
    ],
  },
  {
    id: "fielding",
    name: "FIELDING",
    mode: "bowl",
    about: "TIME A CATCH AND CALL A THROW. THE BALLS ARE BOWLED FOR YOU.",
    done: "THE FIELDERS TRY WITHOUT YOU, BUT A WELL-TIMED PRESS HOLDS MORE CATCHES.",
    steps: [
      { id: "catch", wants: "catch", need: 2, stage: "catch", field: "defensive" },
      { id: "throw", wants: "throw", need: 2, stage: "ground", field: "balanced", notOn: "touch" },
    ],
  },
  {
    id: "chase",
    name: "ONE OVER TO WIN",
    mode: "bat",
    about: "PUT IT TOGETHER: A REAL OVER, EIGHT RUNS TO WIN, TEN WICKETS IN HAND.",
    steps: [{ id: "chase", wants: "win", need: 1 }],
  },
];

export const lessonOf = (id) => LESSONS.find((l) => l.id === id) ?? LESSONS[0];
/** The lesson after this one, or null. */
export const lessonAfter = (id) => LESSONS[LESSONS.findIndex((l) => l.id === id) + 1] ?? null;
export const stepsFor = (lesson, touch, stepping = true) =>
  lesson.steps.filter((s) => !(touch && s.notOn === "touch") && (stepping || s.only !== "step"));
/** What's bowled for a step's next ball, `hits` of them done. */
export const ballFor = (step, hits) => (step.balls ? step.balls[hits % step.balls.length] : (step.ball ?? {}));

// --- Did that ball do what was asked? ---

/** A press for a catch, or a tap on a beat, this near (s) is on time; a release this far (s) past the gold still is. */
export const CATCH_ON_TIME = 0.1;
export const NEAR_GOLD = 0.02;
const GOOD_RHYTHM = 0.6;
/** Early and late by less than this (s) isn't why he missed it. */
const TELLING = 0.03;

const no = (why) => ({ ok: false, why });
const YES = { ok: true };
const swung = (b) => b.shot !== "leave" && b.shot !== "defend";
const timing = (b) => (b.timing < -TELLING ? "early" : b.timing > TELLING ? "late" : "missed");
/** Swung with a small enough (or big enough) gap, and hit. */
const sized = (b, ok, why) => (b.shot === "leave" || !swung(b) || ok ? JUDGES.hit(b) : no(why));
const footed = (b, stride) => (b.shot === "leave" ? no("noShot") : stride.includes(b.stride) ? YES : no("wrongFoot"));

/**
 * What each `wants` makes of a ball's facts: { shot (its type), gap (s from step to swing: sim/step-swing.js), aerial, touched, timing (s, - early), stride, runs, out,
 * recalled, dived, press (s off the catch, null none), called, error (s, the release), gold (its half-width),
 * rhythm, won }. Returns { ok, why }.
 */
const JUDGES = {
  hit: (b) => (b.shot === "leave" ? no("noShot") : !swung(b) ? no("blocked") : b.touched ? YES : no(timing(b))),
  poke: (b) => sized(b, b.gap < SMALL, "tooBig"),
  big: (b) => sized(b, b.gap > BIG, "tooSmall"),
  block: (b) => (b.shot === "leave" ? no("noShot") : swung(b) ? no("swung") : b.touched ? YES : no(timing(b))),
  air: (b) =>
    b.shot === "leave" ? no("noShot") : b.shot !== "loft" && !b.aerial ? no("notLofted") : b.touched ? YES : no(timing(b)),
  leave: (b) => (b.shot === "leave" ? YES : no("playedAt")),
  forward: (b) => footed(b, ["forward", "down"]),
  back: (b) => footed(b, ["back"]),
  run: (b) => (b.out ? no("runOut") : b.runs >= 1 ? YES : no("noRun")),
  two: (b) => (b.runs >= 2 ? YES : b.out ? no("runOut") : b.runs === 1 ? no("onlyOne") : no("noRun")),
  sendBack: (b) => (b.out ? no("runOut") : b.recalled ? YES : no(b.runs ? "ranIt" : "neverSet")),
  dive: (b) => (b.dived ? YES : no(b.runs || b.out ? "noDive" : "noRun")),
  release: (b) => (Math.abs(b.error) <= b.gold + NEAR_GOLD ? YES : no(b.error < 0 ? "early" : "late")),
  rhythm: (b) => (b.rhythm >= GOOD_RHYTHM ? YES : no("offBeat")),
  catch: (b) =>
    b.press === null ? no("noPress") : Math.abs(b.press) <= CATCH_ON_TIME ? YES : no(b.press < 0 ? "early" : "late"),
  throw: (b) => (b.called ? YES : no("noCall")),
  win: (b) => (b.won ? YES : no("lost")),
};

export const judge = (step, ball) => JUDGES[step.wants](ball);

// --- How far through, and how much help. ---

export const newProgress = () => ({ step: 0, hits: 0, misses: 0 });

/** After a ball: a step done moves on to the next, a miss counts towards more help. Pure. */
export function advance(progress, steps, ok) {
  if (!ok) return { ...progress, misses: progress.misses + 1 };
  const hits = progress.hits + 1;
  return hits >= (steps[progress.step]?.need ?? 1) ? nextStep(progress) : { ...progress, hits, misses: 0 };
}
export const nextStep = (progress) => ({ step: progress.step + 1, hits: 0, misses: 0 });

/**
 * How much help the next ball gets: 0 play stops till you press, 1 it slows and the moment's counted in, 2 you're on
 * your own. It fades as you get it right and comes back when you don't.
 */
export const helpLevel = ({ hits, misses }) => Math.max(0, Math.min(2, hits) - misses);
/** Missed this many running, you're offered the next step. */
export const OFFER_AFTER = 3;
