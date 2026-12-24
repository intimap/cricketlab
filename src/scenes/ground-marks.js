import { COLORS, drawLine, drawUnderfoot, fillRect } from "../engine/screen.js";
import { clamp } from "../math.js";
import { drawPitchReticle } from "../render/ball-trail.js";
import { projectClose } from "../render/camera.js";
import { drawLengthZone } from "../render/length-zone.js";
import { PITCH_LENGTH } from "../sim/geometry.js";
import { assistOf } from "./assists.js";

/**
 * What's marked on the pitch in the close view: the length about to be bowled, where the ball will land, and the
 * player's aim. All of it lies on the ground, so it's drawn before the players and they stand in front of it.
 */

/** The marks on a sheet for the 3D looks to lay on their ground (render/poster/poster.js), or null if there are none. */
export function markSheet(scene, tilt) {
  const cue = scene.cur?.lengthCue;
  const any = (cue && scene.now < cue.until) || scene.phase === "setup" || scene.phase === "runup" || landingMarker(scene);
  if (!any) return null;
  return drawUnderfoot(tilt, () => {
    drawLandingMarks(scene);
    if (scene.phase !== "rain") drawAim(scene);
  });
}

export function drawLandingMarks(scene) {
  // The length cue: the zone the ball's about to pitch in, flashing in its ring colour (scenes/match-ball.js).
  const cue = scene.cur?.lengthCue;
  if (cue && scene.now < cue.until)
    drawLengthZone(projectClose, cue.colour, scene.spinner, Math.floor((scene.now - cue.from) * 8) % 2 ? 0.3 : 0.55);
  // The pitch map's landing marker, on the ground under everyone.
  const landing = landingMarker(scene);
  if (landing) drawPitchReticle(landing.p, landing.k, landing.flash, landing.scale);
}

/** The aim: while setting up, and on into the run-up unless the assist is HARD; on EASY the landing spot too. */
export function drawAim(scene) {
  const aim = scene.human === "bowl" ? assistOf(scene).aim : "none";
  if (scene.phase === "setup" || (scene.phase === "runup" && aim !== "none")) drawTarget(scene);
  if (scene.phase === "runup" && aim === "marker") {
    const p = projectClose(scene.target.line, 0, scene.target.length);
    drawPitchReticle(p, 1, 0.5 + 0.5 * Math.sin(scene.now * 8), p.s / projectClose(0, 0, PITCH_LENGTH / 2).s);
  }
}

/** How long (s) the landing marker flashes on the bounce. */
const LANDING_FLASH = 0.2;

/** Where the delivery will pitch, while it's in the air and just after it lands. */
function landingMarker(scene) {
  const cur = scene.cur;
  const d = cur?.delivery;
  if (!d?.pitchedAt || d.bounceIndex < 0 || scene.phase !== "flight") return null;
  const bounceT = d.samples[d.bounceIndex].t;
  const since = cur.t - bounceT;
  if (since > LANDING_FLASH) return null;
  // Batting, the mark is EASY's help: otherwise it only shows where the ball pitched, as it pitches.
  if (scene.human === "bat" && since < 0 && !assistOf(scene).landing) return null;
  const p = projectClose(d.pitchedAt.x, 0, d.pitchedAt.z);
  return {
    p,
    k: clamp(cur.t / bounceT),
    flash: since >= 0 ? 1 - since / LANDING_FLASH : 0,
    scale: p.s / projectClose(0, 0, PITCH_LENGTH / 2).s,
  };
}

/** Blinking crosshair where the player is aiming to pitch the ball. */
function drawTarget(scene) {
  const p = projectClose(scene.target.line, 0, scene.target.length);
  const color = Math.floor(scene.now * 4) % 2 ? COLORS.gold : COLORS.cream;
  const size = Math.max(4, 7 * (p.s * 10));
  drawLine(p.x - size - 3, p.y, p.x - 2, p.y, 1, color);
  drawLine(p.x + 2, p.y, p.x + size + 3, p.y, 1, color);
  drawLine(p.x, p.y - size * 0.5 - 2, p.x, p.y - 1, 1, color);
  drawLine(p.x, p.y + 1, p.x, p.y + size * 0.5 + 2, 1, color);
  fillRect(p.x - 1, p.y - 1, 2, 2, COLORS.red);
}
