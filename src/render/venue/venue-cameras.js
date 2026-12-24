import { CLOSE_CAMERA } from "../camera.js";
import { MID_PITCH } from "../../sim/geometry.js";

/**
 * The cameras a map is drawn through, as pinholes in the map's frame (venue-map.js): an eye, which way it
 * looks and its focal lengths (px). Each can project a point to its picture and give the ray through a pixel.
 *
 * - The close camera is the game's own (render/camera.js), 3.2 m up and 8.53 m behind the near stumps,
 *   looking along the pitch at one end of the ground. Its scenery is drawn without the stumps' widening,
 *   which only matters within a few centimetres of the middle stump.
 * - The wide view is a TV camera far off and high behind the striker (about 1.1 km, 20 degrees down, a long
 *   lens), so the scale is nearly even across the ground. Its whole-ground frame is 640x360; pictures for
 *   zooming in are drawn at 2x or 3x the detail, over the whole frame or part of it.
 * - The side-on camera stands square of the pitch, 50 m out and 5 m up, looking across it (the replays'
 *   run-outs and lbws): the striker's end on the left, the bowler's on the right. 640x360, drawn at 2x.
 */

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const v3 = (x, y, z) => ({ x, y, z });
const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);

/** A pinhole: `eye`, `forward` and `right` (unit, at right angles), focal lengths and principal point, picture size. */
export function pinhole({ eye, forward, right, fx, fy, cx, cy, w, h, near = 0.5 }) {
  const up = cross(forward, right);
  return {
    eye,
    forward,
    right,
    up,
    fx,
    fy,
    cx,
    cy,
    w,
    h,
    near,
    /** Camera-space point: across, up, depth. */
    toCamera(p) {
      const d = v3(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      return v3(dot(d, right), dot(d, up), dot(d, forward));
    },
    /** Picture point (px) and depth for a map point, or null behind the camera. */
    project(p) {
      const c = this.toCamera(p);
      if (c.z < near) return null;
      return { x: cx + (fx * c.x) / c.z, y: cy - (fy * c.y) / c.z, depth: c.z };
    },
    /** The ray through picture point (px, py): its direction in the map, scaled so 1 along it is 1 m of depth. */
    ray(px, py) {
      const a = (px - cx) / fx;
      const b = -(py - cy) / fy;
      return v3(right.x * a + up.x * b + forward.x, right.y * a + up.y * b + forward.y, right.z * a + up.z * b + forward.z);
    },
  };
}

/** The close camera looking at end `far` of the map (0 or 1), in the background's own rows (drawn 24 px up). */
export function closeCamera(far) {
  const c = CLOSE_CAMERA;
  const height = c.depthGain / c.heightGain;
  const back = c.cameraZ + MID_PITCH;
  const s = far === 0 ? 1 : -1;
  return pinhole({
    eye: v3(0, height, -back * s),
    forward: v3(0, 0, s),
    right: v3(s, 0, 0),
    // Beyond the stumps the game's lateral mapping is 0.95 of its gain (camera.js warpLateral).
    fx: c.lateralGain * 0.95,
    fy: c.heightGain,
    cx: 320,
    cy: c.horizonY,
    w: 640,
    h: 360,
  });
}

/** The part of the whole-ground frame drawn at 3x for close zooms (px of the 640 x 360 frame). */
export const HI_REGION = Object.freeze({ x: 130, y: 104, w: 380, h: 192 });

/** The TV camera: distance (m) from the middle of the ground, how far it looks down, and its focal length (px). */
export const TV = Object.freeze({ distance: 1100, down: 20, focal: 3750, cx: 320, cy: 194 });

/** The world turned round for end 1 (venue-map.js mapToWorld): x and z both flip, about the middle. */
function turned(end, { eye, forward, right }) {
  const turn = (p, point) =>
    end === 0 ? v3(p.x, p.y, point ? p.z - MID_PITCH : p.z) : v3(-p.x, p.y, point ? MID_PITCH - p.z : -p.z);
  return { eye: turn(eye, true), forward: turn(forward, false), right: turn(right, false) };
}

/** The TV camera's eye and axes in the world (behind the striker, looking towards the bowler's end). */
function tvAxes() {
  const a = (TV.down * Math.PI) / 180;
  return {
    eye: v3(0, TV.distance * Math.sin(a), MID_PITCH - TV.distance * Math.cos(a)),
    forward: v3(0, -Math.sin(a), Math.cos(a)),
    right: v3(1, 0, 0),
  };
}

/**
 * The TV camera in the map for the bowler bowling from `end`, drawing `region` of the whole-ground frame
 * ({ x, y, w, h } in its px) at `scale` times the detail.
 */
export function tvCamera(end, scale = 1, region = { x: 0, y: 0, w: 640, h: 360 }) {
  return pinhole({
    ...turned(end, tvAxes()),
    fx: TV.focal * scale,
    fy: TV.focal * scale,
    cx: (TV.cx - region.x) * scale,
    cy: (TV.cy - region.y) * scale,
    w: Math.round(region.w * scale),
    h: Math.round(region.h * scale),
    near: 10,
  });
}

/** The TV camera itself, in the world: { eye, forward, right, f, cx, cy }, for drawing through it another way (render/poster/). */
export const tvPinhole = () => ({ ...tvAxes(), f: TV.focal, cx: TV.cx, cy: TV.cy });

/**
 * The TV camera for the game's wide view (render/camera.js setWideCamera): world points to the
 * whole-ground frame and back. `s` scales the small figures: 1 is about 1.7 px a metre of height.
 */
export function tvWideCamera() {
  const { eye, forward, right } = tvAxes();
  const cam = pinhole({ eye, forward, right, fx: TV.focal, fy: TV.focal, cx: TV.cx, cy: TV.cy, w: 640, h: 360, near: 10 });
  return {
    tv: true,
    project(x, y, z) {
      const p = cam.project(v3(x, y, z));
      if (!p) return { x: TV.cx, y: -999, s: 0 };
      // A 1.8 m figure is 8 px x 1.45 x s tall (render/tiny-figures.js), so s from his true height on screen.
      const ppm = (TV.focal / p.depth) * Math.cos((TV.down * Math.PI) / 180);
      return { x: p.x, y: p.y, s: (1.8 * ppm) / 11.6 };
    },
    unproject(sx, sy) {
      const d = cam.ray(sx, sy);
      const t = d.y < -1e-9 ? -eye.y / d.y : 1e6;
      return { x: eye.x + d.x * t, z: eye.z + d.z * t };
    },
  };
}

/** The side-on camera: how far out square (m), how high, its focal length (px) and where the pitch sits. */
export const SIDE = Object.freeze({ distance: 50, height: 5, focal: 800, cx: 320, cy: 200 });

/** Its eye and axes in the world: out on the off side (+x), tipped down so the middle of the pitch is at cy. */
function sideAxes() {
  const a = Math.atan2(SIDE.height, SIDE.distance);
  return {
    eye: v3(SIDE.distance, SIDE.height, MID_PITCH),
    forward: v3(-Math.cos(a), -Math.sin(a), 0),
    right: v3(0, 0, 1),
  };
}

/** The side-on camera in the map for the bowler bowling from `end`, at `scale` times the detail. */
export function sideCamera(end, scale = 1) {
  return pinhole({
    ...turned(end, sideAxes()),
    fx: SIDE.focal * scale,
    fy: SIDE.focal * scale,
    cx: SIDE.cx * scale,
    cy: SIDE.cy * scale,
    w: 640 * scale,
    h: 360 * scale,
  });
}

/** The side-on camera for the wide view's drawing (render/camera.js), like tvWideCamera. */
export function sideWideCamera() {
  const { eye, forward, right } = sideAxes();
  const f = SIDE.focal;
  const cam = pinhole({ eye, forward, right, fx: f, fy: f, cx: SIDE.cx, cy: SIDE.cy, w: 640, h: 360 });
  return {
    tv: true,
    side: true,
    project(x, y, z) {
      const p = cam.project(v3(x, y, z));
      if (!p) return { x: SIDE.cx, y: -999, s: 0 };
      return { x: p.x, y: p.y, s: (1.8 * (f / p.depth)) / 11.6 };
    },
    unproject(sx, sy) {
      const d = cam.ray(sx, sy);
      const t = d.y < -1e-9 ? -eye.y / d.y : 1e6;
      return { x: eye.x + d.x * t, z: eye.z + d.z * t };
    },
  };
}

/**
 * The walk-outs' gate camera (scenes/walk-out.js): low on the grass inside the fence, a little to one side of
 * the gate the players come through, looking back at it and the pavilion (or stand) behind. It's fixed to the
 * ground, so it's the same whichever end is bowling. `gate`: { bearing } from venue-map.js gateOf.
 */
export const GATE = Object.freeze({ out: 15, aside: 9, height: 1.5, aim: 2.6, focal: 600, cx: 320, cy: 180 });

/** The gate camera in the map's own frame for a ground whose fence is `fence` m out, at `scale` times the detail. */
export function gateCamera(gate, fence, scale = 1) {
  const rad = (b) => (b * Math.PI) / 180;
  const at = (bearing, radius, y) => v3(Math.sin(rad(bearing)) * radius, y, Math.cos(rad(bearing)) * radius);
  const eye = at(gate.bearing + GATE.aside, fence - GATE.out, GATE.height);
  const target = at(gate.bearing, fence, GATE.aim);
  const d = v3(target.x - eye.x, target.y - eye.y, target.z - eye.z);
  const len = Math.hypot(d.x, d.y, d.z);
  const forward = v3(d.x / len, d.y / len, d.z / len);
  const flat = Math.hypot(forward.x, forward.z);
  const right = v3(forward.z / flat, 0, -forward.x / flat);
  return pinhole({
    eye,
    forward,
    right,
    fx: GATE.focal * scale,
    fy: GATE.focal * scale,
    cx: GATE.cx * scale,
    cy: GATE.cy * scale,
    w: 640 * scale,
    h: 360 * scale,
  });
}
