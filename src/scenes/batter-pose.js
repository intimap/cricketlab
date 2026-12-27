import { clamp, easeIn, easeOut } from "../math.js";
import { CREASE } from "../sim/geometry.js";
import { crossingAtZ } from "../sim/delivery.js";
import { SWING_TIME, NORMAL_CHARGE, CONTACT_Z_BACK, backFootShot, driveBearing } from "../sim/batting.js";
import { feetOf, strideTime, STRIDES, PLAYER_ACROSS } from "../sim/feet.js";
import { projectFromStriker } from "../render/camera.js";
import { BATTER_POSES, lerpPose, reachPose } from "../render/batter/batter-rig.js";
import { BATTER_CLIPS, sampleGameBatterMotion } from "../render/batter/batter-motion-all.js";
import { HARD_HIT, rigStroke } from "./batter-stroke.js";
import { linedUp } from "./batter-line.js";
import { triggered } from "./batter-trigger.js";
import { strokeTimeline, smooth } from "./batter-blend.js";
import { swingFrom } from "../sim/step-swing.js";
export { rigStroke } from "./batter-stroke.js";

/**
 * The striker's pose at any moment of a ball: stance, trigger, backlift, swing, defence or leave, on the
 * old poses or (for the strokes it has) the newer rig. match-view.js places, aligns and draws him.
 */

const FOLLOW_THROUGH_TIME = 0.15;
/** With no shot chosen, the striker starts lifting the bat out of the way this long before the ball arrives. */
export const LEAVE_LIFT = 0.22;
/** Where the striker stands across the crease (just leg side of middle). */
export const STRIKER_X = -0.14;

/** How long (s) he goes round his little habits in the stance, and how quick a tap of the bat is. */
const HABITS = 5.6;
const TAP = 0.3;
const bumpAt = (t, at, long) => (t > at && t < at + long ? Math.sin((Math.PI * (t - at)) / long) ** 2 : 0);

/**
 * Waiting in his stance at `now` (s), `much` of the way (0..1): sinking into his knees and rocking from foot to foot,
 * two taps of the bat, then the front foot lifted and set again. It dies away as the ball's bowled, so he's still for it.
 */
export function waitingPose(now, much = 1) {
  const { stance } = BATTER_POSES;
  if (much <= 0) return stance;
  const t = ((now % HABITS) + HABITS) % HABITS;
  const tap = (bumpAt(t, 0.5, TAP) + bumpAt(t, 0.95, TAP)) * much;
  const rock = Math.sin((2 * Math.PI * t) / (HABITS / 2)) * much;
  return {
    ...stance,
    angle: stance.angle + 14 * tap,
    py: stance.py - 1.5 * tap,
    lean: stance.lean + 0.7 * rock,
    drop: (0.8 + 0.8 * Math.sin((2 * Math.PI * t) / (HABITS / 4))) * much,
    frontLift: 2.2 * bumpAt(t, 3.4, 0.45) * much,
  };
}

/** Stance before the ball: his habits, his own trigger movement as the bowler delivers, then his stride. */
export function readyPose(scene, cur, t) {
  const moved = cur ? triggered(scene, t, waitingPose) : null;
  if (!moved) return waitingPose(scene.now);
  const { pose, blendIn } = moved;
  const { feet, made } = strideMade(scene, cur, t);
  const stood = made > 0 ? lerpPose(pose, { ...pose, ...PRESS[feet.stride] }, easeOut(made)) : pose;
  const { frontLift, backLift } = footLifts(feet?.stride, made, acrossStep(scene, cur, t));
  return { ...stood, blendIn, frontLift: Math.max(frontLift, moved.frontLift), backLift: Math.max(backLift, moved.backLift) };
}

/** How high (rig units, about 2 cm each) a foot comes off the ground in a stride, and in a step across. */
const STRIDE_LIFT = 4;
const ACROSS_LIFT = 2.5;
const arc = (k) => Math.sin(Math.PI * clamp(k));

/**
 * The feet off the ground as he moves: the striding foot through a stride (the front foot forward, the back
 * foot back), and a step across as a shuffle, the foot on the side he's going first and the other after it.
 */
