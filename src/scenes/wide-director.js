import { mouse } from "../engine/input.js";
import { MID_PITCH } from "../sim/geometry.js";
import { setWideView, viewFacing } from "../render/camera.js";
import { wideShot } from "./wide-shots.js";

/**
 * The wide view's TV camera, directing itself (TODO.md, Grounds): it turns and zooms from one spot, a
 * window on the whole-ground picture (render/camera.js setWideView).
 *   - Cutting to it after a shot, it frames the moment (scenes/wide-shots.js): the whole pitch while
 *     they're running, a step ahead of the ball; in on the ball and the catcher when a catch is on; the
 *     throw, the stumps and the batter racing it; the chase to the rope; pulled back under a six.
 *   - It moves like a camera operator: on a spring that settles with a touch of overshoot, quicker for the
 *     sharp moments, and it cuts straight to a catch.
 *   - Once the ball's dead it holds a moment, then pulls back to the whole ground (as it is between overs).
 *   - Placing the field, it eases in on the square while you move a fielder inside the circle, keeping the
 *     spot under the pointer still, and back out when you put him down.
 *   - With the camera locked to WIDE, the delivery is watched close in on the square.
 * Only grounds whose wide camera is the TV camera (render/venue/venue-cameras.js) have one to direct.
 */

/** The closest it zooms (the square at 3x, the ground's 3x picture: render/venue/venue-build.js). */
export const MAX_ZOOM = 3;
const WHOLE = { zoom: 1, cx: 320, cy: 180 };
/** How long it holds once the ball's dead (s); longer on a wicket or a boundary. */
const HOLD = 1.4;
const HOLD_BIG = 2.2;
/** The spring's damping: under 1, so it settles with a little overshoot. Its stiffness is the shot's. */
const DAMPING = 0.72;
/** Stiffness between balls, and placing the field. */
const CALM = 6;
/** Room round what's framed (px of the whole-ground frame), and the circle where a fielder is close in (m). */
const PAD = { x: 46, y: 30 };
const CLOSE_IN = 30;

const DELIVERY = new Set(["ready", "setup", "runup", "flight"]);

