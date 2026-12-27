import { load, save } from "../engine/storage.js";
import { bigBallLine } from "./big-ball.js";
import { assistOf } from "./assists.js";
import { inputOf } from "./lesson-words.js";

/**
 * Two things a match tells a newcomer who never did the lessons: how to face up, and, on EASY, why that ball beat them
 * or got them out, in plain words. render/hint-line.js draws them.
 */

/** Balls faced on this device before the prompt stops coming straight up; then only for somebody sitting idle (s). */
const NEW_FOR = 6;
const PROMPT_AFTER = { new: 0.8, idle: 6 };
/** Seconds the reason stays up. */
const WHY_FOR = 4.5;

let faced = null;
const facedSoFar = () => (faced ??= load("ballsFaced", 0));

/** Called as the player faces up. */
export function facedUp(scene) {
  if (scene.human !== "bat" || scene.nets || scene.lesson || facedSoFar() >= NEW_FOR) return;
  faced = facedSoFar() + 1;
  save("ballsFaced", faced);
}

/** "TAP THE PICTURE WHEN READY", or null. */
export function facePrompt(scene) {
  if (scene.phase !== "ready" || scene.human !== "bat" || scene.nets || scene.lesson) return null;
  const after = facedSoFar() < NEW_FOR ? PROMPT_AFTER.new : PROMPT_AFTER.idle;
  return scene.phaseT >= after ? `${inputOf("go").say} WHEN READY` : null;
}

/** Turned this much (m/s sideways off the pitch) it's the turn that beat him; under STRAIGHT, that there wasn't any. */
const TURNED = 0.8;
const STRAIGHT = 0.3;

/** What the ball did off the pitch that he'd not have looked for, or "". Said only when his timing was right. */
function didWhat(d) {
  if (!d) return "";
  if (d.bounceNote) return d.bounceNote === "low" ? "IT KEPT LOW" : "IT JUMPED";
  if (d.cracked) return "IT HIT A CRACK";
  if (Math.abs(d.spinKick ?? 0) > TURNED) return "IT TURNED";
  return Math.abs(d.expectedSpinKick ?? 0) > TURNED && Math.abs(d.spinKick) < STRAIGHT ? "IT WENT STRAIGHT ON" : "";
}

/** What went wrong with the player's last ball, in a line; null if nothing did. `swung`: have they played a shot yet? */
export function whyOf(rec, shot, swung, d = null) {
  const how = rec.wicket?.how;
  const left = !shot || shot.type === "leave";
  const timing = rec.timing ?? 0;
  const when = timing < -1 ? "TOO EARLY" : timing > 1 ? "TOO LATE" : "";
  const did = didWhat(d);
  if (how === "bowled") return left ? "BOWLED: NO SHOT PLAYED" : `BOWLED${when || did ? `: ${when || did}` : ""}`;
  if (how === "lbw") return left ? "LBW: NO SHOT PLAYED" : `LBW: ${when || did || "HIT YOUR PADS"}`;
  if (how === "caught") return rec.wicket.caughtBehind ? "CAUGHT: OFF THE EDGE" : "CAUGHT: HIT IN THE AIR";
  if (how === "stumped") return shot?.feet?.stride === "down" ? "STUMPED: TOO FAR FORWARD" : "STUMPED: PULLED OUT OF YOUR GROUND";
  if (how === "runout") return "RUN OUT: THROW GOT THERE FIRST";
  if (left) return swung || rec.extra?.type === "wd" ? null : "NO SHOT";
  return rec.contact === "none" && rec.beatBat ? (when || did ? `MISSED: ${when || did}` : "MISSED") : null;
}

/** The ball's done: keep the reason for the screen. */
export function noteWhy(scene, rec) {
  if (scene.human !== "bat" || scene.nets || scene.lesson || !assistOf(scene).why) return;
  const shot = scene.cur.shot;
  if (shot && shot.type !== "leave") scene.swung = true;
  const text = whyOf(rec, shot, scene.swung, scene.cur.delivery);
  scene.why = text ? { text, until: scene.now + WHY_FOR, out: !!rec.wicket } : null;
}

/** The line to show just now: { text, tone: "do" | "out" | "miss", x? }, or null. A big ball's comes first. */
export function hintLineOf(scene) {
  const big = bigBallLine(scene);
  if (big) return { text: big, tone: "do" };
  const prompt = facePrompt(scene);
  if (prompt) return { text: prompt, tone: "do" };
  const { why } = scene;
  if (!why || scene.now > why.until || !["after", "return", "ready", "replay"].includes(scene.phase)) return null;
  return { text: why.text, tone: why.out ? "out" : "miss" };
}
