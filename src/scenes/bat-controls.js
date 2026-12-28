import { COLORS } from "../engine/screen.js";
import { keys } from "../engine/input.js";
import { clamp } from "../math.js";
import { strokeFor } from "../sim/strokes.js";
import { ballTimeAt } from "./press-time.js";
import { BIG } from "../sim/step-swing.js";
import { PLAYER_ACROSS, contactFor } from "../sim/feet.js";
import { assistOf } from "./assists.js";
import { act } from "./player-actions.js";
import { facingSpin, gapNow, loadUp, pushedShot, stepSwing } from "./step-swing.js";
import { batWithStick, stickShot } from "./bat-stick.js";

/**
 * The batter's controls (TODO.md, Batting): the arrows (a gamepad's stick or d-pad, the touch stick) are his
 * feet, four buttons what he does with the bat. Up is away from the camera, so forward from behind him and
 * back from behind the bowler; left and right as on screen.
 *
 * - Feet: push forward or back and he strides that way from then (a stride takes time: push late and he's
 *   caught part of the way), push again quickly forward to go down the pitch. Left or right takes him across
 *   the crease towards the off side or away to leg while held, and he stays there. Pushed through the
 *   bowler's run-up it's the trigger: he goes that way as the ball is let go. Nothing pushed, he stays on
 *   the crease.
 * - Buttons: A defend, S attack, W loft, D improvise. The feet and the ball make the stroke (sim/strokes.js).
 *   No button: he leaves it. How hard: with CONTROLS: STEP AND SWING, the time since he stepped
 *   (scenes/step-swing.js); with BUTTONS, Shift held for power, or tapped to arm it for this ball (tap again to disarm).
 *   With CONTROLS: STICK (or STICK PLUS, which aims), a gamepad's right stick or the touch screen's second
 *   stick does it all (scenes/bat-stick.js).
 *
 * What the feet set travels in the swing, defend or leave action that commits the shot.
 */

/** Button key → what it does with the bat. */
export const BAT_BUTTONS = Object.freeze({ KeyA: "defend", KeyS: "attack", KeyW: "loft", KeyD: "improvise" });
/** A second push forward this soon after the first (s) takes him down the pitch. */
const DOUBLE_PUSH = 0.3;
/** How fast he moves across his crease (m/s of ball time). */
const ACROSS_SPEED = 1.6;
/** EASY goes back to a ball pitched shorter than this (m from his stumps), as the computer's batters do. */
const EASY_BACK_FROM = { pace: 6.8, spin: 5.8 };
/** Shift let go within this long (s) is a tap: it arms (or disarms) power for the ball. */
const POWER_TAP = 0.25;

/** +1 when up on screen is forward for the batter (the camera behind him), -1 from behind the bowler. */
const upIsForward = (scene) => (scene.view === "close" && scene.closeEnd === "bowl" ? -1 : 1);

/** The stick: forward (+1) or back (-1), off side (+1) or leg side (-1), as the screen shows it. */
function stick(scene) {
  // (A push that was over before the frame was still a push.)
  const on = (code) => (keys.down(code) || keys.pressed(code) ? 1 : 0);
  const up = on("ArrowUp") - on("ArrowDown");
  const right = on("ArrowRight") - on("ArrowLeft");
  return { forward: up * upIsForward(scene), off: right * scene.screenTurn };
}

/** This ball's feet as the player has set them so far. */
export function feetSoFar(cur) {
  return (cur.feet ??= { stride: "crease", across: 0, from: null, pushedAt: null, letGo: false });
}

/** The feet to send with the shot: where he's going, how far across, and when he set off. */
export const feetToSend = (feet) => ({ stride: feet.stride, across: feet.across, from: feet.from });

/**
 * EASY's feet: to the length, in good time (forward to a pitched-up or good-length ball, back to a short
 * one), across the crease as the player took him.
 */
export function easyFeet(d, across, spinner = false) {
  const pitchZ = d.pitchedAt?.z ?? 0;
  return { stride: pitchZ > EASY_BACK_FROM[spinner ? "spin" : "pace"] ? "back" : "forward", across, from: null };
}

/** Shift: held, it's power for the shot; a quick tap arms or disarms it for the ball. */
function updatePower(scene) {
  const cur = scene.cur;
  const down = keys.down("ShiftLeft") || keys.down("ShiftRight");
  const now = scene.now;
  if (down && !cur.shiftDown) cur.shiftDown = now;
  if (!down && cur.shiftDown) {
    if (now - cur.shiftDown < POWER_TAP) {
      cur.powerArmed = !cur.powerArmed;
      scene.flash(cur.powerArmed ? "POWER ARMED" : "POWER OFF", cur.powerArmed ? COLORS.gold : COLORS.white);
    }
    cur.shiftDown = null;
  }
}

/** Whether this shot gets power: armed for the ball, or Shift held. */
const powered = (cur) => !!cur.powerArmed || !!cur.shiftDown;

