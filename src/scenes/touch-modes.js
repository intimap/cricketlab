import { batWithStick } from "./bat-stick.js";
import { stepSwing } from "./step-swing.js";

/**
 * What a touch screen's glass does at this moment of a match (engine/touch.js draws and reads it):
 *   "bat", "batStick", "batStep"  batting: the feet's stick on the left, the bat on the right; a tap elsewhere is GO
 *   "batRun"                      once it's hit: the feet's stick calls the runs
 *   "bowlRun"                     bowling, he's running in: tap the right half, lean on the left for aftertouch
 *   "tap"                         a tap anywhere carries on (or takes the catch)
 *   "look"                        only what's drawn on the picture takes a tap (render/chips.js)
 *   "root"                        the same, with no MENU: DONE is the way out
 *   "menu"                        paused
 */
export function touchModeOf(scene) {
  const { phase, human } = scene;
  if (phase === "pause") return "menu";
  if (phase === "fieldEdit") return "root";
  if (LOOK.has(phase)) return "look";
  if (human === "bowl") {
    if (phase === "setup") return "look";
    return phase === "runup" && !scene.fed ? "bowlRun" : "tap";
  }
  if (!AT_THE_CREASE.has(phase)) return "tap";
  if (scene.cur?.contactDone) return "batRun";
  return stepSwing() ? "batStep" : batWithStick() ? "batStick" : "bat";
}

/** Drawn buttons, or a finger dragging the picture about. */
const LOOK = new Set(["chooseBowler", "decision", "inningsEnd", "replay", "review", "walkout"]);
const AT_THE_CREASE = new Set(["ready", "runup", "flight"]);
