import { cutaway } from "./cutaways.js";
import { raising } from "./reactions.js";
import { teamWalkDue, startTeamWalk } from "./team-walk-out.js";
import { activeWicketSide } from "./bowling-side.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { playBroadcast } from "./match-audio.js";
import { COLORS } from "../engine/screen.js";
import { keys } from "../engine/input.js";
import { sfx } from "../engine/audio.js";
import { crossingAtZ } from "../sim/delivery.js";
import { planRunup, releaseError } from "../sim/runup.js";
import { battingFeedback, bowlingFeedback } from "../sim/coach.js";
import { CONTACT_Z_FRONT, SWING_TIME } from "../sim/batting.js";
import { pickSledges, pickChirp } from "../sim/field-chatter.js";
import * as beats from "./booth-beats.js";
import { onBallDone } from "./match-feedback.js";
import { BACKLIFT_TIME, POWER_BACKLIFT_TIME } from "../sim/shot-timing.js";
import { forecastDue, openForecast, overEndBanner, simShouldStop } from "./match-test.js";
import { rhythmBeats, actionTimes } from "../render/bowler/bowler-action.js";
import { suggestBall } from "./bowling-advice.js";
import { ballRing } from "./ball-ring.js";
import { assistOf } from "./assists.js";
import { noteCaptain } from "./captain-notes.js";
import { act } from "./player-actions.js";
import { putDown } from "../sim/drops.js";
import { readWord } from "../sim/plans.js";
import { keepMatch } from "./match-store.js";
import { DWELL, bigBallDone, setBigBall } from "./big-ball.js";
import { noteWhy } from "./new-player.js";
import { ballLetGo } from "./ball-in-air.js";
import { rainDue, openRain, stopForRain } from "./match-rain.js";
import { updateLight } from "./match-light.js";
import { rememberBall } from "./broadcast-commentary.js";
import { endInNets, quickNets, shortRunup } from "./nets-flow.js";

/** How long (real s) before the computer lets go the length cue flashes, batting (assists.js cue). */
export const LENGTH_CUE = 0.5;

/**
 * The length cue, batting on EASY and NORMAL: LENGTH_CUE before the computer lets go, the ball's worked out
 * (the same delivery it then bowls) and the zone it will pitch in flashes on the pitch in its ring colour,
 * with a beep (render/length-zone.js). Called each frame of the computer's run-up; does it once.
 */
export function lengthCue(scene) {
  const cur = scene.cur;
  if (cur.preDelivery || scene.human !== "bat" || !assistOf(scene).cue) return;
  cur.preDelivery = scene.match.deliver(cur.intent, cur.aiReleaseError);
  const ring = ballRing(scene, cur.preDelivery);
  cur.lengthCue = { colour: ring?.length ?? "gold", from: scene.now, until: scene.now + LENGTH_CUE + 0.15 };
  sfx.beep();
}

/**
 * A ball's life in the match scene, around the delivery itself: setting up the next ball, the
 * release, the ball going dead and being completed (the scorebook, the commentary box, the coach),
 * the walk back, and simulating overs. Each takes the scene (scenes/match.js), whose methods of the
 * same names call these.
 */

/** The pitch is redrawn each time its wear moves on by 1/GROUND_WEAR_STEPS. */
export const GROUND_WEAR_STEPS = 40;
/** How long the scene lingers after a wicket (then its replay, then the new batter's walk-out: scenes/walk-out.js). */
const WICKET_PAUSE = 5;
/** Long enough to find whoever dropped it (scenes/hero-camera.js). */
const DROP_PAUSE = 3;
const MAX_SLEDGES = 3;
/** How fast the fielders jog back to their marks (m/s). */
const JOG_BACK = 4.2;
const SLEDGE_GAP = 1.5;