function footLifts(stride, made, across) {
  let frontLift = 0;
  let backLift = 0;
  if (made > 0 && made < 1) {
    if (stride === "back") backLift = STRIDE_LIFT * arc(made);
    else frontLift = STRIDE_LIFT * arc(made);
  }
  if (across) {
    const first = ACROSS_LIFT * arc(across.k * 2);
    const second = ACROSS_LIFT * arc(across.k * 2 - 1);
    // Towards the off side the front foot leads; away to leg, the back foot.
    frontLift = Math.max(frontLift, across.dir > 0 ? first : second);
    backLift = Math.max(backLift, across.dir > 0 ? second : first);
  }
  return { frontLift, backLift };
}

/**
 * The stride drawn as he makes it: forward, the front foot out and his weight going onto it; back, the back
 * foot back and across. A charge goes further, and carries him down the pitch (chargeOf).
 */
const PRESS = {
  forward: { step: 2.2, lean: 4 },
  down: { step: 2.6, lean: 5 },
  back: { back: 2, lean: -1 },
};
/** How far down the pitch (m) a charge takes him from his crease, all the way there. */
const CHARGE = STRIDES.down.z - STRIDES.forward.z;

/** This ball's feet as drawn: the player's as he sets them, then the shot's (the computer's from release). */
function feetDrawn(scene, cur) {
  // STEP AND SWING on EASY: the feet that go to the length for him, from when he stepped.
  if (cur?.feetShown) return cur.feetShown;
  if (cur?.shot?.feet) return cur.shot.feet;
  return scene.human === "bat" ? (cur?.feet ?? null) : null;
}

/** His feet and how much of the stride he's made by ball time t (0..1), from when he set off. */
export function strideMade(scene, cur, t) {
  const feet = feetDrawn(scene, cur);
  if (!feet || feet.stride === "crease" || !PRESS[feet.stride] || !cur.delivery) return { feet, made: 0 };
  const time = strideTime(feet.stride, scene.inn.bat[scene.inn.striker].p.bat.footwork);
  // Made in good time (no set-off recorded): he gets there a moment before the ball.
  const from = feet.from ?? scene.arrival(cur.shot?.type ?? "drive", cur.shot?.foot, feet) - time - 0.1;
  return { feet, made: clamp((t - from) / time) };
}

/** How far down the pitch (m) his charge has taken him by ball time t. */
export function chargeOf(scene, cur, t) {
  const { feet, made } = strideMade(scene, cur, t);
  return feet?.stride === "down" ? CHARGE * made : 0;
}

/** Follow-through for the shot being played, chosen by where the ball went (or was meant to go). */
export function finishPose(cur, type) {
  const contact = cur.play?.res.contact;
  if (type === "ramp") return BATTER_POSES.rampEnd;
  if (type === "sweep") return BATTER_POSES.sweepEnd;
  if (type === "reverseSweep") return BATTER_POSES.reverseSweepEnd;
  const bearing =
    contact?.kind === "middle" ? (Math.atan2(contact.exit.x, contact.exit.z) * 180) / Math.PI : driveBearing(cur.lineAtBat);
  if (type === "cutpull") {
    const at = crossingAtZ(cur.delivery.samples, CONTACT_Z_BACK);
    const back = backFootShot(at?.x ?? cur.lineAtBat, at?.y ?? 0);
    if (back === "cut" || back === "upperCut")
      return contact?.shotName === "late cut" ? BATTER_POSES.lateCutEnd : BATTER_POSES.cutEnd;
    if (back === "punch") return bearing > 25 ? BATTER_POSES.coverDriveEnd : BATTER_POSES.straightDriveEnd;
    if (back === "glance") return BATTER_POSES.clipEnd;
    return (at?.y ?? 0) > 1.35 ? BATTER_POSES.hookEnd : BATTER_POSES.pullEnd;
  }
  if (type === "loft") return bearing < -35 ? BATTER_POSES.slogEnd : BATTER_POSES.loftEnd;
  if (bearing < -60) return BATTER_POSES.clipEnd;
  if (bearing < -15) return BATTER_POSES.onDriveEnd;
  if (bearing > 25) return BATTER_POSES.coverDriveEnd;
  return BATTER_POSES.straightDriveEnd;
}

/** STEP AND SWING (scenes/step-swing.js): when the player committed the shot (or let it go), Infinity till he has. */
const committedAt = (cur) => (cur.shot ? (cur.swingAt ?? cur.defendAt ?? cur.leftAt ?? Infinity) : Infinity);
/**
 * There, the bat's only lifted out of the way once it's too late to swing (s before the ball's there): it stays down
 * for the step that would take it back.
 */
