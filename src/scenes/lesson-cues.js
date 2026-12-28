import { keys } from "../engine/input.js";
import { secondStick } from "../engine/analog.js";
import { SWING_TIME } from "../sim/batting.js";
import { swingTimeOf } from "../sim/bats.js";
import { contactFor } from "../sim/feet.js";
import { canDive } from "../sim/running.js";
import { BACKLIFT_TIME } from "../sim/shot-timing.js";
import { strokeFor } from "../sim/strokes.js";
import { BAT_BUTTONS, easyFeet, feetSoFar, feetToSend } from "./bat-controls.js";
import { assistOf } from "./assists.js";
import { batWithStick, swingTrack, BACK, FULL } from "./bat-stick.js";
import { facingSpin, stepSwing } from "./step-swing.js";
import { GAP } from "../sim/step-swing.js";
import { CATCH_ON_TIME } from "../sim/lessons.js";

/**
 * The moments in a lesson's ball when the player has something to do: each cue says how long till it's due (s of
 * play; 0 or less is now, Infinity not in sight) and whether it's been done. scenes/lesson-scene.js holds or slows
 * play on the first not yet done. `input` names what to press (scenes/lesson-words.js). Reading only.
 */

const NEVER = Infinity;
const liveOf = (scene) => (scene.cur?.contactDone && scene.phase === "flight" ? scene.cur.play.live : null);
/** Since the ball met the bat (s). */
const since = (scene, live) => live.t - scene.cur.play.res.start.t;

/** How long till the swing should start for perfect timing, playing `button` off the feet as they are. */
function swingDue(scene, button) {
  const cur = scene.cur;
  if (!cur?.delivery || cur.shot) return NEVER;
  const own = feetSoFar(cur);
  const feet = assistOf(scene).feet === "auto" ? easyFeet(cur.delivery, own.across, facingSpin(scene)) : feetToSend(own);
  const batter = scene.inn.bat[scene.inn.striker].p;
  const shot = strokeFor(button, feet, contactFor(cur.delivery, feet, batter.bat.footwork).at);
  const arrive = scene.arrival(shot.type, shot.foot ?? null, feet);
  if (shot.type === "defend") return arrive - 0.18 - scene.clock();
  return (
    arrive -
    SWING_TIME[shot.type] * swingTimeOf(batter.blade) -
    (batWithStick() || stepSwing() ? 0 : BACKLIFT_TIME) -
    scene.clock()
  );
}

const played = (scene) => !!scene.cur?.shot;
/** Soon after it's let go: when to move the feet or lift the bat. */
const early = (scene) => (scene.cur?.delivery ? 0.03 - scene.clock() : NEVER);

const swing = (button) => ({
  input: () => (batWithStick() ? (button === "defend" ? "tap" : "push") : button),
  due: (scene) => swingDue(scene, button),
  done: played,
});
/** On the stick, the bat goes up first: part way, or (`far`) to the stop. */
const lift = (far) => ({
  input: () => (far ? "pullFar" : "pull"),
  due: early,
  done: (scene) => !batWithStick() || played(scene) || (swingTrack(scene.cur).depth ?? 0) >= (far ? FULL : BACK),
});
/** STEP AND SWING: the step comes `gap` seconds before the swing's due, as long as he wants the swing to be. */
const stepDue = (scene, button, gap) => swingDue(scene, button) - gap;
const step = (button, gap) => ({
  input: () => "step",
  due: (scene) => stepDue(scene, button, gap),
  done: (scene) => !stepSwing() || played(scene) || Number.isFinite(scene.cur?.loadedAt),
});
const stride = (way) => ({
  input: () => (way === "forward" ? "up" : "down"),
  due: (scene) => (stepSwing() ? stepDue(scene, "attack", GAP.full) : early(scene)),
  done: (scene) => played(scene) || (way === "forward" ? ["forward", "down"] : [way]).includes(feetSoFar(scene.cur).stride),
});

const run = {
  input: () => "run",
  due: (scene) => {
    const live = liveOf(scene);
    return live && !live.dead ? 0.45 - since(scene, live) : NEVER;
  },
  done: (scene) => scene.did("run"),
};
const underWay = (scene, share) => {
  const live = liveOf(scene);
  if (!live || live.dead || !live.runsAttempted) return NEVER;
  return (share - live.runners[0].progress) * 2.5;
};

