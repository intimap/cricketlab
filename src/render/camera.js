import { projectStadium, unprojectStadium } from "./stadium-camera.js";
import { MID_PITCH, BOUNDARY, STUMPS_HALF_WIDTH, PITCH_LENGTH } from "../sim/geometry.js";

// Two hand-tuned projections, each matched to its background painting.

// --- Close camera: low behind one set of stumps, looking down the pitch. ---
// It normally sits behind the striker; it can swap to behind the bowler, where
// the same painting serves (the two ends look alike) with the world turned round.

/** Vertical offset of the close-camera background and everything drawn on it. */
export const CLOSE_Y_OFFSET = -24;
const HORIZON_Y = 69.2;
const DEPTH_GAIN = 2250;
const CAMERA_Z = 8.53;
const LATERAL_GAIN = 880;
const HEIGHT_GAIN = 700;

/**
 * The close camera's numbers, for drawing scenery through it (render/venue/venue-cameras.js): the horizon
 * row in the background's own rows, and the gains above. It's a pinhole 3.2 m up, 8.53 m behind the stumps.
 */
export const CLOSE_CAMERA = Object.freeze({
  horizonY: HORIZON_Y,
  depthGain: DEPTH_GAIN,
  cameraZ: CAMERA_Z,
  lateralGain: LATERAL_GAIN,
  heightGain: HEIGHT_GAIN,
});

/** The lens in use: the paintings' own, with its rows on screen, or another look's (render/poster/lens.js). */
const PAINTED = Object.freeze({ ...CLOSE_CAMERA, horizonY: HORIZON_Y + CLOSE_Y_OFFSET, widen: true });
let lens = PAINTED;

/** Look down the pitch through another lens (null: the paintings'). Every marker on the pitch goes through it. */
export function setCloseLens(other = null) {
  lens = other ?? PAINTED;
}

// Widen the stumps a little so the ball's line against them reads clearly.
function warpLateral(x) {
  if (!lens.widen) return x;
  const a = Math.abs(x);
  const w = a <= STUMPS_HALF_WIDTH ? a * 1.75 : 0.1995 + (a - STUMPS_HALF_WIDTH) * 0.95;
  return Math.sign(x) * w;
}

let fromBowlerEnd = false;

/** Put the close camera behind the bowler (true) or behind the striker (false). */
export function setCloseEnd(bowlerEnd) {
  fromBowlerEnd = bowlerEnd;
}

export const closeFromBowlerEnd = () => fromBowlerEnd;

/** How far down the pitch a world z is from the camera's end (its stumps are at 0). */
export function closeDepth(z) {
  return fromBowlerEnd ? PITCH_LENGTH - z : z;
}

function depthScale(depth) {
  return 1 / Math.max(0.6, depth + lens.cameraZ);
}

/** Screen y of the ground at a depth from the camera's end. */
export function closeGroundY(depth) {
  return lens.horizonY + lens.depthGain * depthScale(depth);
}

/** The depth (m from the camera's end) of the ground at screen row y, in the paintings' lens: for painting them. */
export function closeRowDepth(y) {
  return DEPTH_GAIN / Math.max(0.01, y - PAINTED.horizonY) - CAMERA_Z;
}

/** World point to screen as seen from behind the striker, whichever end the camera is at. */
export function projectFromStriker(x, y, z) {
  const k = depthScale(z);
  // `s` sizes what's drawn there, in the paintings' own scale.
  const s = (k * lens.lateralGain) / LATERAL_GAIN;
  return { x: 320 + warpLateral(x) * lens.lateralGain * k, y: closeGroundY(z) - y * lens.heightGain * k, s };
}

/** World point to screen: { x, y, s } where s is the depth scale. */
/**
 * The striker's hand: +1 right, -1 left. Positions from the sim are in his frame (+ x his off side, see
 * sim/handedness.js); the views show the world, so they're mirrored for a left-hander. Things fixed in the
 * world (the bowler, umpire, non-striker, footmarks) are passed in already multiplied by viewFacing().
 */
let facing = 1;
export function setFacing(f) {
  facing = f;
}
export const viewFacing = () => facing;

export function projectClose(strikerX, y, z) {
  const x = strikerX * facing;
  return fromBowlerEnd ? projectFromStriker(-x, y, PITCH_LENGTH - z) : projectFromStriker(x, y, z);
}

/** Screen pixels per metre of height at world z. */
export function closePixelsPerMetre(z) {
  return lens.heightGain * depthScale(closeDepth(z));
}

let wideCamera = null;
/** Whole frame: the window a turning, zooming wide camera shows of its whole-ground picture. */
const WHOLE = Object.freeze({ zoom: 1, cx: 320, cy: 180 });
let wideView = WHOLE;

