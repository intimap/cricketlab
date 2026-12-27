import { playSound, sfx } from "../engine/audio.js";
import { bigBall, bigBallResult } from "../sim/big-ball.js";

/**
 * Making the most of a big ball (sim/big-ball.js): the crowd on their feet and clapping together while the bowler walks
 * back, a hush as he runs in, so nothing's in the way of timing it, and something said whatever comes of it.
 */

/** Seconds the crowd claps for, and between claps at first and once they've quickened. */
const CLAPS_FOR = 9;
const SLOW = 0.62;
const QUICK = 0.3;
/** Seconds the line's up before the ball, and that a dot is dwelt on after it. */
const LINE_FOR = 5;
export const DWELL = 2.6;

const waitingFor = (scene) => scene.phase === "ready" || scene.phase === "setup";

/** The next ball's coming up: is it a big one? */
export function setBigBall(scene) {
  scene.bigBall = null;
  if (scene.nets || scene.cfg.lesson) return;
  const big = bigBall(scene.inn, scene.match.moments, scene.hitSeen === scene.inn);
  if (!big) return;
  // The winning hit's moment comes once in a chase.
  if (big.kind === "winningHit") scene.hitSeen = scene.inn;
  scene.bigBall = { ...big, from: scene.now, clapAt: scene.now + 0.4, after: null };
}

/** Clapping along till he runs in. */
export function updateBigBall(scene) {
  const big = scene.bigBall;
  if (!big || !waitingFor(scene) || scene.now < big.clapAt) return;
  const gone = (scene.now - big.from) / CLAPS_FOR;
  if (gone > 1) return;
  big.clapAt = scene.now + SLOW + (QUICK - SLOW) * gone;
  // A few hundred pairs of hands, never quite together.
  const hands = Array.from({ length: 7 }, () => [0.05, 1100 + Math.random() * 1500, 1.2, 0.05, Math.random() * 0.05]);
  playSound({ bus: "crowd", bursts: hands });
}

/** He's off: quiet. */
export function hushForIt(scene) {
  if (scene.bigBall) sfx.hush();
}

/** The ball's in the book. */
export function bigBallDone(scene, rec) {
  // A chase that had its moment and took a few more balls still gets its last word.
  if (!scene.bigBall && scene.hitSeen === scene.inn && scene.inn.chaseWon) scene.bigBall = { kind: "winningHit" };
  const big = scene.bigBall;
  if (big) big.after = bigBallResult(big, rec, scene.inn);
  if (big?.kind === "hatTrick" && !rec.wicket && rec.legal && !rec.boundary) sfx.groan();
}

/** How up for it the crowd are (0..1), or null when it's an ordinary ball. */
export function bigBallMood(scene) {
  if (!scene.bigBall) return null;
  if (waitingFor(scene)) return 0.85;
  return scene.phase === "runup" ? 0 : null;
}

/** The line for it just now, or null: what's at stake, then what came of it. */
export function bigBallLine(scene) {
  const { bigBall: big, phase } = scene;
  if (!big) return null;
  if (waitingFor(scene)) return scene.now - big.from < LINE_FOR ? big.line : null;
  return phase === "after" || phase === "return" ? big.after : null;
}
