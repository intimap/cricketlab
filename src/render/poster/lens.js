import { PITCH_LENGTH } from "../../sim/geometry.js";

/**
 * The poster's close camera: a plain pinhole behind the stumps with the horizon lower than the paintings', so
 * there's sky for the sun. In render/camera.js's terms, so every marker and the ball's ring land where the
 * poster draws the pitch.
 */
const FOCAL = 600;
const EYE_HEIGHT = 2.9;
export const POSTER_LENS = Object.freeze({
  horizonY: 92,
  cameraZ: 7.6,
  lateralGain: FOCAL,
  heightGain: FOCAL,
  depthGain: FOCAL * EYE_HEIGHT,
  widen: false,
});

const NEAR = 0.3;
const FAR = 600;

/** Where that camera is and which way it looks: +1 up the pitch from the striker's end, -1 from the bowler's. */
export function posterEye(fromBowler) {
  const back = POSTER_LENS.cameraZ;
  return fromBowler ? { x: 0, y: EYE_HEIGHT, z: PITCH_LENGTH + back, way: -1 } : { x: 0, y: EYE_HEIGHT, z: -back, way: 1 };
}

/**
 * World to clip space (column-major, for WebGL), showing `rows` rows of the 640-wide screen from row `top`.
 * The eye doesn't pitch: rows just slide, so a tilt is a different `top`.
 */
export function posterMatrix(fromBowler, top, rows) {
  const { y, z, way } = posterEye(fromBowler);
  const sx = (FOCAL / 320) * way;
  const sy = (FOCAL * 2) / rows;
  const shift = 1 - ((POSTER_LENS.horizonY - top) * 2) / rows;
  const a = (FAR + NEAR) / (FAR - NEAR);
  const b = (-2 * FAR * NEAR) / (FAR - NEAR);
  // Depth along the camera's way is d = way * (z - eye.z).
  const d0 = -way * z;
  return new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, way * shift, way * a, way, 0, d0 * shift - y * sy, d0 * a + b, d0]);
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

/** The view from the light (a unit vector towards it): a box `half` metres each way round `centre`. */
export function lightMatrix(light, centre, half) {
  const ahead = light.map((v) => -v);
  const right = unit(cross([0, 1, 0], ahead));
  const up = cross(ahead, right);
  const m = [];
  for (let i = 0; i < 3; i++) m.push(right[i] / half, up[i] / half, ahead[i] / half, 0);
  m.push(-dot(right, centre) / half, -dot(up, centre) / half, -dot(ahead, centre) / half, 1);
  return new Float32Array(m);
}
