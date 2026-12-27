import { COLORS, drawUnderfoot, fillCircle, strokeEllipse } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { clamp } from "../math.js";
import { drawPitchReticle } from "../render/ball-trail.js";
import { projectClose } from "../render/camera.js";
import { drawLengthZone } from "../render/length-zone.js";
import { PITCH_LENGTH } from "../sim/geometry.js";
import { TEXT } from "../render/text-styles.js";
import { lengthName, lineName } from "../sim/delivery.js";
import { assistOf } from "./assists.js";
import { AIM_WORDS_FOR } from "./bowling-controls.js";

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

/** Where the player's aiming to pitch the ball: a ring lying on the pitch, and in words for a moment after it moves. */
function drawTarget(scene) {
  const p = projectClose(scene.target.line, 0, scene.target.length);
  const wide = Math.max(9, 62 * p.s * 2.2);
  const beat = 0.5 + 0.5 * Math.sin(scene.now * 6);
  for (const [r, color] of [
    [wide + 1.4, COLORS.black],
    [wide, COLORS.gold],
    [wide - 1, beat > 0.5 ? COLORS.white : COLORS.gold],
  ])
    strokeEllipse(p.x, p.y, r, r * 0.36, color);
  fillCircle(p.x, p.y, 1.5, COLORS.red);
}

/** "GOOD LENGTH, OFF STUMP", beside the ring just after it's moved. */
export function drawAimWords(scene) {
  if (scene.phase !== "setup" || scene.now - (scene.aimedAt ?? -9) > AIM_WORDS_FOR) return;
  const p = projectClose(scene.target.line, 0, scene.target.length);
  const words = `${lengthName(scene.target.length, scene.spinner)}, ${lineName(scene.target.line)}`.toUpperCase();
  drawText(words, p.x, p.y - 22, { align: "center", ...TEXT.value, ...TEXT.overPlay });
}
