import { fillCircle, fillRect, plot } from "../engine/screen.js";
import { groundShadow } from "./kit.js";

// Players are drawn in kit.js, batter-rig.js and figures.js; re-exported so older imports keep working.
export * from "./kit.js";
export { BATTER_POSES, lerpPose, reachPose, solveBatterRig, drawBatter } from "./batter/batter-rig.js";
export * from "./figures.js";

/** Ball colours: its rim, and its face as it loses its shine (new, worn, old), and the glint. */
const BALLS = {
  red: { rim: "#3b0a0a", faces: ["#c4161c", "#a3201e", "#7e2a22"], glint: "#ffb3a8" },
  // A day-night Test's pink ball, easier to pick up under lights.
  pink: { rim: "#4a1030", faces: ["#ff5fa8", "#e2559a", "#b94a82"], glint: "#ffe0ef" },
  // Limited overs' white ball, scuffing grey as it gets older.
  white: { rim: "#6e6c64", faces: ["#fbfbf4", "#e6e3d6", "#c9c4b4"], glint: "#ffffff" },
};

/** The ball (`kind`: "red", "pink" or "white"); brighter (shinier) when `shine` is high. */
export function drawBall(x, y, radius, shine, kind = "red") {
  const ball = BALLS[kind] ?? BALLS.red;
  const face = ball.faces[shine > 0.5 ? 0 : shine > 0.2 ? 1 : 2];
  // Too small for a circle (the wide view): a 2 px square, its lower edge in the rim's shade.
  if (radius < 1.25) {
    fillRect(Math.round(x - 1), Math.round(y - 1), 2, 2, face);
    plot(Math.round(x), Math.round(y), ball.rim);
    return;
  }
  fillCircle(x, y, radius, ball.rim);
  fillCircle(x, y, Math.max(0.5, radius - 0.6), face);
  if (radius >= 2) plot(x - radius * 0.35, y - radius * 0.35, ball.glint);
}

export function drawShadow(x, y, radius) {
  groundShadow(x, y, Math.max(1, radius * 1.1), Math.max(0.5, radius * 0.45), 0.38);
}
