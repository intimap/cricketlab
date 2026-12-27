import { bleed } from "../../engine/bleed.js";
import { PITCH_LENGTH } from "../../sim/geometry.js";

/**
 * The poster's close camera: a plain pinhole behind the stumps, looking level, with its picture slid up or down so
 * the pitch fills the frame. In render/camera.js's terms, so every marker and the ball's ring land where the poster
 * draws the pitch. It can look from several heights (scenes/camera-height.js): the lowest has the horizon in shot,
 * with sky for the sun; from higher up the pitch is longer on screen, so the ball's length and distance read better.
 */
const lensAt = (height, focal, horizonY) =>
  Object.freeze({
    horizonY,
    cameraZ: 7.6,
    lateralGain: focal,
    heightGain: focal,
    depthGain: focal * height,
    widen: false,
  });
/** Metres up, focal length (px), and the horizon's row: each keeps the near stumps at the foot of the picture. */
export const CLOSE_HEIGHTS = [
  lensAt(2.9, 600, 92),
  lensAt(3.4, 600, 54),
  lensAt(3.9, 600, 16),
  lensAt(4.7, 560, -22),
  lensAt(5.7, 500, -44),
];
/** The lowest, which the others are measured from. */
export const [POSTER_LENS] = CLOSE_HEIGHTS;

let lens = POSTER_LENS;
export const setCloseHeight = (i) => (lens = CLOSE_HEIGHTS[i] ?? POSTER_LENS);
/** The close camera's lens as it's set now. */
export const closeLens = () => lens;

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const less = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const length = (a) => Math.hypot(a.x, a.y, a.z) || 1;
const scaled = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });

/**
 * A camera as the printer takes it: its eye and axes in the world (unit vectors), its focal length and the
 * point it's centred on in the 640 x 360 frame (px), and how near and far it sees (m).
 */
export function pinhole({ eye, forward, right, f, cx = 320, cy = 180, near = 0.3, far = 6500 }) {
  return { eye, forward, right, up: cross(forward, right), f, cx, cy, near, far };
}

/** That close camera: up the pitch from the striker's end, or down it from the bowler's. */
export function closePinhole(fromBowler) {
  const back = lens.cameraZ;
  const way = fromBowler ? -1 : 1;
  return pinhole({
    eye: { x: 0, y: lens.depthGain / lens.heightGain, z: fromBowler ? PITCH_LENGTH + back : -back },
    forward: { x: 0, y: 0, z: way },
    right: { x: way, y: 0, z: 0 },
    f: lens.heightGain,
    cy: lens.horizonY,
  });
}

/** A camera at `eye` looking at `target`, level. */
export function lookFrom(eye, target, f = POSTER_LENS.heightGain, cy = 180) {
  const to = less(target, eye);
  const forward = scaled(to, 1 / length(to));
  const flat = Math.hypot(forward.x, forward.z) || 1;
  return pinhole({ eye, forward, right: { x: forward.z / flat, y: 0, z: -forward.x / flat }, f, cy });
}

/** The part of a camera's frame a turning, zooming window shows (render/camera.js setWideView). */
export const through = (cam, v) => ({
  ...cam,
  f: cam.f * v.zoom,
  cx: (cam.cx - v.cx) * v.zoom + 320,
  cy: (cam.cy - v.cy) * v.zoom + 180,
});

/** How far in front of a camera a point is (m), and how many screen px a metre is there. */
export const depthOf = (cam, p) => dot(less(p, cam.eye), cam.forward);
export const pixelsPerMetre = (cam, p) => cam.f / Math.max(cam.near, depthOf(cam, p));

/** Where a camera shows a point: { x, y, depth } in the 640 x 360 frame, or null behind it. */
export function pictured(cam, p) {
  const d = less(p, cam.eye);
  const depth = dot(d, cam.forward);
  if (depth < cam.near) return null;
  return { x: cam.cx + (cam.f * dot(d, cam.right)) / depth, y: cam.cy - (cam.f * dot(d, cam.up)) / depth, depth };
}

/** Where on the ground (y = 0) frame point (x, y) looks, no further off than `most` m. */
export function groundUnder(cam, x, y, most) {
  const a = (x - cam.cx) / cam.f;
  const b = (cam.cy - y) / cam.f;
  const { eye, forward, right, up } = cam;
  const ray = (k) => right[k] * a + up[k] * b + forward[k];
  const t = ray("y") < -1e-4 ? Math.min(most, -eye.y / ray("y")) : most;
  return { x: eye.x + ray("x") * t, y: 0, z: eye.z + ray("z") * t };
}

/** World to clip space (column-major, for WebGL), showing `rows` rows of the frame from row `top`, and `half` px either side of its middle. */
export function cameraMatrix(cam, top = 0, rows = 360, half = 320 + bleed) {
  const { eye, right, up, forward, near, far } = cam;
  const sx = cam.f / half;
  const sy = (cam.f * 2) / rows;
  const shiftX = (cam.cx - 320) / half;
  const shiftY = 1 - ((cam.cy - top) * 2) / rows;
  const a = (far + near) / (far - near);
  const m = [];
  for (const k of ["x", "y", "z"])
    m.push(sx * right[k] + shiftX * forward[k], sy * up[k] + shiftY * forward[k], a * forward[k], forward[k]);
  const depth = -dot(eye, forward);
  m.push(-sx * dot(eye, right) + shiftX * depth, -sy * dot(eye, up) + shiftY * depth);
  m.push(a * depth - (2 * far * near) / (far - near), depth);
  return new Float32Array(m);
}

export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};
const dots = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crossed = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The view from the light (a unit vector towards it): a box `half` metres each way round `centre`. */
export function lightMatrix(light, centre, half) {
  const ahead = light.map((v) => -v);
  const right = unit(crossed([0, 1, 0], ahead));
  const up = crossed(ahead, right);
  const m = [];
  for (let i = 0; i < 3; i++) m.push(right[i] / half, up[i] / half, ahead[i] / half, 0);
  m.push(-dots(right, centre) / half, -dots(up, centre) / half, -dots(ahead, centre) / half, 1);
  return new Float32Array(m);
}
