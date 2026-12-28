import { AIM } from "./bowling-controls.js";
import { shotPlayed } from "./ball-in-air.js";
import { COLORS } from "../engine/screen.js";
import { keys } from "../engine/input.js";
import { clamp } from "../math.js";
import { SWING_TIME, NORMAL_CHARGE, playsBack } from "../sim/batting.js";
import { swingTimeOf } from "../sim/bats.js";
import { BACKLIFT_TIME, POWER_BACKLIFT_TIME, PLAYER_TIMING_WINDOW, POWER_CHARGE } from "../sim/shot-timing.js";
export { BACKLIFT_TIME, POWER_BACKLIFT_TIME, PLAYER_TIMING_WINDOW, POWER_CHARGE } from "../sim/shot-timing.js";
import { swingFrom } from "../sim/step-swing.js";
import { meterPos, releaseError, METER_FROM } from "../sim/runup.js";
import { rhythmOf } from "../sim/rhythm.js";
import { assistOf } from "./assists.js";
import { LEAVE_LIFT } from "./batter-pose.js";
import { act } from "./player-actions.js";
import { lengthCue, LENGTH_CUE } from "./match-ball.js";
import { facingSpin } from "./step-swing.js";

/**
 * The player's controls in the match scene: committing the batter's shot, defence or leave (the controls
 * themselves are in scenes/bat-controls.js), aiming the bowling crosshair and the run-up. Each takes the scene (scenes/match.js), whose methods of the
 * same names call these.
 */

// The batting controls (the feet on the arrows, four buttons): scenes/bat-controls.js.
export { updateFeet as updateFootwork, updateButtons as updateBatInput } from "./bat-controls.js";

/**
 * The feet for a shot that didn't bring its own (an older replay or test): the shot's own foot, forward or
 * back, and the step across, started as he commits (`t`). The controls send theirs (scenes/bat-controls.js).
 */
function keyFeet(scene, type, foot, t) {
  const back = playsBack(type, foot, scene.cur.delivery.pitchedAt?.z ?? 0);
  return { stride: back ? "back" : "forward", across: scene.cur.footwork ?? 0, from: t };
}

/**
 * Commit a swing pressed at t. `lifted`: the bat's already up (the bat's stick, scenes/bat-stick.js), so it
 * comes down from t rather than lifting first. `aim`: STICK PLUS's follow-through (sim/shot-direction.js).
 * `gap`: STEP AND SWING's time between the step and the swing, which is how hard it's hit (sim/step-swing.js).
 */
export function commitSwing(scene, t, type, power, given = null, variant = null, lifted = false, aim = null, gap = null) {
  const cur = scene.cur;
  cur.swingType = type;
  const step = gap === null ? null : swingFrom(gap, facingSpin(scene));
  const backlift = power ? POWER_BACKLIFT_TIME : BACKLIFT_TIME;
  // Lifted, it's as if the backlift had started its usual time before (the stroke clips time from it).
  cur.backliftAt = lifted ? t - backlift : t;
  cur.swingAt = lifted ? t : t + backlift;
  const feet = given ?? keyFeet(scene, type, null, t);
  // A heavier bat takes longer to come down (sim/bats.js).
  const swing = SWING_TIME[type] * swingTimeOf(scene.inn?.bat?.[scene.inn.striker]?.p.blade);
  const timingError = cur.swingAt + swing - scene.arrival(type, null, feet);
  cur.shot = {
    type,
    charge: step ? step.charge : power ? POWER_CHARGE : NORMAL_CHARGE,
    timingError,
    soft: step?.soft ?? 0,
    windowMult: PLAYER_TIMING_WINDOW * assistOf(scene).window * (step?.window ?? 1),
    footwork: feet.across,
    feet,
    variant,
    aim,
    lineUp: lineUpOf(scene),
  };
  playShot(scene);
}

/** Who lines the bat up with a turning ball (sim/spin-read.js): on EASY the batter, otherwise it's the player's step across. */
const lineUpOf = (scene) => (assistOf(scene).feet === "auto" ? "auto" : "own");

/** The shot (or the leave) is what it is: work out what comes of it, and note it, so leaving can't undo it. */
function playShot(scene) {
  const { cur } = scene;
  shotPlayed(scene);
  cur.play = scene.match.resolve(cur.intent, cur.delivery, cur.shot);
}

export function commitDefend(scene, t, foot, given = null, aim = null) {
  const cur = scene.cur;
  const feet = given ?? keyFeet(scene, "defend", foot, t);
  const arrive = scene.arrival("defend", foot, feet);
  cur.defendAt = t;
  cur.shot = {
    type: "defend",
    foot,
    charge: 0,
    timingError: Math.max(0, t + 0.12 - arrive),
    windowMult: PLAYER_TIMING_WINDOW * assistOf(scene).window,
    footwork: feet.across,
    feet,
    aim,
    lineUp: lineUpOf(scene),
  };
  playShot(scene);
}

export function commitLeave(scene, given = null) {
  const cur = scene.cur;
  // The bat is already on its way up out of the way (see match-view.js): carry on, don't start the leave again.
  cur.leftAt = scene.clock();
  cur.leaveAt = Math.min(scene.clock(), scene.arrival("drive") - LEAVE_LIFT);
  cur.shot = {
    type: "leave",
    charge: 0,
    timingError: 0,
    footwork: given?.across ?? cur.footwork ?? 0,
    feet: given ?? { ...keyFeet(scene, "leave", null, 0), from: null },
  };
  playShot(scene);
}

