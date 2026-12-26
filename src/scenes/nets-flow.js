import { COLORS } from "../engine/screen.js";
import { keys } from "../engine/input.js";
import { sfx } from "../engine/audio.js";
import { bulge, meetsNet, offNet, runsOn } from "../sim/net-lane.js";
import { hint } from "../render/text-styles.js";

/**
 * Practice in the nets: ball after ball. The camera stays behind the batter, nobody appeals or fields, a wicket is
 * called and forgotten, and the bowler's ready for the next ball in about a second: Space, as in a match, brings him in. The ball in the
 * netting is worked out here from sim/net-lane.js: only for show, as the match has its own ball in play.
 */

/** Is this ball played in a net (practice, and the lessons that have no running or fielding)? */
export const inLane = (scene) => !!scene.ground?.venue?.lanes;
/** Practice itself, which keeps moving; a lesson goes at its own pace (scenes/lesson-scene.js). */
export const quickNets = (scene) => scene.nets && !scene.cfg.lesson;

/** Seconds from bat or pad till the ball's done with: less when he's plainly out, so it's called at once. */
const PLAY = { quick: 0.85, out: 0.25, lesson: 1.6 };
/** Then this long till the next one. */
const PAUSE = { played: 0.7, out: 1.1 };
/** A press can't bring the next one till then: it was for the last. */
const SKIP_FROM = 0.2;
/** The computer's bowler comes in off this share of his run-up, and never less than so long (s). His action's the same. */
const RUN_UP = { share: 0.6, least: 1.2 };

export const shortRunup = (scene, dur) => (quickNets(scene) ? Math.max(RUN_UP.least, dur * RUN_UP.share) : dur);

export function netsPlayTime(scene) {
  if (!quickNets(scene)) return PLAY.lesson;
  const { res } = scene.cur.play;
  return res.lbw || res.bowled ? PLAY.out : PLAY.quick;
}

// --- The end of a ball. ---

const CALLS = { lbw: "LBW", bowled: "BOWLED", stumped: "STUMPED", runout: "RUN OUT" };
const callOf = ({ how, caughtBehind }) => CALLS[how] ?? (caughtBehind ? "CAUGHT BEHIND" : "CAUGHT");

/** The ball's done: an LBW is simply given, with no appeal or review, and a wicket flashed up. */
export function endInNets(scene) {
  const { play } = scene.cur;
  if (play.res.lbw && scene.match.lbwAppeal(play)) scene.match.giveLbw(play);
  const out = play.live.wicket;
  scene.completeBall();
  const tally = scene.netsTally;
  const good = scene.feedback.grade === "good";
  tally.balls++;
  if (good) tally.good++;
  tally.streak = good ? tally.streak + 1 : 0;
  tally.best = Math.max(tally.best, tally.streak);
  if (scene.cur.done.rec.wicket && out) scene.big(callOf(out), COLORS.red, null, 0.9, out.how === "lbw" ? "lbw" : "out");
  scene.setPhase("after");
}

/** After it: everyone's back for the next, which waits for you. Press before then and he comes straight in. */
export function nextInNets(scene) {
  const pause = scene.cur.done.rec.wicket ? PAUSE.out : PAUSE.played;
  const pressed = scene.phaseT > SKIP_FROM && keys.pressed("Space");
  if (scene.phaseT <= pause && !pressed) return;
  scene.nextBall();
  if (pressed && scene.phase === "ready") scene.setPhase("runup");
}

/** Under the batter till the next is bowled: the key for it, and the word on the last ({ title, detail, grade, prompt }), or null. */
export function netsLineOf(scene) {
  if (!quickNets(scene)) return null;
  const { phase, feedback, human } = scene;
  const prompt = phase === "ready" ? hint(["SPACE", "NEXT BALL"]) : "";
  if (!feedback) return prompt ? { title: "", detail: "", grade: "ok", prompt } : null;
  if (!["after", "ready", "runup", "setup"].includes(phase)) return null;
  // Bowling, the ball about to be let go matters more.
  if (human === "bowl" && phase === "runup") return null;
  // Off the middle but well early, say: the shot wasn't good, but "MIDDLED IT" isn't red.
  const hit = human === "bat" && ["MIDDLED IT", "DECENT CONTACT"].includes(feedback.brief.title);
  const grade = hit && feedback.grade === "poor" && !scene.cur.done?.rec.wicket ? "ok" : feedback.grade;
  return { ...feedback.brief, grade, prompt };
}

// --- The ball and the netting. ---

/** The live ball's sounds: only the ones there'd be in a net. */
export function netsEvents(scene, events) {
  const { cur } = scene;
  for (; cur.lastEv < events.length; cur.lastEv++) if (["bowled", "stumped"].includes(events[cur.lastEv].type)) sfx.stumps();
}

/**
 * Each frame once it's been played: follow the ball till it meets the netting. The match has fielders (they decide what
 * would have been caught) but they aren't there to see, so a ball one of them picks up runs on without him.
 */
export function watchNet(scene) {
  const { cur } = scene;
  const { live, res } = cur.play;
  if (quickNets(scene) && live.dead) live.deadAt = Math.min(live.deadAt, res.start.t + netsPlayTime(scene));
  const seen = (cur.inNet ??= { t: res.start.t, at: { ...res.start.pos }, velocity: { x: 0, y: 0, z: 0 } });
  const dt = cur.t - seen.t;
  if (seen.hit || dt <= 0) return;
  const fielded = live.ball.held >= 0 || live.ball.throwing || live.dead;
  if (fielded && !seen.loose) seen.loose = { t: seen.t, at: { ...seen.at }, velocity: { ...seen.velocity } };
  const now = seen.loose ? runsOn(seen.loose, cur.t - seen.loose.t) : live.ball.pos;
  const met = seen.open ? null : meetsNet(seen.at, now);
  const per = (k) => (now[k] - seen.at[k]) / dt;
  seen.velocity = { x: per("x"), y: per("y"), z: per("z") };
  if (met?.open) seen.open = true;
  else if (met) {
    seen.hit = { ...met, velocity: seen.velocity, t: cur.t };
    sfx.net(Math.hypot(seen.velocity.x, seen.velocity.y, seen.velocity.z));
  }
  Object.assign(seen, { t: cur.t, at: { x: now.x, y: now.y, z: now.z } });
}

/** Where the ball is once it's been played (striker's frame). */
export function netsBall(cur) {
  const seen = cur.inNet;
  if (!seen) return { ...cur.play.res.start.pos };
  return seen.hit ? offNet(seen.hit, cur.t - seen.hit.t) : { ...seen.at };
}

/** The bulge it's making, for the netting (render/poster/net-lane.js), in the world: { at, out, deep }, or null. */
export function netShown(scene, w) {
  const hit = scene.cur?.inNet?.hit;
  if (!hit) return null;
  const speed = Math.hypot(hit.velocity.x, hit.velocity.y, hit.velocity.z);
  const world = (v) => ({ x: v.x * w, y: v.y, z: v.z });
  return { at: world(hit.at), out: world(hit.out), deep: bulge(speed, scene.cur.t - hit.t) };
}