/** The window framing these whole-frame points with room round them, the square's middle if none. */
function frameAround(points, most = MAX_ZOOM) {
  points = points.filter(Boolean);
  const x0 = Math.min(...points.map((p) => p.x)) - PAD.x;
  const x1 = Math.max(...points.map((p) => p.x)) + PAD.x;
  const y0 = Math.min(...points.map((p) => p.y)) - PAD.y * 1.6;
  const y1 = Math.max(...points.map((p) => p.y)) + PAD.y;
  const zoom = Math.max(1, Math.min(most, 640 / (x1 - x0), 360 / (y1 - y0)));
  return { zoom, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

/** Keep the window inside the whole-ground frame. */
function inside(v) {
  const hw = 320 / v.zoom;
  const hh = 180 / v.zoom;
  return { zoom: v.zoom, cx: Math.min(640 - hw, Math.max(hw, v.cx)), cy: Math.min(360 - hh, Math.max(hh, v.cy)) };
}

/** Where the camera wants to be this frame (before easing). */
function target(scene, cam, state) {
  // The sim's positions are in the striker's frame; the camera's are the world's.
  const at = (p, y = 0) => cam.project(p.x * viewFacing(), y, p.z);
  const square = (zoom) => {
    const middle = at({ x: 0, z: MID_PITCH });
    return { zoom, cx: middle.x, cy: middle.y };
  };
  if (scene.phase === "fieldEdit") {
    const drag = scene.dragIdx >= 0 ? scene.inn.placements[scene.dragIdx] : null;
    return drag && Math.hypot(drag.pos.x, drag.pos.z - MID_PITCH) < CLOSE_IN ? square(2.3) : WHOLE;
  }
  const cur = scene.cur;
  const live = cur?.play?.live;
  // A new ball: forget the last one's framing and when it died (the close view may have been up between).
  if (state.cur !== cur) {
    state.cur = cur;
    state.deadAt = undefined;
    state.held = null;
  }
  if (live && cur.contactDone) {
    const big = !!(live.wicket || live.boundary);
    if (live.dead) state.deadAt ??= scene.now;
    if (state.deadAt !== undefined && scene.now - state.deadAt > (big ? HOLD_BIG : HOLD)) return WHOLE;
    // Dead and nothing more to follow: hold where it was (a catch held on the catcher, though).
    if (state.deadAt !== undefined && state.held && !(live.wicket?.how === "caught" && live.ball.held >= 0)) return state.held;
    const shot = wideShot(live);
    state.shot = shot;
    state.held = {
      ...frameAround(
        shot.points.map((p) => p && at(p, p.y ?? 0)),
        shot.most,
      ),
      stiff: shot.stiff,
    };
    return state.held;
  }
  state.deadAt = undefined;
  state.held = null;
  state.shot = null;
  if (scene.cam === "wide" && DELIVERY.has(scene.phase)) return square(MAX_ZOOM);
  return WHOLE;
}

/**
 * Each of the window's numbers on a spring towards where it's wanted (the zoom in log steps, so zooming in
 * and out feel alike): stiffness `k` (1/s), damped a little short of settling dead, so it just overshoots.
 */
function springTowards(state, want, k, dt) {
  const v = (state.v ??= { zoom: 0, cx: 0, cy: 0 });
  // Small steps, so a slow frame doesn't fling it.
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    for (const [key, now, goal] of [
      ["zoom", Math.log(state.zoom), Math.log(want.zoom)],
      ["cx", state.cx, want.cx],
      ["cy", state.cy, want.cy],
    ]) {
      v[key] += (k * k * (goal - now) - 2 * DAMPING * k * v[key]) * h;
      const next = now + v[key] * h;
      state[key] = key === "zoom" ? Math.exp(next) : next;
    }
    // Never past the picture: the whole ground at the widest, the square's detail at the closest.
    if (state.zoom < 1 || state.zoom > MAX_ZOOM) {
      state.zoom = Math.min(MAX_ZOOM, Math.max(1, state.zoom));
      v.zoom = 0;
    }
  }
}

/** Move the wide camera for this frame (`dt` s): call before anything reads the wide view's projection. */
export function directWide(scene, dt) {
  const cam = scene.ground.wide?.camera;
  if (!cam?.tv) return;
  const state = (scene.wideCam ??= { ...WHOLE, shown: false });
  // Showing when the wide view is up (or the field's being placed), but not for the ball-tracking replays.
  const tracking = scene.phase === "review" || scene.phase === "appeal" || scene.phase === "decision";
  if ((scene.view !== "wide" && scene.phase !== "fieldEdit") || tracking) {
    state.shown = false;
    return;
  }
  const aim = target(scene, cam, state);
  const want = { ...inside(aim), stiff: aim.stiff };
  // Holding a fielder: zoom about the pointer, so the spot under it stays put.
  const anchor = scene.phase === "fieldEdit" && scene.dragIdx >= 0 ? { x: mouse.x, y: mouse.y } : null;
  const under = anchor && { x: (anchor.x - 320) / state.zoom + state.cx, y: (anchor.y - 180) / state.zoom + state.cy };
  // A cut straight to a new shot that asks for one (a catch), or to the first framing.
  const kind = state.shot?.kind;
  const cutTo = state.shot?.cut && kind !== state.lastKind && state.shown;
  state.lastKind = kind;
  if (!state.shown || cutTo) {
    Object.assign(state, want, { shown: true, v: { zoom: 0, cx: 0, cy: 0 } });
  } else {
    springTowards(state, want, want.stiff ?? CALM, dt);
    if (under) {
      state.cx = under.x - (anchor.x - 320) / state.zoom;
      state.cy = under.y - (anchor.y - 180) / state.zoom;
    }
  }
  Object.assign(state, inside(state));
  setWideView({ zoom: state.zoom, cx: state.cx, cy: state.cy });
}