const LATE_LIFT = 0.11;

/**
 * STEP AND SWING, how he is till he swings: the bat going back from the step, higher the longer it's had, and held
 * there. All from ball time t. With no step, he lets it go in the end.
 */
function heldPose(scene, cur, t, fromBowler) {
  const ready = readyPose(scene, cur, t);
  const lateFrom = scene.arrival("drive") - LATE_LIFT;
  if (!(cur.loadedAt <= Math.min(t, lateFrom))) return t > lateFrom ? lateLift(scene, cur, t, fromBowler) : ready;
  const { size } = swingFrom(Math.min(t, committedAt(cur)) - cur.loadedAt);
  return lerpPose(ready, lerpPose(BATTER_POSES.lift0, BATTER_POSES.lift1, size), smooth(clamp(size * 1.6)));
}
/** How long the shot takes to fade in from the bat held back: a swing's quick, a block or a leave takes its time (s). */
const HELD_FADE = 0.1;
const LET_GO_FADE = 0.2;

/** Any shot after a step comes from where the bat was held. */
function fromHeld(scene, cur, stroke, pose, t, reach, fromBowler) {
  const since = t - committedAt(cur);
  const fade = Number.isFinite(cur.swingAt) && cur.swingType ? HELD_FADE : LET_GO_FADE;
  if (since >= fade) return pose;
  const held = heldPose(scene, cur, t, fromBowler);
  if (since <= 0) return held;
  // The bat goes round one way from there: the short way as the shot starts, and on that way however far it swings.
  const start = stroke ? rigPose(scene, cur, stroke, committedAt(cur), reach, fromBowler).angle : pose.angle;
  const fromTurn = ((((held.angle - start + 180) % 360) + 360) % 360) - 180 + (start - pose.angle);
  return { ...pose, from: held, fromK: smooth(1 - since / fade), fromTurn };
}

/** The bat lifted out of the way, too late to play it. */
function lateLift(scene, cur, t, fromBowler) {
  const contactAt = scene.arrival("drive");
  const wait = { name: "leave", type: "leave", contactAt, window: LATE_LIFT, frontFoot: false };
  return clipPose(wait, t, 0, readyPose(scene, cur, contactAt - LATE_LIFT), fromBowler);
}

/** The striker on the new rig for `stroke` at scene time t, eased in from the old ready pose and out to the old stance. */
function rigPose(scene, cur, stroke, t, reach, fromBowler) {
  const start = stroke.contactAt - stroke.window;
  const from = startPose(scene, cur, stroke, start, t, fromBowler);
  const pose = clipPose({ ...stroke, checked: checkedSwing(cur), admire: admires(cur) }, t, reach, from, fromBowler);
  // Swung from the stick, the bat was already up as it started down: the stroke fades in from there.
  const since = t - cur.swingAt;
  if (!(cur.stickLift > 0) || stroke.type === "leave" || stroke.type === "defend" || !(since < STICK_FADE)) return pose;
  const k = 1 - Math.max(0, since) / STICK_FADE;
  return { ...pose, from: stickPose(readyPose(scene, cur, t), cur), fromK: k * k * (3 - 2 * k) };
}

/** STEP AND SWING: a small swing's follow-through is held up short: how much of the clip's after contact he plays (s). */
const checkedSwing = (cur) => (cur.stepped ? 0.05 + 1.3 * swingFrom(cur.stepped.gap).size ** 2 : Infinity);
/** Time after contact, slowing to a stop at `most`. */
const heldShort = (rel, most) => (rel > 0 && most < 1.2 ? most * (1 - Math.exp(-rel / most)) : rel);

/** Middled over the top, he stays as he finished and watches it go this much longer (s). */
const ADMIRE = 1.8;
export const admires = (cur) =>
  cur.shot?.type === "loft" && cur.shot.charge > HARD_HIT && cur.play?.res.contact?.kind === "middle" ? ADMIRE : 0;
/** Time after contact with that wait in it, where the clip holds still. */
export function lingering({ name, admire = 0 }, rel) {
  const hold = admire && BATTER_CLIPS[name].frames.find((f) => f.phase === "Hold")?.time;
  return !hold || rel <= hold ? rel : Math.max(hold, rel - admire);
}

