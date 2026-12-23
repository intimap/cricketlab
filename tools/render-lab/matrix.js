// The little matrix maths the 3D options need. Matrices are column-major, as WebGL wants them.
export const NEAR = 0.15;
export const FAR = 600;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

/** Right, up and ahead for a camera at `eye` looking at `at` (x is right when looking up the pitch). */
function axes(eye, at) {
  const ahead = unit(sub(at, eye));
  const right = unit(cross([0, 1, 0], ahead));
  return { ahead, right, up: cross(ahead, right) };
}

/** A camera { eye, at, fov (degrees, top to bottom) }: its matrix, and the sky's three directions. */
export function lens({ eye, at, fov }, aspect) {
  const { ahead, right, up } = axes(eye, at);
  const t = Math.tan((fov * Math.PI) / 360);
  const sx = 1 / (t * aspect);
  const sy = 1 / t;
  const a = (FAR + NEAR) / (FAR - NEAR);
  const b = (-2 * FAR * NEAR) / (FAR - NEAR);
  const view = [];
  for (let i = 0; i < 3; i++) view.push(right[i] * sx, up[i] * sy, ahead[i] * a, ahead[i]);
  view.push(-dot(right, eye) * sx, -dot(up, eye) * sy, -dot(ahead, eye) * a + b, -dot(ahead, eye));
  return {
    view: new Float32Array(view),
    ahead,
    across: right.map((v) => v * t * aspect),
    upward: up.map((v) => v * t),
  };
}

/** The view from the light (a unit vector towards it): a box `half` metres each way round `centre`. */
export function sunView(sun, centre, half) {
  const { ahead, right, up } = axes(
    centre.map((v, i) => v + sun[i] * 60),
    centre,
  );
  const view = [];
  for (let i = 0; i < 3; i++) view.push(right[i] / half, up[i] / half, ahead[i] / half, 0);
  view.push(-dot(right, centre) / half, -dot(up, centre) / half, -dot(ahead, centre) / half, 1);
  return new Float32Array(view);
}
