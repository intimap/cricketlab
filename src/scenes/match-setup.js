import { selectedWicketSide, updateBowlingSide } from "./bowling-side.js";
import { keys, mouse } from "../engine/input.js";
import { EFFORTS } from "../sim/delivery.js";
import { PRESET_ORDER, clampFieldPosition } from "../sim/field.js";
import { tapped } from "../engine/taps.js";
import { dragAim, updateFan } from "./bowling-controls.js";
import { projectWide, unprojectWide } from "../render/camera.js";
import * as input from "./match-input.js";
import { act } from "./player-actions.js";
import { touchScreen } from "../render/text-styles.js";
import { facedUp } from "./new-player.js";
import { updateDeclareKey } from "./match-test.js";
import { inLane, quickNets } from "./nets-flow.js";

/**
 * Between balls in the match scene: the keys there (sim an over, view the field), the bowling setup
 * (delivery, effort, field), choosing a bowler and dragging fielders about. Each takes the scene
 * (scenes/match.js), whose methods of the same names call these.
 */

/** Keys available between balls: simulate, look at the field, or (a Test) declare. */
export function betweenBalls(scene) {
  // Practice has no overs to sim.
  if (!scene.nets && keys.pressed("KeyO")) {
    act(scene, { type: "simulate", overs: 1 });
    return true;
  }
  if (!scene.nets && keys.pressed("KeyP")) {
    act(scene, { type: "simulate", overs: 5 });
    return true;
  }
  // A Test: L plays on to the next interval; C (twice) declares.
  if (scene.match.clock && keys.pressed("KeyL")) {
    act(scene, { type: "simulate", overs: "break" });
    return true;
  }
  if (updateDeclareKey(scene)) return true;
  // (There's no field in the nets.)
  if (keys.pressed("KeyV") && !inLane(scene)) {
    scene.setPhase("fieldEdit");
    scene.view = "wide";
    return true;
  }
  return false;
}

export function updateReady(scene) {
  if (scene.betweenBalls()) return;
  // (In the nets a quick press counts: you're there for the next ball.)
  if ((scene.phaseT > 0.25 || quickNets(scene)) && keys.pressed("Space")) {
    facedUp(scene);
    scene.setPhase("runup");
  }
}

export function updateSetup(scene) {
  if (updateFan(scene) || scene.betweenBalls()) return;
  dragAim(scene);
  const skills = scene.inn.bowler.p.bowl;
  input.aimTarget(scene);
  updateBowlingSide(scene);
  for (let i = 0; i < skills.repertoire.length; i++) {
    if (keys.pressed(`Digit${i + 1}`)) act(scene, { type: "delivery", delivery: skills.repertoire[i] });
  }
  if (keys.pressed("KeyE")) act(scene, { type: "effort", effort: EFFORTS[(EFFORTS.indexOf(scene.effort) + 1) % 3] });
  if (keys.pressed("KeyF") && !inLane(scene)) scene.cyclePreset();
  if (keys.pressed("KeyN") && scene.inn.newBallAvailable) act(scene, { type: "newBall" });
  if (keys.pressed("Enter") && scene.advice) act(scene, { type: "takeAdvice", plan: scene.advice.intent });
  if (keys.pressed("Space")) {
    const plan = {
      type: scene.deliveryType,
      line: scene.target.line,
      length: scene.target.length,
      effort: scene.effort,
      wicketSide: selectedWicketSide(scene),
    };
    act(scene, { type: "bowl", plan });
  }
}

/** The next field setting in the cycle. */
export function cyclePreset(scene) {
  const i = PRESET_ORDER.indexOf(scene.inn.preset);
  act(scene, { type: "field", preset: PRESET_ORDER[(i + 1) % PRESET_ORDER.length] });
}

export function updateChooseBowler(scene) {
  const inn = scene.inn;
  const count = inn.bowl.length;
  if (keys.pressed("ArrowUp")) scene.selBowler = (scene.selBowler + count - 1) % count;
  if (keys.pressed("ArrowDown")) scene.selBowler = (scene.selBowler + 1) % count;
  for (let i = 0; i < count; i++) {
    if (keys.pressed(`Digit${i + 1}`)) scene.selBowler = i;
  }
  // A tap picks him out; another on him gives him the ball.
  const tap = tapped()?.bowler;
  const again = tap !== undefined && tap === scene.selBowler && scene.phaseT > 0.3;
  if (tap !== undefined) scene.selBowler = tap;
  if ((keys.pressed("Enter") || keys.pressed("Space") || again) && inn.canBowl(scene.selBowler))
    act(scene, { type: "chooseBowler", bowler: scene.selBowler });
}

export function updateFieldEdit(scene) {
  const inn = scene.inn;
  if (keys.pressed("KeyF") && scene.human === "bowl") scene.cyclePreset();
  const tap = tapped();
  if (tap?.preset) act(scene, { type: "field", preset: tap.preset });
  if (scene.human === "bowl") {
    if (mouse.pressed && !tap) {
      // Grab the nearest fielder: within 12px of a mouse, and more of a thumb.
      let nearest = -1;
      let best = touchScreen() ? 26 : 12;
      inn.placements.forEach((place, i) => {
        const p = projectWide(place.pos.x, 0, place.pos.z);
        const dist = Math.hypot(p.x - mouse.x, p.y - 4 - mouse.y);
        if (dist < best) {
          best = dist;
          nearest = i;
        }
      });
      scene.dragIdx = nearest;
    }
    if (mouse.down && scene.dragIdx >= 0) {
      act(scene, { type: "placeFielder", idx: scene.dragIdx, pos: clampFieldPosition(unprojectWide(mouse.x, mouse.y)) });
    }
    if (mouse.released) scene.dragIdx = -1;
  }
  if (keys.pressed("KeyV") || keys.pressed("Enter") || keys.pressed("Escape")) {
    scene.view = scene.cam === "wide" ? "wide" : "close";
    scene.setPhase(scene.human === "bowl" ? "setup" : "ready");
  }
}