export function nextBall(scene) {
  const inn = scene.inn;
  // Rain first: it may have ended the innings or the day.
  if (rainDue(scene)) return openRain(scene);
  updateLight(scene);
  if (inn.isOver) {
    scene.endInnings();
    return;
  }
  // Before play, and each morning of a Test: the weather report.
  if (forecastDue(scene)) return openForecast(scene);
  // Then the teams walk out (scenes/team-walk-out.js), before the bowler's picked.
  if (teamWalkDue(scene)) return startTeamWalk(scene);
  if (scene.match.needOver) {
    if (scene.human === "bowl") {
      scene.toChooseBowler();
      return;
    }
    scene.match.startOver();
  }
  scene.particles = [];
  // (In the nets the coach's line stays up while the next ball's on its way.)
  if (!quickNets(scene)) scene.feedback = null;
  scene.walkOff = null;
  scene.sledges = [];
  scene.timeScale = 1;
  if (scene.cam === "auto") scene.view = "close";
  if (inn.freeHit) scene.big("FREE HIT", COLORS.gold, "ONLY A RUN OUT COUNTS", 1.6);
  if (scene.human === "bat") {
    const { intent, releaseError } = scene.match.aiPlan();
    scene.cur = scene.newBall(intent, releaseError);
    scene.setPhase("ready");
  } else {
    const skills = inn.bowler.p.bowl;
    if (!skills.repertoire.includes(scene.deliveryType)) scene.deliveryType = skills.repertoire[0];
    scene.cur = null;
    scene.setPhase("setup");
    scene.advice = suggestBall(scene);
    // On EASY the keeper's ball is already chosen.
    if (assistOf(scene).advice === "selected") act(scene, { type: "takeAdvice", plan: scene.advice.intent, quiet: true });
  }
  setBigBall(scene);
  beats.onNextBall(scene, noteCaptain(scene));
}

export function newBall(scene, intent, aiReleaseError) {
  const spinner = scene.spinner;
  const style = scene.inn.bowler.p.bowl.style;
  // The player's run-up varies ball to ball (see runup.js); the AI's is steady.
  const runup = scene.human === "bowl" ? planRunup(style, intent.effort, scene.inn.bowler.stamina) : null;
  // The gold zone is wider on EASY and narrower on HARD (scenes/assists.js).
  if (runup) runup.zone *= assistOf(scene).zone;
  const runupDur = runup ? runup.dur : shortRunup(scene, spinner ? 1.5 : style === "fast" ? 2.5 : 2.2);
  return {
    intent,
    aiReleaseError,
    runup,
    runupDur,
    /**
     * The player's beats: his last two footfalls before the leap (run-up time, s), and how far off each tap
     * was (null until tapped; `missed` once it's gone by untapped). sim/rhythm.js grades them.
     */
    beats: runup ? beatsFor(style, runupDur) : null,
    runupStartZ: spinner ? 25.5 : 33,
    /** Time since the run-up started. */
    tRun: 0,
    delivery: null,
    /** Ball time since release. */
    t: 0,
    shot: null,
    play: null,
    // Striker animation timeline (ball time).
    swingType: null,
    backliftAt: 0,
    swingAt: null,
    defendAt: null,
    leaveAt: null,
    contactDone: false,
    bounceDone: false,
    strikeAt: null,
    done: null,
    /** Index of the next live-ball event to handle. */
    lastEv: 0,
    lineAtBat: 0,
    /** The pressure as the ball was bowled, for the feedback's +/-PRESSURE tag. */
    pressureBefore: scene.inn.pressure,
  };
}

/** The run-up's two beats in run-up time, from the bowler's action (a beat before he's started is given). */
function beatsFor(style, runupDur) {
  const runTime = Math.max(0.3, runupDur + actionTimes(style).takeoff);
  return rhythmBeats(style, runTime).map((tr) => {
    const at = runupDur + tr;
    return at < 0.15 ? { at, error: 0, given: true } : { at, error: null, missed: false };
  });
}