const beat = (i) => ({
  input: () => "bowl",
  due: (scene) => (scene.cur?.beats ? scene.cur.beats[i].at - scene.cur.tRun : NEVER),
  done: (scene) => scene.phase !== "runup" || scene.cur.beats[i].error !== null || !!scene.cur.beats[i].missed,
});
const letGo = {
  input: () => "bowl",
  due: (scene) => (scene.cur?.runup ? scene.cur.runup.dur - scene.cur.tRun : NEVER),
  done: (scene) => scene.phase !== "runup",
};

/** Each step's cues, in the order they come. */
const CUES = {
  hit: [step("attack", GAP.normal), lift(false), swing("attack")],
  side: [step("attack", GAP.normal), lift(false), swing("attack")],
  poke: [step("attack", GAP.poke), swing("attack")],
  big: [step("attack", GAP.full), swing("attack")],
  block: [swing("defend")],
  loft: [step("loft", GAP.full), lift(true), swing("loft")],
  forward: [stride("forward"), lift(false), swing("attack")],
  back: [stride("back"), lift(false), swing("attack")],
  run: [run],
  two: [run, { input: () => "again", due: (s) => underWay(s, 0.45), done: (s) => s.did("run", 2) }],
  sendBack: [run, { input: () => "sendBack", due: (s) => underWay(s, 0.15), done: (s) => s.did("run", 2) }],
  dive: [
    run,
    {
      input: () => "dive",
      due: (scene) => (liveOf(scene)?.runners.some((r) => canDive(liveOf(scene), r)) ? 0 : NEVER),
      done: (scene) => scene.did("dive"),
    },
  ],
  release: [letGo],
  rhythm: [beat(0), beat(1), letGo],
  catch: [
    {
      input: () => "catch",
      due: (scene) => {
        const live = liveOf(scene);
        if (live?.plan?.kind !== "catch") return NEVER;
        // Remembered: the plan's gone once it's caught, and the press is judged against it.
        scene.catchAt = live.plan.t;
        return live.plan.t - 0.03 - live.t;
      },
      done: (scene) => {
        const at = scene.cur?.play?.live.catchPressAt ?? null;
        return at !== null && Math.abs(at - (scene.catchAt ?? 0)) <= CATCH_ON_TIME;
      },
    },
  ],
  throw: [
    {
      input: () => "throw",
      due: (scene) => {
        const live = liveOf(scene);
        if (!live || live.dead || live.ball.held < 0 || live.ball.throwing || live.ball.atEnd !== null) return NEVER;
        return 0;
      },
      done: (scene) => scene.did("throwCall"),
    },
  ],
};

/** The cue the player is on: { input, due }, or null when there's nothing (more) to do this ball. */
export function cueNow(scene, step) {
  if (!scene.cur || (scene.phase !== "runup" && scene.phase !== "flight")) return null;
  const cue = (CUES[step.id] ?? []).find((c) => !c.done(scene));
  return cue ? { input: cue.input(), due: cue.due(scene) } : null;
}

/**
 * While play's held for the player, a slip isn't kept: the wrong way with the feet starts over, and a push after a
 * wait isn't read as a flick (which would make every held shot a power shot).
 */
export function forgive(scene, cue) {
  const cur = scene.cur;
  if (scene.human !== "bat" || !cur || cur.shot) return;
  if (["up", "down", "step"].includes(cue.input)) Object.assign(cur, { feet: null, loadedAt: null });
  if (cur.stickSwing) cur.stickSwing.lastBack = undefined;
}

// --- The warm-up: every control tried once, before a ball is bowled. ---

const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const TRIES = {
  feet: () => ARROWS.some((k) => keys.down(k)),
  pull: () => secondStick().y > 0.5,
  push: () => secondStick().y < -0.5,
};
/** STEP AND SWING, the right stick does two of the buttons' jobs. */
const PUSHES = { attack: TRIES.push, defend: TRIES.pull };
for (const [code, button] of Object.entries(BAT_BUTTONS))
  TRIES[button] = () => keys.pressed(code) || (stepSwing() && !!PUSHES[button]?.());

/** What there is to try. */
export const warmUp = () => (batWithStick() ? ["feet", "pull", "push"] : ["feet", "attack", "defend", "loft"]);
/** Those being tried this frame. */
export const trying = () => warmUp().filter((name) => TRIES[name]());