/**
 * The wide view's camera for a ground: null for the original mapping, a measured stadium camera
 * (render/stadium-camera.js), or one with project(x, y, z) and unproject(sx, sy) of its own
 * (render/venue/venue-cameras.js), which can also turn and zoom (setWideView).
 */
export function setWideCamera(camera = null) {
  wideCamera = camera;
  wideView = WHOLE;
}

/** The part of the whole-ground frame on screen: zoom about (cx, cy). Only cameras with their own projection use it. */
export function setWideView(view = WHOLE) {
  wideView = view;
}

export const wideViewNow = () => wideView;

/** Draw through another wide camera and window for a while (a replay's side-on angle): returns the undo. */
export function borrowWideCamera(camera, view) {
  const was = { wideCamera, wideView };
  wideCamera = camera;
  wideView = view;
  return () => {
    wideCamera = was.wideCamera;
    wideView = was.wideView;
  };
}

/** The whole-ground frame's point (x, y) on screen through the window, and back. */
const toWindow = (p) => ({
  x: (p.x - wideView.cx) * wideView.zoom + 320,
  y: (p.y - wideView.cy) * wideView.zoom + 180,
  s: p.s * wideView.zoom,
});
const fromWindow = (sx, sy) => ({ x: (sx - 320) / wideView.zoom + wideView.cx, y: (sy - 180) / wideView.zoom + wideView.cy });

// --- Wide camera: high behind the bowler's end, whole ground in view. ---
// Piecewise linear: the pitch gets more room than the outfield.

const WIDE_CX = 319;
const WIDE_CY = 190;
const WIDE_HALF_PITCH = 39;
const WIDE_NEAR_Y = 300;
const WIDE_FAR_Y = 110;
const WIDE_HALF_W = 270;
const WIDE_PITCH_PX = 18;

/** Screen y for a distance `d` along the pitch from the centre (positive = towards the camera). */
function wideY(d) {
  if (Math.abs(d) <= MID_PITCH) return WIDE_CY + (d / MID_PITCH) * WIDE_HALF_PITCH;
  if (d > 0) {
    return WIDE_CY + WIDE_HALF_PITCH + ((d - MID_PITCH) / (BOUNDARY - MID_PITCH)) * (WIDE_NEAR_Y - WIDE_CY - WIDE_HALF_PITCH);
  }
  return WIDE_CY - WIDE_HALF_PITCH - ((-d - MID_PITCH) / (BOUNDARY - MID_PITCH)) * (WIDE_CY - WIDE_HALF_PITCH - WIDE_FAR_Y);
}

function wideX(x) {
  const a = Math.abs(x);
  const w =
    a <= 1.5 ? a * WIDE_PITCH_PX : 1.5 * WIDE_PITCH_PX + ((a - 1.5) / (BOUNDARY - 1.5)) * (WIDE_HALF_W - 1.5 * WIDE_PITCH_PX);
  return WIDE_CX + Math.sign(x) * w;
}

/** Ground point to screen through the piecewise-linear mapping alone. */
function rawWide(x, z) {
  return { x: wideX(x), y: wideY(MID_PITCH - z) };
}

function rawUnprojectWide(sx, sy) {
  const dx = sx - WIDE_CX;
  const a = Math.abs(dx);
  const x =
    Math.sign(dx) *
    (a <= 1.5 * WIDE_PITCH_PX
      ? a / WIDE_PITCH_PX
      : 1.5 + ((a - 1.5 * WIDE_PITCH_PX) / (WIDE_HALF_W - 1.5 * WIDE_PITCH_PX)) * (BOUNDARY - 1.5));
  const dy = sy - WIDE_CY;
  let d;
  if (Math.abs(dy) <= WIDE_HALF_PITCH) d = (dy / WIDE_HALF_PITCH) * MID_PITCH;
  else if (dy > 0) d = MID_PITCH + ((dy - WIDE_HALF_PITCH) / (WIDE_NEAR_Y - WIDE_CY - WIDE_HALF_PITCH)) * (BOUNDARY - MID_PITCH);
  else d = -(MID_PITCH + ((-dy - WIDE_HALF_PITCH) / (WIDE_CY - WIDE_HALF_PITCH - WIDE_FAR_Y)) * (BOUNDARY - MID_PITCH));
  return { x, z: MID_PITCH - d };
}

// The boundary ellipse leaves room for stands at the sides and below it,
// with its near edge above the score bar. make_perimeters.py reads these numbers.
// The linear mapping above puts the 66 m boundary on a rounded rectangle,
// so it is bent to fit this ellipse.
export const ROPE = { cx: 318.5, cy: 195, rx: 268.5, ryFar: 88, ryNear: 95 };