/** Arrows move the bowling crosshair (Shift for fine steps), the way you press on screen, whichever end the camera is at. */
export function aimTarget(scene) {
  const step = keys.down("ShiftLeft") || keys.down("ShiftRight") ? 0.25 : 1;
  const turned = scene.screenTurn;
  if (keys.pressed("ArrowLeft")) scene.target.line -= 0.05 * step * turned;
  if (keys.pressed("ArrowRight")) scene.target.line += 0.05 * step * turned;
  // Up is away from the camera whichever hand the batter is (only the line turns for a left-hander).
  const end = scene.view === "close" && scene.closeEnd === "bowl" ? -1 : 1;
  if (keys.pressed("ArrowUp")) scene.target.length += 0.5 * step * end;
  if (keys.pressed("ArrowDown")) scene.target.length -= 0.5 * step * end;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].some((key) => keys.pressed(key))) scene.aimedAt = scene.now;
  scene.target.line = clamp(scene.target.line, ...AIM.line);
  scene.target.length = clamp(scene.target.length, ...AIM.length);
}

/** Seconds of holding left/right in the run-up for full aftertouch. */
const AFTERTOUCH_BUILD = 0.5;

/** A tap this late after a beat (s) still counts for it; any later and the beat has gone by. */
const BEAT_LATE = 0.16;

/** The next beat still to tap (index), or -1 once both are tapped or gone by. Beats gone by are marked missed. */
export function nextBeat(cur, tRun = cur.tRun) {
  const beats = cur.beats ?? [];
  for (const [i, b] of beats.entries()) {
    if (b.error !== null || b.missed) continue;
    if (tRun > b.at + BEAT_LATE) {
      b.missed = true;
      continue;
    }
    return i;
  }
  return -1;
}

/** The rhythm so far (sim/rhythm.js): beats tapped, missed ones counting as off the beat (or less, on EASY). */
export function runupRhythm(cur, assist) {
  return rhythmOf(
    (cur.beats ?? []).map((b) => b.error),
    cur.intent.effort,
    assist.beatWiden,
    assist.missedBeat,
  );
}

/** The earliest (s) the ball can be let go, before the gold. */
const EARLIEST = 0.35;

/**
 * The bowler running in: Space on his last two footfalls (the beats), then Space at the delivery stride to
 * release (or a late one if the player waits too long); arrows for aftertouch, earned by the rhythm.
 */
export function updateRunup(scene, dt) {
  const cur = scene.cur;
  cur.tRun += dt;
  if (scene.human === "bowl") {
    // Where his run-up was as the finger came down (press-time.js).
    const at = cur.tRun - keys.since("Space") * dt;
    const beat = nextBeat(cur, at);
    if (keys.pressed("Space") && beat >= 0 && at > cur.beats[beat].at - BEAT_LATE * 2) {
      act(scene, { type: "beat", index: beat, error: at - cur.beats[beat].at });
      return;
    }
    // Aftertouch: hold left or right through the run-up for extra swing or spin that way.
    const held = (keys.down("ArrowRight") ? 1 : 0) - (keys.down("ArrowLeft") ? 1 : 0);
    if (held && cur.tRun > cur.runupDur * 0.3) {
      cur.aftertouch = clamp((cur.aftertouch ?? 0) + (held * scene.screenTurn * dt) / AFTERTOUCH_BUILD, -1, 1);
    }
    // Release on Space: early drops it short, late drags it full, very late is a no-ball.
    const r = cur.runup;
    const pos = meterPos(r, at);
    // (Sooner than the worst of early is only a beat tapped too late: nothing's let go.)
    if (keys.pressed("Space") && pos > METER_FROM && releaseError(r, pos) > -EARLIEST) {
      const stamina = scene.inn.bowler.stamina;
      let err = releaseError(r, pos);
      cur.releaseMark = pos;
      // Inside the gold zone the release is perfect; outside it, fatigue makes it worse.
      if (Math.abs(err) <= r.zone) {
        err = 0;
        scene.flash("PERFECT RELEASE", COLORS.gold);
      } else {
        err *= 1.3 - 0.3 * stamina;
      }
      for (const b of cur.beats ?? []) if (b.error === null) b.missed = true;
      act(scene, { type: "release", error: clamp(err, -EARLIEST, 0.3), rhythm: runupRhythm(cur, assistOf(scene)) });
    } else if (releaseError(r, pos) > 0.17) {
      cur.releaseMark = pos;
      // Held on too long: dragged full, by the match's dice; and over the line, unless the assist lets that go.
      const late = assistOf(scene).forgotten;
      act(scene, { type: "release", error: scene.match.rng.range(...late), rhythm: runupRhythm(cur, assistOf(scene)) });
    }
  } else {
    const releaseAt = cur.runupDur + clamp(cur.aiReleaseError, -0.08, 0.08);
    // Batting: the length cue, a moment before he lets go (scenes/match-ball.js).
    if (cur.tRun >= releaseAt - LENGTH_CUE) lengthCue(scene);
    if (cur.tRun >= releaseAt) scene.release(cur.aiReleaseError);
  }
}