/** A stroke's clip at scene time t, eased in from `from` and out to the stance, reaching for the ball. */
function clipPose(stroke, t, reach, from, fromBowler) {
  const view = fromBowler ? "bowler" : "batter";
  // Reaching towards the line of the ball, as the old strokes do: in through contact, then let go.
  const sample = (rel) => {
    const motion = sampleGameBatterMotion(stroke.name, heldShort(rel, stroke.checked ?? Infinity), {
      view,
      windowBeforeContact: stroke.window,
    });
    const reachNow =
      (stroke.type === "leave" ? 0 : reach) * (rel < 0 ? clamp((rel + stroke.window) / stroke.window) : clamp(1 - rel / 0.2));
    return reachPose(motion, reachNow, stroke.frontFoot);
  };
  return strokeTimeline(stroke.name, lingering(stroke, t - stroke.contactAt), stroke.window, from, sample);
}

/** How long a stroke swung from the stick takes to fade in from the bat held up (s). */
const STICK_FADE = 0.1;

/** The bat on a stick (scenes/bat-stick.js): the backlift follows the thumb, part way or right up. */
function stickPose(ready, cur) {
  const high = clamp(((cur.stickDepth ?? 0) - 0.3) / 0.6);
  return lerpPose(ready, lerpPose(BATTER_POSES.lift0, BATTER_POSES.lift1, high), cur.stickLift);
}

/**
 * The pose a stroke eases in from. Waiting for the player's shot, the striker starts lifting his bat out of the
 * way (the leave, rigStroke with no shot); a stroke chosen after that fades in from the lift rather than from his
 * stance, so the bat doesn't drop and come up again (very plain in the slow-motion replay).
 */
function startPose(scene, cur, stroke, start, t, fromBowler) {
  const ready = readyPose(scene, cur, start);
  // (Held up on the stick, the lift out of the way never showed: rigStroke.)
  if (scene.human !== "bat" || stroke.type === "leave" || cur.stickLift > 0) return ready;
  const wait = { name: "leave", type: "leave", contactAt: scene.arrival("drive"), window: LEAVE_LIFT, frontFoot: false };
  if (start <= wait.contactAt - wait.window) return ready;
  // The lift as it carries on (at t), so the stroke fades in from a moving bat rather than one stopped dead.
  return rigPose(scene, cur, wait, t, 0, fromBowler);
}

/** Where the striker is drawn from the batter's end (screen x). */
export const STRIKER_SCREEN_X = 300;

/**
 * How far (m) the striker has shuffled across his crease: as the player moves him, or (for the
 * computer) easing over to where he's decided to go once the ball is bowled.
 */
export function footworkOf(scene, cur, t) {
  if (!cur) return 0;
  if (scene.human !== "bat") return (cur.shot?.footwork ?? 0) * clamp(t / AI_ACROSS_TIME);
  // The player's move is made in an instant; it's drawn as a step that takes a moment (the picture only).
  const target = cur.shot?.footwork ?? cur.footwork ?? 0;
  const dt = Math.max(0, Math.min(0.1, scene.now - (cur.acrossAt ?? scene.now)));
  cur.acrossAt = scene.now;
  const shown = cur.acrossShown ?? 0;
  if (shown === target) cur.acrossFrom = shown;
  const most = (PLAYER_ACROSS.off / ACROSS_STEP_TIME) * dt;
  cur.acrossShown = shown + clamp(target - shown, -most, most);
  return cur.acrossShown;
}

/** How long (s) a full step across is drawn over, and the computer's batters take to shuffle across. */
const ACROSS_STEP_TIME = 0.28;
const AI_ACROSS_TIME = 0.3;

/** The step across under way, if one is: { k (0..1 through it), dir (+1 to the off side, -1 to leg) }, or null. */
export function acrossStep(scene, cur, t) {
  if (!cur) return null;
  if (scene.human !== "bat") {
    const to = cur.shot?.footwork ?? 0;
    return to && t > 0 && t < AI_ACROSS_TIME ? { k: t / AI_ACROSS_TIME, dir: Math.sign(to) } : null;
  }
  const target = cur.shot?.footwork ?? cur.footwork ?? 0;
  const shown = cur.acrossShown ?? 0;
  const from = cur.acrossFrom ?? 0;
  if (shown === target || target === from) return null;
  return { k: clamp((shown - from) / (target - from)), dir: Math.sign(target - from) };
}