/** t > 0 where the ray from the ground centre along (vx, vy) meets the painted rope. */
function ropeHit(vx, vy) {
  const ox = WIDE_CX - ROPE.cx;
  const oy = WIDE_CY - ROPE.cy;
  for (const [ry, near] of [
    [ROPE.ryFar, false],
    [ROPE.ryNear, true],
  ]) {
    const a = (vx / ROPE.rx) ** 2 + (vy / ry) ** 2;
    const b = 2 * ((ox * vx) / ROPE.rx ** 2 + (oy * vy) / ry ** 2);
    const c = (ox / ROPE.rx) ** 2 + (oy / ry) ** 2 - 1;
    const t = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
    if (WIDE_CY + t * vy >= ROPE.cy === near) return t;
  }
  return 1;
}

/**
 * How much to stretch a ground point's offset from the centre so the boundary
 * lands on the painted rope. 1 at the middle, easing to the full correction
 * at the boundary and beyond.
 */
function ropeCorrection(x, z) {
  const dz = z - MID_PITCH;
  const dist = Math.hypot(x, dz);
  if (dist < 1e-6) return 1;
  const edge = rawWide((x / dist) * BOUNDARY, MID_PITCH + (dz / dist) * BOUNDARY);
  const k = ropeHit(edge.x - WIDE_CX, edge.y - WIDE_CY);
  return 1 + (k - 1) * Math.min(1, (dist / BOUNDARY) ** 2);
}

/** World point to screen: { x, y, s } where s scales sprites (smaller further away). */
export function projectWide(strikerX, y, z) {
  const x = strikerX * facing;
  if (wideCamera?.project) return toWindow(wideCamera.project(x, y, z));
  if (wideCamera) return projectStadium(x, y, z, wideCamera);
  const raw = rawWide(x, z);
  const k = ropeCorrection(x, z);
  const sx = WIDE_CX + (raw.x - WIDE_CX) * k;
  const sy = WIDE_CY + (raw.y - WIDE_CY) * k;
  const s = 0.7 + 0.3 * ((sy - WIDE_FAR_Y) / (WIDE_NEAR_Y - WIDE_FAR_Y));
  return { x: sx, y: sy - y * 2.4 * s, s };
}

/**
 * Which way (x, z) over the ground points in the picture: { right, up }, true to the ground's own angles rather
 * than squashed by the view. `x` is in the world, not the striker's frame.
 */
export function groundDirection(view, x, z) {
  if (view === "close") return fromBowlerEnd ? { right: -x, up: -z } : { right: x, up: z };
  const at = (px, pz) => projectWide(px * facing, 0, pz);
  const along = (a, b) => {
    const [dx, dy] = [b.x - a.x, a.y - b.y];
    const d = Math.hypot(dx, dy) || 1;
    return { right: dx / d, up: dy / d };
  };
  const ax = along(at(-9, MID_PITCH), at(9, MID_PITCH));
  const az = along(at(0, MID_PITCH - 9), at(0, MID_PITCH + 9));
  return { right: x * ax.right + z * az.right, up: x * ax.up + z * az.up };
}

/**
 * A thrown ball in the wide view, k (0..1) of the way through its flight at height y. The wide view
 * magnifies the square, so a straight throw across the ground would bend on screen: draw it straight
 * between the projected ends instead. Returns the ball and its shadow.
 */
export function projectWideThrow(from, to, k, y) {
  const a = projectWide(from.x, 0, from.z);
  const b = projectWide(to.x, 0, to.z);
  // Height lifts the ball by the camera's scale at each end, blended along the throw.
  const riseA = projectWide(from.x, y, from.z).y - a.y;
  const riseB = projectWide(to.x, y, to.z).y - b.y;
  const rise = riseA + (riseB - riseA) * k;
  const ground = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  return { ground, ball: { x: ground.x, y: ground.y + rise } };
}

/** Screen point to ground position (inverse of projectWide at y = 0). */
export function unprojectWide(sx, sy) {
  const p = unprojectWorld(sx, sy);
  return { ...p, x: p.x * facing };
}

function unprojectWorld(sx, sy) {
  if (wideCamera?.unproject) {
    const p = fromWindow(sx, sy);
    return wideCamera.unproject(p.x, p.y);
  }
  if (wideCamera) return unprojectStadium(sx, sy, wideCamera);
  // Undo the rope correction by fixed-point iteration; it changes slowly, so this converges fast.
  let k = 1;
  let g = rawUnprojectWide(sx, sy);
  for (let i = 0; i < 8; i++) {
    g = rawUnprojectWide(WIDE_CX + (sx - WIDE_CX) / k, WIDE_CY + (sy - WIDE_CY) / k);
    k = ropeCorrection(g.x, g.z);
  }
  return g;
}
