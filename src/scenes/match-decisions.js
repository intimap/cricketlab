import { playBroadcast } from "./match-audio.js";
import { answer } from "./appeals.js";
import { act } from "./player-actions.js";
import * as beats from "./booth-beats.js";
import { ON_FIELD_TIME } from "../render/match-broadcast.js";
import { reviewOutcome } from "../sim/ball-tracking.js";
import { startShow } from "./review-show.js";
import { keys } from "../engine/input.js";
import { sfx } from "../engine/audio.js";

/**
 * LBW appeals, the umpire's decision and DRS reviews for the match scene. Each takes the scene
 * (scenes/match.js), whose methods of the same names call these.
 */

/** Seconds the player has to review a decision that went against them. */
const REVIEW_WINDOW = 10;

/** The player shouts. Appealing when there's nothing in it irritates the umpire. */
export function appeal(scene) {
  const cur = scene.cur;
  if (!cur?.play || !cur.contactDone || cur.appealed) return;
  cur.appealed = true;
  // Only the shout: HOWZAT? is shown once, as the ball hits the pad (scenes/match-flight.js).
  sfx.appeal();
  const res = cur.play.res;
  if (!res.padHit || res.touchedBat) {
    scene.inn.irritation += 0.6;
    scene.flash("THE UMPIRE IS UNMOVED");
  }
}

export function decideLbw(scene) {
  const cur = scene.cur;
  if (!cur.appealed) {
    answer(scene, false);
    scene.completeBall();
    return;
  }
  const res = cur.play.res;
  const out = scene.match.umpireLbw(cur.play);
  if (scene.human === "bowl" && !res.lbw && res.lbwNote !== "umpire's call, not out") scene.inn.irritation += 1;
  cur.onField = out;
  answer(scene, out);
  // Nothing left over the decision: a HOWZAT? from the pad hit goes as the umpire gives it.
  scene.banners = scene.banners.filter((b) => b.text !== "HOWZAT?");
  beats.onDecision(scene, out);
  // The broadcast overlay presents the on-field decision.
  if (out) sfx.cheer(0.8);
  else sfx.groan();
  scene.setPhase("decision");
}

/**
 * The calls the player can make right now, for a touch screen's buttons (engine/touch.js): "review" while
 * a decision against them can be reviewed, "appeal" while they're bowling and an appeal would be heard.
 */
export function playerCalls(scene) {
  const calls = [];
  const cur = scene.cur;
  if (!cur) return calls;
  if (scene.phase === "decision" && scene.phaseT >= ON_FIELD_TIME) {
    const loser = cur.onField ? "bat" : "bowl";
    const playerSide = scene.human === "bowl" ? "bowl" : "bat";
    if (loser === playerSide && scene.inn.reviews[loser] > 0 && scene.phaseT <= REVIEW_WINDOW + ON_FIELD_TIME)
      calls.push("review");
  }
  // An appeal: once the ball's struck the pad (in flight, or the moment after it's dead).
  const onPad = scene.phase === "flight" && cur.contactDone && cur.play?.res?.padHit;
  if (scene.human === "bowl" && !cur.appealed && (scene.phase === "appeal" || onPad)) calls.push("appeal");
  return calls;
}

/** The side that lost the decision may review it: the player by pressing R, the computer if it smells a mistake. */
export function updateDecision(scene) {
  const cur = scene.cur;
  const inn = scene.inn;
  const loser = cur.onField ? "bat" : "bowl";
  const playerSide = scene.human === "bowl" ? "bowl" : "bat";
  if (scene.phaseT < ON_FIELD_TIME) return;
  if (loser === playerSide && inn.reviews[loser] > 0) {
    // Play stops while the player decides; a moment's grace so a stray press doesn't accept it.
    if (keys.pressed("KeyR")) act(scene, { type: "review", side: loser });
    else if (scene.phaseT > 0.4 && (keys.pressed("Space") || keys.pressed("Enter"))) act(scene, { type: "accept" });
    else if (scene.phaseT > REVIEW_WINDOW + ON_FIELD_TIME) scene.endDecision();
  } else if (loser === playerSide) {
    if (keys.pressed("Space")) act(scene, { type: "accept" });
    else if (scene.phaseT > 2.8) scene.endDecision();
  } else if (scene.phaseT > 1) {
    const t = scene.match.tracking(cur.play);
    const wrong = cur.onField ? t.verdict === "notOut" : t.verdict === "out";
    if (inn.reviews[loser] > 0 && scene.match.rng.chance(wrong ? 0.65 : 0.1)) scene.startReview(loser);
    else scene.endDecision();
  }
}

/** Seconds left to review, while the player can. */
export function reviewTimeLeft(scene) {
  return Math.max(0, REVIEW_WINDOW + ON_FIELD_TIME - scene.phaseT);
}

export function startReview(scene, side) {
  const cur = scene.cur;
  cur.reviewBy = side;
  cur.reviewCues = null;
  playBroadcast("review");
  cur.tracking = scene.match.tracking(cur.play);
  startShow(scene);
  beats.onReview(scene, side);
  // Tracking and verdict are drawn in sequence, without overlapping banners.
  scene.setPhase("review");
}

export function endReview(scene) {
  const cur = scene.cur;
  const t = cur.tracking;
  const { out, lost } = reviewOutcome({ onField: cur.onField, by: cur.reviewBy, verdict: t.verdict });
  if (lost) scene.inn.reviews[cur.reviewBy]--;
  // The bowlers' review lost: the batter survives, a let-off for the match memory.
  cur.lostReview = lost && cur.reviewBy === "bowl";
  beats.onVerdict(scene, { onField: cur.onField, out, verdict: t.verdict });
  cur.onField = out;
  answer(scene, out);
  scene.endDecision();
}

export function endDecision(scene) {
  if (scene.cur.onField) scene.match.giveLbw(scene.cur.play);
  scene.completeBall();
}
