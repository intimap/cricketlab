import { signalled } from "./umpire-signals.js";

/** What the people with nothing to do with the ball make of it: the umpire, and the batter at the other end. */

/** Is the striker out, and the ball over? */
export function strikerOut(scene) {
  const { cur } = scene;
  return !!(cur?.play && cur.done?.rec.wicket?.batter === cur.play.striker && scene.phase !== "flight" && !scene.nets);
}

/** Somebody out, before he walks. */
export const dejected = (scene) => ({ pose: "dismissed", phase: scene.phase === "after" ? scene.phaseT : 3 });

/** The bowler's end umpire: his signal, or watching with his hands together in front of him. */
export const umpireNow = (scene) => signalled(scene) ?? { pose: "stand", phase: scene.now, rest: "front" };

/** A batter waiting: leaning on his bat between balls, up off it as the bowler comes in. `i`: 0 the striker, 1 his partner. */
export function waiting(scene, i = 1) {
  const live = scene.phase === "runup" || scene.phase === "flight";
  return live ? { pose: "stand", phase: scene.now + 6 * i } : { pose: "leanOnBat", phase: scene.now + 6 * i };
}
