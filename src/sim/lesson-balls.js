import { Match } from "./match.js";
import { NORMAL_CHARGE } from "./batting.js";
import { setPractice } from "./practice.js";
import { TEAMS } from "./team-list.js";

/**
 * The tutorial's matches and its staged balls: a shot played for the player that's sure to give them something to
 * run, catch or throw. It's a real shot through the match's own rules and dice; a few are tried, and the first
 * that suits is the one that happened.
 */

/** Who bats and bowls in a lesson (indexes into the squad): a right-hander against a medium-pacer. */
const PAIR = { batter: 2, bowler: 4, side: "over", delivery: "seam" };
/** The last lesson: this many to win off one over. */
export const CHASE = { target: 8, overs: 1 };
const NETS_OVERS = 9999;

/** The match a lesson is played in: the nets, or for the last one a real over. */
export function lessonMatch(lesson, cfg, rng) {
  const squad = TEAMS[cfg.team] ?? TEAMS.AUS;
  if (lesson.id === "chase") {
    const other = cfg.team === "ENG" ? TEAMS.AUS : TEAMS.ENG;
    return new Match(squad(), other(), "green", CHASE.overs, rng, "bat", { target: CHASE.target });
  }
  const match = new Match(TEAMS.AUS(), TEAMS.AUS(), "green", NETS_OVERS, rng, lesson.mode, { nets: true });
  setPractice(match, PAIR);
  return match;
}

/** The next ball's practice settings and field. */
export function setLessonBall(match, ball, field) {
  setPractice(match, { ...PAIR, line: "stumps", length: "good", ...ball });
  if (field) match.inn.setPreset(field);
}

/** The ball bowled for you in the fielding lesson. */
export const FED_BALL = { type: "seam", line: 0.12, length: 4.2, effort: "low", wicketSide: "over" };

/** Seconds from the bat till a fielder has it. */
const reached = (play) => (play.live.plan ? play.live.plan.t - play.res.start.t : 0);
const inPlay = (play) =>
  play.res.touchedBat && play.live.plan && !play.live.predictedBoundary && !play.live.wicket && !play.live.safe;
const along = (play) => inPlay(play) && play.live.plan.kind !== "catch";
const outfield = (play) => play.live.fielders[play.live.plan.fielder].role === "field";

/** What each staged ball must be. */
export const SUITS = {
  /** An easy one, even called a moment late. */
  single: (play) => along(play) && outfield(play) && reached(play) > 2.3,
  /** Into a gap and slowing: two if you ask for them. */
  two: (play) => along(play) && outfield(play) && reached(play) > 4.3,
  /** Hit hard, straight at somebody. */
  toFielder: (play) => along(play) && outfield(play) && reached(play) > 1.5 && reached(play) < 2.6,
  /** Up in the air for long enough to see it coming, without a dive. */
  catch: (play) =>
    inPlay(play) && play.live.plan.kind === "catch" && outfield(play) && reached(play) > 1.7 && !play.live.plan.dive,
  /** Fielded in the outfield while they run. */
  ground: (play) => along(play) && outfield(play) && reached(play) > 1.8 && reached(play) < 5,
};

const TRIES = 90;
/** The widest a staged shot is mistimed (s). */
const MISTIMED = 0.07;

/** Play a shot of the `kind` wanted at this delivery: the play (as Match.resolve), the best try if none quite suits. */
export function stagePlay(match, intent, delivery, kind) {
  const { rng } = match;
  let kept = null;
  for (let i = 0; i < TRIES; i++) {
    const shot = {
      type: kind === "catch" ? "loft" : "drive",
      charge: NORMAL_CHARGE * (kind === "two" ? 1.15 : rng.range(0.7, 1.1)),
      timingError: rng.range(-MISTIMED, MISTIMED),
      windowMult: 1.3,
      footwork: 0,
      feet: { stride: "forward", across: 0, from: null },
      variant: null,
      aim: rng.range(-1, 1),
    };
    const play = match.resolve(intent, delivery, shot);
    if (SUITS[kind](play)) return play;
    if (!kept || (inPlay(play) && !inPlay(kept))) kept = play;
  }
  return kept;
}