/** Screen pixels the striker has moved from his guard, from the batter's end. */
export const footworkPixels = (moved) =>
  projectFromStriker(STRIKER_X + moved, 0, CREASE).x - projectFromStriker(STRIKER_X, 0, CREASE).x;

/**
 * The striker's stroke at scene time t, before any reaction to how the ball came off: { pose, rig,
 * shotDoneAt } (rig: drawn on the new rig; shotDoneAt: when an old-pose shot has finished).
 */
export function strikerStroke(scene, cur, t, fromBowler) {
  const ready = readyPose(scene, cur, t);
  let pose = ready;
  const arrive = cur.delivery ? scene.arrival(cur.swingType ?? cur.shot?.type ?? "drive", cur.shot?.foot, cur.shot?.feet) : 0.6;
  // Reach towards the line of the ball, from wherever his feet are.
  const stand = STRIKER_SCREEN_X + footworkPixels(footworkOf(scene, cur, t));
  const reach = clamp((projectFromStriker(cur.lineAtBat, 0, 1.9).x - (stand + 12)) * 0.8, -8, 26);
  let shotDoneAt = null;
  if (cur.swingAt !== null && t >= cur.swingAt && cur.swingType) {
    const type = cur.swingType;
    const top = lerpPose(BATTER_POSES.lift0, BATTER_POSES.lift1, cur.shot?.charge ?? 0.5);
    const contact =
      {
        cutpull: BATTER_POSES.contactBack,
        ramp: BATTER_POSES.rampContact,
        sweep: BATTER_POSES.sweepContact,
        reverseSweep: BATTER_POSES.reverseSweepContact,
      }[type] ?? BATTER_POSES.contactFront;
    const k = (t - cur.swingAt) / SWING_TIME[type];
    if (k < 1) pose = lerpPose(top, contact, easeIn(k));
    else pose = lerpPose(contact, finishPose(cur, type), easeOut((t - cur.swingAt - SWING_TIME[type]) / FOLLOW_THROUGH_TIME));
    if (k > 0.3 && k < 1.6) pose = reachPose(pose, reach * Math.min(1, k) * (1.6 - k), type !== "cutpull");
    shotDoneAt = cur.swingAt + SWING_TIME[type] + FOLLOW_THROUGH_TIME;
  } else if (cur.swingType && cur.swingAt !== null && t >= cur.backliftAt) {
    const charge = cur.shot?.charge ?? NORMAL_CHARGE;
    pose = lerpPose(
      ready,
      lerpPose(BATTER_POSES.lift0, BATTER_POSES.lift1, charge),
      easeOut((t - cur.backliftAt) / Math.max(0.01, cur.swingAt - cur.backliftAt)),
    );
  } else if (cur.defendAt !== null && t >= cur.defendAt) {
    const back = feetOf(cur.shot ?? { type: "defend" }, cur.delivery?.pitchedAt?.z ?? 5).stride === "back";
    const block = back ? BATTER_POSES.defendBack : BATTER_POSES.defendFront;
    pose = lerpPose(ready, block, easeOut((t - cur.defendAt) / 0.09));
    pose = reachPose(pose, reach * clamp((t - cur.defendAt) / 0.15), !back);
    shotDoneAt = cur.defendAt + 0.3;
  } else if (cur.leaveAt !== null && t >= cur.leaveAt) {
    pose = lerpPose(ready, BATTER_POSES.leave, (t - cur.leaveAt) / 0.18);
  } else if (!cur.shot && cur.stickLift > 0) {
    pose = stickPose(ready, cur);
  } else if (scene.human === "bat" && cur.delivery && !cur.shot && t > arrive - LEAVE_LIFT) {
    // No shot chosen yet: start lifting the bat out of the way.
    pose = lerpPose(ready, BATTER_POSES.leave, (t - (arrive - LEAVE_LIFT)) / 0.18);
  }

  // Named strokes use the current rig; the old poses remain available for fallback states.
  const stroke = rigStroke(scene, cur);
  const rig = !!stroke && t >= stroke.contactAt - stroke.window;
  if (rig) pose = rigPose(scene, cur, stroke, t, reach, fromBowler);
  if (cur.stepping) pose = fromHeld(scene, cur, rig ? stroke : null, pose, t, reach, fromBowler);
  return { pose: { ...pose, ...linedUp(scene, cur, t) }, rig, shotDoneAt };
}