/**
 * The feet, every frame he's waiting on the ball: through the run-up nothing moves (what's held is the
 * trigger); from release, the first push forward or back sets the stride going, a second quick one forward
 * takes him down the pitch, and left or right moves him across while held.
 */
export function updateFeet(scene) {
  if (scene.human !== "bat" || !scene.cur || scene.cur.shot) return;
  const cur = scene.cur;
  if (!stepSwing()) updatePower(scene);
  const feet = feetSoFar(cur);
  cur.footwork = feet.across;
  // The bat can go up on its stick while he runs in (nothing's played till the ball's let go).
  if (!cur.delivery && batWithStick()) stickShot(scene);
  if (!cur.delivery) return;
  const t = Math.max(0, scene.clock());
  const dt = Math.max(0, t - (cur.feetT ?? t));
  cur.feetT = t;
  const s = stick(scene);
  // When he was sent, which may have been part of a frame ago.
  const pushed = ballTimeAt(scene, Math.max(keys.since("ArrowUp"), keys.since("ArrowDown")));
  if (feet.from === null && s.forward !== 0) {
    feet.stride = s.forward > 0 ? "forward" : "back";
    feet.from = pushed;
    feet.pushedAt = pushed;
  } else if (feet.stride === "forward") {
    if (s.forward <= 0 || keys.pressed("ArrowUp") || keys.pressed("ArrowDown")) feet.letGo = true;
    if (s.forward > 0 && feet.letGo && pushed - feet.pushedAt < DOUBLE_PUSH) feet.stride = "down";
  }
  if (s.off !== 0) feet.across = clamp(feet.across + s.off * ACROSS_SPEED * dt, PLAYER_ACROSS.leg, PLAYER_ACROSS.off);
  cur.footwork = feet.across;
  cur.stepping = stepSwing();
  if (cur.stepping && (s.forward || s.off))
    loadUp(cur, s.forward ? pushed : ballTimeAt(scene, Math.max(keys.since("ArrowLeft"), keys.since("ArrowRight"))), !!s.forward);
  // On EASY his feet go to the length whichever way he was sent.
  if (Number.isFinite(cur.loadedAt) && assistOf(scene).feet === "auto")
    cur.feetShown = { ...easyFeet(cur.delivery, feet.across, facingSpin(scene)), from: cur.loadedAt };
}

/**
 * The buttons (or, with CONTROLS: STICK, the bat's stick: scenes/bat-stick.js) once the ball's on its way,
 * and the leave if no shot is played in time. The keyboard's buttons work whatever the setting.
 */
export function updateButtons(scene) {
  if (scene.human !== "bat" || !scene.cur || scene.cur.shot || !scene.cur.delivery) return;
  const cur = scene.cur;
  const t = scene.clock();
  const own = feetSoFar(cur);
  const feet = assistOf(scene).feet === "auto" ? easyFeet(cur.delivery, own.across, facingSpin(scene)) : feetToSend(own);
  const play = (button, power, at, side = null, lifted = false, aim = null) => {
    if (cur.stepping && feet.from === null && feet.stride !== "crease") cur.feetShown ??= { ...feet, from: t };
    // The ball where his feet will meet it picks the stroke too (a pull at one up around the waist).
    const footwork = scene.inn.bat?.[scene.inn.striker]?.p.bat.footwork;
    const ball = contactFor(cur.delivery, feet, footwork).at;
    const shot = strokeFor(button, feet, ball, power, side);
    if (shot.type === "defend") act(scene, { type: "defend", t: at, foot: shot.foot, feet, aim });
    else
      act(scene, {
        type: "swing",
        t: at,
        shot: shot.type,
        power,
        feet,
        variant: shot.variant ?? null,
        lifted,
        aim,
        gap: cur.stepped?.gap ?? null,
      });
  };
  /** Stepped, the bat's already back: it comes down from now, as hard as it's had time for. */
  const swing = (button, at, side = null) => {
    if (button === "defend") return play(button, false, at);
    cur.stepped = { gap: gapNow(scene, at), at: scene.now };
    return play(button, cur.stepped.gap > BIG, at, side, true);
  };
  for (const [code, button] of Object.entries(BAT_BUTTONS)) {
    if (!keys.pressed(code)) continue;
    const at = ballTimeAt(scene, keys.since(code));
    if (stepSwing()) return swing(button, at);
    return play(button, powered(cur), at);
  }
  const pushed = stepSwing() ? pushedShot(scene) : null;
  if (pushed) return swing(pushed.button, ballTimeAt(scene, pushed.share), pushed.side);
  if (batWithStick()) {
    const shot = stickShot(scene);
    // The bat's already up: it comes down from the moment the stick went forward.
    if (shot) return play(shot.button, shot.power, shot.t, shot.side, true, shot.aim);
  }
  if (t > scene.arrival("drive", null, feet) + 0.05) act(scene, { type: "leave", feet });
}
