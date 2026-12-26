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

/** "TAP THE PICTURE TO FACE THE BALL", or null. */
export function facePrompt(scene) {
  if (scene.phase !== "ready" || scene.human !== "bat" || scene.nets || scene.lesson) return null;
  const after = facedSoFar() < NEW_FOR ? PROMPT_AFTER.new : PROMPT_AFTER.idle;
  return scene.phaseT >= after ? `${inputOf("go").say} TO FACE THE BALL` : null;
}

/** What went wrong with the player's last ball, in a line; null if nothing did. `swung`: have they played a shot yet? */
export function whyOf(rec, shot, swung) {
  const how = rec.wicket?.how;
  const left = !shot || shot.type === "leave";
  const timing = rec.timing ?? 0;
  const when = timing < -1 ? "TOO EARLY: WAIT A LITTLE LONGER." : timing > 1 ? "TOO LATE: GO A LITTLE SOONER." : "";
  if (how === "bowled")
    return left ? "BOWLED: IT HIT YOUR STUMPS. YOU DIDN'T PLAY A SHOT." : `BOWLED: IT HIT YOUR STUMPS. ${when}`.trim();
  if (how === "lbw")
    return left
      ? "LBW: IT WOULD HAVE HIT THE STUMPS, AND YOU DIDN'T PLAY A SHOT."
      : `LBW: IT HIT YOUR PADS IN FRONT OF THE STUMPS. ${when}`.trim();
  if (how === "caught")
    return rec.wicket.caughtBehind ? "CAUGHT: IT TOOK THE EDGE OF THE BAT." : "CAUGHT: YOU HIT IT IN THE AIR.";
  if (how === "stumped") return "STUMPED: YOU WENT TOO FAR FORWARD AND MISSED IT.";
  if (how === "runout") return "RUN OUT: THE THROW BEAT THE BATTER HOME.";
  if (left) return swung || rec.extra?.type === "wd" ? null : "YOU DIDN'T PLAY A SHOT. HAVE A GO AT THE NEXT ONE.";
  return rec.contact === "none" && rec.beatBat ? `MISSED IT. ${when || "WATCH IT ONTO THE BAT."}` : null;
}

/** The ball's done: keep the reason for the screen. */
export function noteWhy(scene, rec) {
  if (scene.human !== "bat" || scene.nets || scene.lesson || !assistOf(scene).why) return;
  const shot = scene.cur.shot;
  if (shot && shot.type !== "leave") scene.swung = true;
  const text = whyOf(rec, shot, scene.swung);
  scene.why = text ? { text, until: scene.now + WHY_FOR, out: !!rec.wicket } : null;
}

/** The line to show just now: { text, tone: "do" | "out" | "miss", x? }, or null. A big ball's comes first. */
export function hintLineOf(scene) {
  const big = bigBallLine(scene);
  if (big) return { text: big, tone: "do", x: scene.phase === "setup" ? 444 : undefined };
  const prompt = facePrompt(scene);
  if (prompt) return { text: prompt, tone: "do" };
  const { why } = scene;
  if (!why || scene.now > why.until || !["after", "return", "ready", "replay"].includes(scene.phase)) return null;
  return { text: why.text, tone: why.out ? "out" : "miss" };
}
