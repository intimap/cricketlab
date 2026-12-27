import { forget, load, save } from "../engine/storage.js";
import { COLORS } from "../engine/screen.js";
import { freeze, thaw } from "../sim/match-saving.js";
import { isKept, keepMatch, slotOf } from "./match-store.js";
import { rememberBall } from "./broadcast-commentary.js";
import { stopForRain } from "./match-rain.js";

/**
 * A ball counts from the moment the bowler runs in, so leaving the match can't take one back. The match is saved
 * then (scenes/match-store.js), and beside it a small note of the ball: what's being bowled and, once it's been
 * let go or played at, exactly how, with the dice as they stood. Come back and the computer plays that ball out,
 * the shot you'd played and all; then the match goes on from the next.
 */

const KEYS = { match: "ballSaved", season: "seasonBallSaved" };
/** This visit's notes, for a browser that won't store them. */
const here = {};

function note(scene, ball) {
  const slot = slotOf(scene.cfg);
  here[slot] = { at: scene.cur.keptAt, ball: freeze(ball) };
  if (!save(KEYS[slot], here[slot])) forget(KEYS[slot]);
}

/** The bowler's running in: save the match with this ball under way (once a ball: a pause comes back through here). */
export function ballUnderWay(scene) {
  const { cur } = scene;
  if (!cur || cur.keptAt || !isKept(scene)) return;
  cur.keptAt = keepMatch(scene);
  // His dice from here on (the ball he lets go, then what comes of it).
  cur.dice = scene.match.rng.state;
  note(scene, { intent: cur.intent, releaseError: scene.human === "bat" ? cur.aiReleaseError : null, dice: cur.dice });
}

/** Bowling, he's let it go: the ball is this one now, whatever comes of it. Call it before the ball's worked out. */
export function ballLetGo(scene, releaseError) {
  const { cur, match } = scene;
  if (!cur.keptAt || scene.human !== "bowl") return;
  note(scene, { intent: cur.intent, releaseError, dice: match.rng.state });
}

/** Batting, the shot's been played (or the ball left). */
export function shotPlayed(scene) {
  const { cur } = scene;
  if (!cur.keptAt || scene.human !== "bat") return;
  note(scene, { intent: cur.intent, releaseError: cur.aiReleaseError, dice: cur.dice, shot: cur.shot });
}

/** The ball that was under way when match `kept` was left, or null. */
export function ballLeft(kept) {
  const slot = slotOf(kept.cfg);
  const left = (here[slot] ??= load(KEYS[slot], null));
  return left && left.at === kept.at ? thaw(left.ball) : null;
}

/** Back in the match: play that ball out, and say what came of it. */
export function playOutBall(scene, ball) {
  if (!ball) return;
  const { match } = scene;
  match.rng.state = ball.dice;
  const { rec, applied } = match.playOut(ball.intent, ball.releaseError ?? match.aiPlan().releaseError, ball.shot);
  rememberBall(scene, { rec }, { quiet: true });
  if (applied.rain) stopForRain(scene, applied.rain);
  keepMatch(scene);
  const runs = rec.total === 0 ? "NO RUN" : `${rec.total} RUN${rec.total === 1 ? "" : "S"}`;
  const what = rec.wicket ? `OUT, ${rec.wicket.text.toUpperCase()}` : runs;
  scene.banner(`THE BALL YOU LEFT: ${what}`, rec.wicket ? COLORS.red : COLORS.gold, 3, 2, 62);
}
