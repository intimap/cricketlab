import { lookFrom } from "../render/poster/lens.js";
import { SHOW, between, clamp01 } from "../render/review/review-times.js";
import { PITCH_LENGTH } from "../sim/geometry.js";

/**
 * The LBW review's cameras (scenes/review-show.js), in the world: high behind the bowler for the replay, then without a
 * cut down beside the pitch, along with the ball into the stumps, and round behind them. And the one on the umpire.
 */

const rad = (d) => (d * Math.PI) / 180;

/**
 * The flight, as orbits round what's watched: `t` (s into the review), `at` { x, y, z }, `yaw` (0 the bowler's side, a
 * quarter turn square on), `lift`, `dist` (m), `f` (focal length, px). `x: 1` at the start of the path puts it on the ball.
 */
const FLIGHT = [
  { t: SHOW.scanned, at: [0, 0.55, 2.5], yaw: 0, lift: 9, dist: 23, f: 1500 },
  { t: 5.95, at: [0, 0.45, 2.1], yaw: 24, lift: 13, dist: 9, f: 800 },
  { t: 6.8, at: [0, 0.4, 0.7], yaw: 58, lift: 11, dist: 4.2, f: 620 },
  { t: SHOW.arrives, at: [0, 0.42, 0.1], yaw: 92, lift: 8, dist: 2.7, f: 600 },
  { t: 8.4, at: [0, 0.45, 0], yaw: 158, lift: 11, dist: 2.35, f: 600 },
  { t: SHOW.umpire, at: [0, 0.46, 0], yaw: 171, lift: 13, dist: 2.2, f: 600 },
];

/** A smooth curve through four values, `k` of the way from b to c. */
const curve = (a, b, c, d, k) => {
  const [m, n] = [(c - a) / 2, (d - b) / 2];
  return b + m * k + (3 * (c - b) - 2 * m - n) * k * k + (2 * (b - c) + m + n) * k * k * k;
};

/** The flight's orbit at `t`, never stopping between its marks. */
function flightAt(t) {
  const last = FLIGHT.length - 1;
  const i = Math.max(
    0,
    Math.min(
      last - 1,
      FLIGHT.findLastIndex((s) => s.t <= t),
    ),
  );
  const k = clamp01((t - FLIGHT[i].t) / (FLIGHT[i + 1].t - FLIGHT[i].t));
  const four = [FLIGHT[Math.max(0, i - 1)], FLIGHT[i], FLIGHT[i + 1], FLIGHT[Math.min(last, i + 2)]];
  const of = (get) => curve(...four.map(get), k);
  // (Distances and lenses by ratio, so it closes in evenly.)
  return {
    at: { x: of((s) => s.at[0]), y: of((s) => s.at[1]), z: of((s) => s.at[2]) },
    yaw: rad(of((s) => s.yaw)),
    lift: rad(of((s) => s.lift)),
    dist: Math.exp(of((s) => Math.log(s.dist))),
    f: Math.exp(of((s) => Math.log(s.f))),
  };
}

/** The camera at `t` s into the review, flying round on the side `side` (1 or -1, the world's x). */
export function trackingCamera(t, side) {
  const { at, yaw, lift, dist, f } = flightAt(t);
  const flat = Math.cos(lift) * dist;
  const eye = { x: at.x + side * Math.sin(yaw) * flat, y: at.y + Math.sin(lift) * dist, z: at.z + Math.cos(yaw) * flat };
  return lookFrom(eye, at, f);
}

/** On the umpire standing at `x` (the world), closing in on him over `time` s. */
export function umpireCamera(x, t, time) {
  const way = Math.PI - 0.4 * (Math.sign(x) || 1);
  const z = PITCH_LENGTH + 2.4;
  const dist = 5.4 - 0.5 * between(0, time, t);
  const eye = { x: x + Math.sin(way) * dist, y: 1.5, z: z + Math.cos(way) * dist };
  return lookFrom(eye, { x, y: 1.52, z }, 640);
}
