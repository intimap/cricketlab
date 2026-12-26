import { ctx, lastPicture } from "../engine/screen.js";
import { drawReplayLogo, drawSweep, LOGO } from "../render/y2k/wipes.js";
import { playWipe } from "./y2k-sounds.js";
import { showPart } from "./review-show.js";
import { y2kWanted } from "./look-setting.js";

/**
 * The Y2K look's cuts: when the game goes from one kind of picture to another (a new screen, a walk-out, a replay and
 * back), the one before is held and wiped off by render/y2k/wipes.js. Only drawing: the game carries on underneath,
 * except that a replay waits for its logo (scenes/replay.js).
 */

/** How long a sweep takes (s): between screens and views, and between the menu's pages. */
const SWEEP = 0.5;
const PAGE = 0.32;
/** A match's phases with a picture of their own: into and out of these is a cut. */
const APART = new Set(["replay", "walkout"]);

/** What's on now: { scene, part }. A pause isn't a cut, so it keeps the last match picture's name. */
const showing = (scene, last) => {
  if (scene.phase === "pause" && last?.scene === scene) return last;
  if (scene.phase === "review" && scene.cur?.show) return { scene, part: `review ${showPart(scene)}` };
  return { scene, part: scene.page ?? (APART.has(scene.phase) ? scene.phase : "") };
};

/** The wipe for going from one picture to the next (as showing), or null: { kind, time }. */
export function cutBetween(from, to) {
  if (!from || (from.scene === to.scene && from.part === to.part)) return null;
  if (to.part === "replay") return { kind: "logo", time: LOGO.over };
  return { kind: "sweep", time: from.scene === to.scene && to.scene.page ? PAGE : SWEEP };
}

/** How long a replay holds still at its start (s): till the logo's going off it. */
export const replayHold = () => (y2kWanted() ? LOGO.off : 0);

let on = null;
let cut = null;
let held = null;

/** After the update and before anything's drawn: has the picture changed? Keeps the one still on screen if so. */
export function watchCuts(scene, dt) {
  const now = showing(scene, on);
  const next = y2kWanted() ? cutBetween(on, now) : null;
  on = now;
  if (cut && (cut.t += dt) >= cut.time) cut = null;
  if (!next) return;
  const last = lastPicture();
  held ??= document.createElement("canvas");
  held.width = last.width;
  held.height = last.height;
  held.getContext("2d").drawImage(last, 0, 0);
  cut = { ...next, t: 0 };
  playWipe(next.kind);
}

/** Over the finished frame. */
export function drawWipe() {
  if (!cut || !y2kWanted()) return;
  if (cut.kind === "logo") drawReplayLogo(ctx, held, cut.t);
  else drawSweep(ctx, held, cut.t / cut.time);
}