/** Release the ball: `rhythm` is the player's run-up rhythm (sim/rhythm.js), none for the computer. */
export function release(scene, releaseError, rhythm) {
  const cur = scene.cur;
  if (cur.aftertouch) cur.intent = { ...cur.intent, aftertouch: cur.aftertouch };
  if (typeof rhythm === "number") {
    cur.intent = { ...cur.intent, rhythm };
    if (rhythm >= 0.85) scene.banner("ON THE BEAT!", COLORS.gold, 1, 2, 60);
    else if (rhythm < 0.35) scene.banner("OFF THE BEAT", COLORS.red, 1, 2, 60);
  }
  ballLetGo(scene, releaseError);
  // Worked out already for the length cue, or now.
  cur.delivery = cur.preDelivery ?? scene.match.deliver(cur.intent, releaseError);
  cur.t = 0;
  cur.ring = ballRing(scene, cur.delivery);
  const atBat = crossingAtZ(cur.delivery.samples, CONTACT_Z_FRONT);
  cur.lineAtBat = atBat ? atBat.x : 0;
  if (scene.human === "bowl") {
    // The AI batter's shot is decided now; schedule its animation.
    const shot = scene.match.aiShot(cur.delivery);
    cur.shot = shot;
    cur.play = scene.match.resolve(cur.intent, cur.delivery, shot);
    const arrive = scene.arrival(shot.type, shot.foot, shot.feet);
    if (shot.type === "defend") cur.defendAt = arrive - 0.25;
    else if (shot.type === "leave") cur.leaveAt = arrive - 0.28;
    else {
      cur.swingAt = arrive - SWING_TIME[shot.type] + shot.timingError;
      cur.swingType = shot.type;
      cur.backliftAt = cur.swingAt - (shot.charge > 0.7 ? POWER_BACKLIFT_TIME : BACKLIFT_TIME);
    }
  }
  if (cur.delivery.noBall) scene.banner("NO BALL", COLORS.gold, 1.2, 3, 50, scene.now + 0.25);
  scene.setPhase("flight");
}

export function ballDead(scene) {
  const cur = scene.cur;
  if (quickNets(scene)) return endInNets(scene);
  // A pad hit that might be LBW: appeal first, then the umpire, then perhaps DRS.
  if (!cur.lbwChecked && scene.match.lbwAppeal(cur.play)) {
    cur.lbwChecked = true;
    if (scene.human === "bowl") {
      if (cur.appealed) scene.decideLbw();
      else scene.setPhase("appeal");
    } else {
      // The computer's fielders always go up.
      // HOWZAT? was shown as the ball hit the pad; the decision comes straight up.
      cur.appealed = true;
      sfx.appeal();
      scene.decideLbw();
    }
    return;
  }
  scene.completeBall();
}

