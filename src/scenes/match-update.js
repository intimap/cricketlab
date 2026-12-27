import { raiseCamera } from "./camera-height.js";
import { updateBigBall } from "./big-ball.js";
import { heroCamera } from "./hero-camera.js";
import { gatherRound } from "./huddle.js";
import { updateVoice } from "./commentary-voice.js";
import { keys } from "../engine/input.js";
import { hudPlan, slideStrip } from "./hud-plan.js";
import { updateShow } from "./review-show.js";
import { updateReviewAudio } from "./match-audio.js";
import { skipCelebration } from "./celebrations.js";
import { stepFeedback } from "./match-feedback.js";
import { act } from "./player-actions.js";
import { updateForecast, updateFollowOn } from "./match-test.js";
import { updateRain } from "./match-rain.js";
import { ASSISTS, setAssist } from "./assists.js";
import { updateScorecardPages } from "./scorecard-pages.js";
import { tapeFrame, replayOrReturn, updateReplay } from "./replay.js";
import { updateWalkOut } from "./walk-out.js";
import { nextInNets, quickNets } from "./nets-flow.js";

/** How long the over's summary stays up while bowling, unless Space moves on (s). */
const OVER_SUMMARY_TIME = 8;
/** Slow motion (G), for watching the bowler's action and the batter's strokes: this share of real speed. */
const SLOW_MOTION = 0.25;

/** One frame of the match scene: pause and camera keys, then whatever the current phase does. */
export function updateMatch(scene, dt) {
  if (keys.pressed("KeyG")) {
    scene.slowMotion = !scene.slowMotion;
    scene.flash(scene.slowMotion ? "SLOW MOTION" : "FULL SPEED");
  }
  if (scene.slowMotion && scene.phase !== "pause") dt *= SLOW_MOTION;
  scene.now += dt;
  const striker = scene.inn.bat[scene.inn.striker];
  stepFeedback(scene.juice, scene.now, dt, scene.human === "bat" && striker ? striker.eye : null, scene.inn.pressure);
  scene.phaseT += dt;
  scene.commT += dt;
  updateVoice(scene);

  if (scene.phase === "pause") {
    const action = scene.pauseMenu.update(scene);
    if (action === "view") scene.toggleCloseEnd();
    if (action === "assist") setAssist(scene, ASSISTS[(ASSISTS.indexOf(scene.assist) + 1) % ASSISTS.length]);
    // Practice changed before the ball was bowled: set it up again (scenes/practice-session.js).
    if (action === "resume" && scene.practiceRedo) {
      scene.practiceRedo = false;
      scene.nextBall();
    } else if (action === "resume") scene.setPhase(scene.pausedFrom);
    else if (action === "quit") scene.quit();
    else if (action === "skipStep" || action === "again") scene[action]();
    else if (action === "field") {
      scene.setPhase("fieldEdit");
      scene.view = "wide";
    } else if (action === "sim") {
      scene.setPhase(scene.pausedFrom);
      act(scene, { type: "simulate", overs: 1 });
    }
    return;
  }
  if (keys.pressed("Escape") && scene.phase !== "inningsEnd" && scene.phase !== "fieldEdit") {
    scene.pausedFrom = scene.phase;
    scene.pauseMenu.open(scene.nets, scene.phase === "ready" || scene.phase === "setup", !!scene.lesson);
    scene.setPhase("pause");
    return;
  }
  if (keys.pressed("KeyB")) scene.toggleCloseEnd();
  const raise = (keys.pressed("Equal") || keys.pressed("NumpadAdd")) - (keys.pressed("Minus") || keys.pressed("NumpadSubtract"));
  if (raise) scene.flash(`CAMERA HEIGHT ${raiseCamera(raise)}`);

  updateBigBall(scene);
  switch (scene.phase) {
    case "ready":
      scene.updateFootwork(dt);
      scene.updateReady();
      break;
    case "setup":
      scene.updateSetup();
      break;
    case "runup":
      scene.updateFootwork(dt);
      scene.updateRunup(dt);
      scene.updateBatInput();
      break;
    case "flight":
      scene.updateFootwork(dt);
      scene.updateFlight(dt);
      if (scene.human === "bowl" && keys.pressed("KeyH")) act(scene, { type: "appeal" });
      break;
    case "appeal":
      // A moment to shout after the ball is dead.
      if (keys.pressed("KeyH")) act(scene, { type: "appeal" });
      if (scene.cur.appealed || scene.phaseT > 1.1) scene.decideLbw();
      break;
    case "decision":
      scene.updateDecision();
      break;
    case "review":
      updateReviewAudio(scene);
      if (updateShow(scene)) scene.endReview();
      break;
    case "after": {
      scene.updateFlight(dt);
      if (skipCelebration(scene)) break;
      const wicket = !!scene.cur?.done?.rec.wicket;
      if (wicket && scene.cur.play?.live && !scene.nets) gatherRound(scene, dt);
      if (quickNets(scene)) {
        nextInNets(scene);
        break;
      }
      if (scene.nets) {
        // Take your time over the coach's verdict.
        if (scene.phaseT > 0.6 && (keys.pressed("Space") || keys.pressed("Enter"))) scene.setPhase("return");
        break;
      }
      if (wicket && scene.cam === "auto" && scene.phaseT > 1) scene.view = "wide";
      if (scene.phaseT > scene.afterDuration()) replayOrReturn(scene);
      break;
    }
    case "replay":
      updateReplay(scene, dt);
      break;
    case "walkout":
      updateWalkOut(scene);
      break;
    case "return":
      scene.updateReturn(dt);
      break;
    case "overEnd": {
      // Finish the recap before changing ends, unless the player moves on (bowling, he reads his over's summary).
      const hold = scene.human === "bowl" ? OVER_SUMMARY_TIME : 2.4;
      const skip = scene.phaseT > 0.4 && (keys.pressed("Space") || keys.pressed("Enter"));
      if ((scene.phaseT > hold && scene.now >= scene.boothEndsAt()) || skip) scene.nextBall();
      break;
    }
    case "chooseBowler":
      scene.updateChooseBowler();
      break;
    case "simSummary":
      if (scene.phaseT > 0.4 && (keys.pressed("Space") || keys.pressed("Enter"))) scene.nextBall();
      break;
    case "fieldEdit":
      scene.updateFieldEdit();
      break;
    case "forecast":
      updateForecast(scene);
      break;
    case "rain":
      updateRain(scene);
      break;
    case "inningsEnd":
      if (updateFollowOn(scene)) break;
      updateScorecardPages(scene.cardPages, scene.inn);
      if (scene.phaseT > 0.8 && (keys.pressed("Enter") || keys.pressed("Space"))) scene.leaveInnings();
      break;
  }

  scene.camera = scene.phase === "replay" ? null : heroCamera(scene);
  tapeFrame(scene);
  stepEffects(scene, dt);
}

/** Banners time out, the strip slides; dust and bails fall, bounce and fade. */
function stepEffects(scene, dt) {
  scene.stripUp = slideStrip(scene.stripUp, hudPlan(scene), dt);
  scene.banners = scene.banners.filter((b) => scene.now - b.t0 < b.dur);
  for (const p of scene.particles) {
    p.vy -= 9.8 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.life -= dt;
    if (p.y < 0) {
      p.y = 0;
      p.vy *= -0.3;
      p.vx *= 0.6;
      p.vz *= 0.6;
    }
  }
  scene.particles = scene.particles.filter((p) => p.life > 0);
}
