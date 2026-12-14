import { sideWideCamera } from "../render/venue/venue-cameras.js";
import { PITCH_LENGTH } from "../sim/geometry.js";

/**
 * The side-on angle for replays (scenes/replay.js): a camera square of the pitch (render/venue/venue-cameras.js),
 * shown after the usual angles for a run-out, a near run-out, a stumping, an lbw or a bowled. Locked on the
 * crease for the line decisions; panning with the ball down the pitch for the lbws and bowleds. Only grounds
 * built from maps have the picture, and only once it's been drawn (it's drawn in the background).
 */

/** The camera, shared: only the drawing of a replay frame borrows it (render/camera.js borrowWideCamera). */
export const SIDE_CAMERA = sideWideCamera();

/** How long before and after the moment at the crease the side-on look runs (tape time, s). */
const BEFORE = 1.5;
const AFTER = 0.7;
/** Panning with the ball: from just before the release to this long after it hits. */
const PAST_HIT = 0.8;
/** How far the window zooms in, on the crease and following the ball: 2 is the picture 1:1, crisp. */
const ZOOM_CREASE = 2;
const ZOOM_BALL = 2;

/** The tape time of the first frame at or after the ball's time `t` (sim time). */
function tapeTime(frames, t) {
  const f = frames.find((x) => (x.cur.play?.live?.t ?? -1) >= t);
  return f ? f.now : null;
}

/**
 * The side-on part for this ball, or null: { from, to, focus } in tape time, focus being
 * { end, at } (the crease at end 0 or 1, broken from tape time `at` if it was a wicket there) or { ball: true }.
 */
export function sidePart(frames, rec) {
  const live = frames.at(-1)?.cur.play?.live;
  if (!live || !rec) return null;
  const events = live.events ?? [];
  const how = rec.wicket?.how;
  if (how === "runout" || how === "stumped") {
    const e = events.find((x) => x.type === (how === "runout" ? "runout" : "dead")) ?? events.find((x) => x.type === "dead");
    const at = e ? tapeTime(frames, e.t) : null;
    if (at === null) return null;
    return { from: at - BEFORE, to: at + AFTER, focus: { end: how === "runout" ? (e.end ?? 0) : 0, at, broken: true } };
  }
  if (rec.nearRunout) {
    const th = events.filter((x) => x.type === "throw" && (x.end === 0 || x.end === 1)).at(-1);
    if (!th) return null;
    // The moment it reaches the stumps: the first frame after the throw with the ball no longer in the air.
    const after = frames.find((f) => (f.cur.play?.live?.t ?? -1) > th.t && !f.cur.play.live.ball.throwing);
    const at = after ? after.now : tapeTime(frames, th.t + 0.6);
    if (at === null) return null;
    return { from: at - BEFORE, to: at + AFTER, focus: { end: th.end, at, broken: false } };
  }
  if (how === "bowled" || how === "lbw") {
    const released = frames.find((f) => f.phase === "flight");
    const hit = events.find((x) => x.type === how);
    const at = hit ? tapeTime(frames, hit.t) : null;
    if (!released || at === null) return null;
    return { from: released.now - 0.15, to: at + PAST_HIT, focus: { ball: true, end: 0, at, broken: how === "bowled" } };
  }
  return null;
}

/** The window on the side-on frame for a taped frame `f` of the part (render/camera.js setWideView). */
export function sideWindow(part, f, facing) {
  const cam = SIDE_CAMERA;
  const focus = part.focus;
  const pitchY = cam.project(0, 0, PITCH_LENGTH / 2).y;
  let zoom = ZOOM_CREASE;
  let cx;
  if (focus.ball) {
    zoom = ZOOM_BALL;
    const ball = f.cur.play?.live?.ball;
    const lo = cam.project(0, 0, -1).x;
    const hi = cam.project(0, 0, PITCH_LENGTH + 1).x;
    // Ahead of the release the bowler's end, then with the ball down the pitch.
    const x = ball ? cam.project(ball.pos.x * facing, 0, ball.pos.z).x : hi;
    cx = Math.min(Math.max(x, lo), hi);
  } else {
    // The crease in the middle, a little of the pitch the runner comes down to one side.
    const z = focus.end === 0 ? 0 : PITCH_LENGTH;
    cx = cam.project(0, 0, z + (focus.end === 0 ? 2.5 : -2.5)).x;
  }
  const hw = 320 / zoom;
  const hh = 180 / zoom;
  // The pitch a little below the middle: the crowd over it, less of the grass in front.
  const cy = pitchY - 50 / zoom;
  return { zoom, cx: Math.min(640 - hw, Math.max(hw, cx)), cy: Math.min(360 - hh, Math.max(hh, cy)) };
}

/** Which ends' stumps are down in the side-on look at tape time `now`: [striker's end, bowler's end]. */
export function sideBroken(part, now) {
  const f = part.focus;
  const down = f.broken && now >= f.at;
  return [down && f.end === 0, down && f.end === 1];
}