export function completeBall(scene) {
  const cur = scene.cur;
  const done = scene.match.finish(cur.play);
  cur.done = done;
  onBallDone(scene.juice, scene.now, scene.human === "bat" ? done.rec.eye : null, {
    before: cur.pressureBefore,
    after: scene.inn.pressure,
  });
  if (scene.human === "bat") scene.flashEye(done.rec.eye);
  // Bowling: how he read it, in a word (sim/plans.js).
  const read = scene.human === "bowl" ? readWord(done.rec, scene.inn.bat[done.rec.striker].weaknessShown) : null;
  if (read) scene.banner(read, read === "HE'S LINED IT UP" ? COLORS.red : COLORS.blue, 1.8, 2, 132, scene.now + 0.5);
  // Bowling, and he's given his weakness away: say so on screen too (the box says it in words).
  if (scene.human === "bowl" && done.rec.scout?.tag)
    scene.banner(`WEAKNESS: ${done.rec.scout.tag}`, COLORS.gold, 2.2, 2, 150, scene.now + 0.6);
  if (scene.nets) {
    scene.feedback = scene.coachFeedback(done.rec);
    if (quickNets(scene)) return;
    scene.netsTally.balls++;
    if (done.rec.wicket) {
      const lbw = done.rec.wicket.how === "lbw";
      scene.big(lbw ? "LBW!" : "OUT!", COLORS.red, done.rec.wicket.how.toUpperCase(), 1.6, lbw ? "lbw" : "out");
    }
    scene.setPhase("after");
    return;
  }
  noteWhy(scene, done.rec);
  bigBallDone(scene, done.rec);
  // The plain call: what the caller and the box are checked against (beats.onResult puts the caller's on the HUD).
  scene.commentary = done.rec.call ?? "";
  scene.commT = 0;
  const { calls } = scene.callFromBooth(done);
  beats.onResult(scene, calls, done.rec);
  const wicket = done.rec.wicket;
  if (wicket) {
    // When it fell on the ball's clock: the bowler's celebration runs from it (render/bowler-motion.js).
    cur.wonAt = cur.t;
    playBroadcast("wicket");
    const batter = scene.inn.bat[wicket.batter].p;
    // The broadcast renderer reads the completed dismissal and score.

    const live = cur.play.live;
    for (const f of live.fielders) {
      if (Math.hypot(f.pos.x - live.ball.pos.x, f.pos.z - live.ball.pos.z) < 25 || f.role !== "field") {
        f.state = "celebrate";
        f.stateAt = live.t;
      }
    }
    const runner = live.runners.find((r) => r.bat === wicket.batter);
    const from = live.runnerPos(runner);
    scene.walkOff = { x: from.x, z: from.z, t0: scene.now + 0.8 };

    // A few fielders near the departing batter get a word in.
    const nearby = live.fielders
      .filter((f) => f.role === "field")
      .sort((a, b) => Math.hypot(a.pos.x - from.x, a.pos.z - from.z) - Math.hypot(b.pos.x - from.x, b.pos.z - from.z));
    const talkers = [
      live.fielders.find((f) => f.role === "keeper"),
      live.fielders.find((f) => f.role === "bowler"),
      nearby[0],
      nearby[1],
    ]
      .filter((f) => !!f)
      .sort(() => Math.random() - 0.5)
      .slice(0, MAX_SLEDGES);
    const lines = pickSledges(scene.inn.bowlTeam.abbr, batter.short, talkers.length);
    scene.sledges = talkers.map((f, i) => ({ fielder: f.idx, text: lines[i], t0: scene.now + 1.1 + i * SLEDGE_GAP }));
  }
  for (const m of done.applied.milestones) scene.banner(m, COLORS.gold, 2.2, 2, 150, scene.now + 0.4);
  // Too many bouncers (Law 41.6): the umpire's warning, or the bowler taken off.
  const warning = done.rec.bouncerWarning;
  if (warning) {
    const bowler = scene.inn.bowl[done.rec.bowler].p;
    const sub = warning === "suspended" ? `${bowler.short.toUpperCase()} TAKEN OFF FOR THE INNINGS` : "FIRST AND FINAL WARNING";
    scene.big("NO BALL", COLORS.red, sub, 2.6);
    beats.onWarning(scene, warning, bowler);
  }
  // Beat the bat and the close fielders let him know about it, which gets under his skin.
  if (done.rec.chirped) scene.chirp = { text: pickChirp(scene.inn.bowlTeam.abbr), t0: scene.now + 0.3 };
  keepMatch(scene);
  scene.setPhase("after");
}

/** Tell the player how his eye went on that ball (the match keeps every batter's: see eye.js). */
export function flashEye(scene, { before, after }) {
  if (after >= 1 && before < 1) scene.banner("EYE IN!", COLORS.gold, 1.4, 3, 40);
  else if (after === 0 && before >= 0.25) scene.flash("EYE LOST", COLORS.red);
}

export function afterDuration(scene) {
  const rec = scene.cur?.done?.rec;
  if (!rec) return 1;
  // (Time for a batter who's reached fifty, or won it, to raise his bat.)
  if (raising(scene, scene.cur.play?.striker)) return 3.4;
  return rec.wicket ? WICKET_PAUSE : scene.bigBall ? DWELL : putDown(rec) ? DROP_PAUSE : rec.boundary ? 2 : 1;
}

/** Fielders walk back to their marks, then on to the next ball (or over/innings end). */
export function updateReturn(scene, dt) {
  const live = scene.cur.play.live;
  live.t += dt;
  let farthest = 0;
  for (const f of live.fielders) {
    if (f.state === "celebrate" && scene.phaseT < 0.4) continue;
    f.state = "idle";
    f.joining = f.joined = null;
    const home =
      f.role === "bowler"
        ? { x: bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(scene.inn.bowler.p.bowl)).startX * 0.8, z: 24 }
        : f.home;
    // (The camera's on him.)
    if (f.role === "bowler" && cutaway(scene) === "bowler") continue;
    const dx = home.x - f.pos.x;
    const dz = home.z - f.pos.z;
    const dist = Math.hypot(dx, dz);
    farthest = Math.max(farthest, dist);
    if (dist > 0.2) {
      const step = Math.min(dist, JOG_BACK * dt);
      f.heading = Math.atan2(dx, dz);
      f.pos.x += (dx / dist) * step;
      f.pos.z += (dz / dist) * step;
    }
  }
  // (He needn't get all the way: the next ball starts him there.)
  live.homeIn ??= Math.max(0.5, farthest / 11);
  if (scene.phaseT > live.homeIn || scene.phaseT > (scene.view === "wide" ? 1.8 : 0.6) || keys.pressed("Space")) {
    const applied = scene.cur.done.applied;
    if (applied.rain) {
      stopForRain(scene, applied.rain);
      scene.nextBall();
      return;
    }
    if (applied.inningsOver) {
      scene.endInnings();
      return;
    }
    if (applied.overEnded) {
      overEndBanner(scene, applied);
      scene.setPhase("overEnd");
      return;
    }
    scene.nextBall();
  }
}

/**
 * Simulate `overs` overs on the AI (or, in a Test, "break": to the next lunch, tea or stumps) and list the
 * highlights. Stops early when it's time for the player's side to think about declaring.
 */
export function simulate(scene, overs) {
  const inn = scene.inn;
  const toBreak = overs === "break";
  const until = toBreak ? Infinity : Math.min(inn.oversLimit, inn.overNo + overs);
  scene.booth = null;
  scene.simLines = [];
  // A result with overs nobody played says so on the high scores (sim/leaderboard.js).
  scene.match.simulated = true;
  for (let i = 0; !inn.isOver && inn.overNo < until && i++ < 2000; ) {
    const { rec, applied } = scene.match.simBall();
    // Remembered, not said: a simulated passage still counts for the duels and the chase.
    rememberBall(scene, { rec }, { quiet: true });
    if (rec.wicket || rec.boundary || applied.milestones.length || applied.overEnded) {
      const result = rec.wicket ? "OUT! " + rec.wicket.text : rec.boundary ? rec.boundary + "!" : rec.total;
      let line = `${rec.over}.${rec.ball} ${inn.bowl[rec.bowler].p.short} to ${inn.bat[rec.striker].p.short}: ${result}`;
      if (applied.milestones.length) line += "  " + applied.milestones.join(", ");
      if (applied.overEnded) line += `  | END OF OVER ${inn.overNo}: ${inn.runs}/${inn.wkts}`;
      if (applied.testBreak) line += `  ${applied.testBreak.toUpperCase()}`;
      scene.simLines.push(line);
    }
    if (applied.rain) {
      scene.simLines.push("RAIN STOPS PLAY");
      stopForRain(scene, applied.rain);
      break;
    }
    if ((toBreak && applied.testBreak) || simShouldStop(scene, applied)) break;
  }
  scene.commentary = scene.simLines.length ? "Simulated. " + scene.match.overCommentary.overSummary(inn) : "";
  scene.callLine = null;
  keepMatch(scene);
  scene.setPhase("simSummary");
}

/** The nets coach's verdict on the ball just finished. */
export function coachFeedback(scene, rec) {
  const cur = scene.cur;
  const spinner = scene.spinner;
  if (scene.human === "bat") return battingFeedback({ delivery: cur.delivery, shot: cur.shot, rec, spinner, res: cur.play?.res });
  const r = cur.runup;
  const err = r && cur.releaseMark != null ? releaseError(r, cur.releaseMark) : 0;
  const perfect = !!r && Math.abs(err) <= r.zone;
  return bowlingFeedback({ delivery: cur.delivery, intent: cur.intent, releaseError: err, perfect, rec, spinner });
}
