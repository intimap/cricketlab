import { pose } from "./figure-moves.js";
import { BUILDS } from "../skins.js";

/**
 * Walking, running and sprinting for everyone on the shared skeleton (rig/figure-poses.js), as one stride that
 * changes with how fast he's going (m/s): a foot on the ground goes back under him at just that speed, so nobody
 * skates; then it's pushed off its toes, the heel kicks up and the knee drives through. Quicker, he's on the ground
 * for less of it, with both feet off it between strides, leans further and pumps his arms from bent elbows.
 *
 * And how each player does it: a heavy man runs shorter, flatter and with more roll, a tall one lopes, and on top of
 * that everyone has habits of his own (how high he carries his arms, how upright he runs), always the same.
 */

/** The usual speed (m/s) of each gait by name, for someone whose own isn't known. */
export const WALKING = 1.45;
export const RUNNING = 4.4;
export const SPRINTING = 7.6;

/**
 * The stride at these speeds, and between them: strides a second (both feet), the share of one each foot's down for,
 * and how much of the way it goes back it starts in front of him; how high his hips ride and bob (down over the
 * foot he's on when running, up over it walking); lean, twist, the sway onto each foot, the hips' drop to the other;
 * how high the heel kicks and the knee carries the foot through; the push off the toes and the toes-up landing; his
 * arms' swing either side of `rest`, and how bent his elbows are (degrees).
 */
const AT = [0, WALKING, 2.8, RUNNING, 6, 8.2];
const STRIDE = {
  cadence: [0.6, 1.0, 1.32, 1.44, 1.66, 2.05],
  down: [0.7, 0.6, 0.35, 0.265, 0.215, 0.185],
  ahead: [0.5, 0.46, 0.4, 0.38, 0.37, 0.36],
  height: [0.99, 0.948, 0.94, 0.93, 0.93, 0.93],
  bob: [0, -0.018, 0.026, 0.036, 0.036, 0.03],
  lean: [1, 3, 9, 14, 19, 25],
  twist: [1, 5, 7, 9, 11, 13],
  sway: [0.01, 0.03, 0.022, 0.016, 0.012, 0.01],
  drop: [0, 3.5, 4, 4, 4, 3],
  heel: [0.03, 0.12, 0.24, 0.38, 0.5, 0.62],
  knee: [0.02, 0.05, 0.12, 0.2, 0.28, 0.34],
  push: [5, 34, 38, 44, 48, 50],
  land: [0, 20, 8, 5, 0, -6],
  arms: [2, 22, 27, 33, 40, 48],
  rest: [2, 0, -12, -16, -18, -19],
  elbow: [15, 16, 70, 84, 90, 92],
};
/** How far the ankle's come up as the foot leaves the ground off its toes (m). */
const TIPTOE = 0.09;
const UPPER = 0.31;
const FOREARM = 0.34;

/** An ordinary mover: each number multiplies the gait's own, but `hands` (m higher) and `out` (m wider). */
export const PLAIN_STRIDE = { stride: 1, spring: 1, roll: 1, twist: 1, lean: 1, swing: 1, cadence: 1, hands: 0, out: 0 };

const strides = new Map();

/** A few steady numbers (-1..1) from his name, so his habits never change. */
function habits(name, count) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return Array.from({ length: count }, () => {
    h = Math.imul(h ^ (h >>> 13), 1540483477);
    h ^= h >>> 15;
    return ((h >>> 0) / 4294967295) * 2 - 1;
  });
}

/** How the player in `kit` (render/kit.js playerKit) runs; PLAIN_STRIDE for someone with no name. */
export function strideOf(kit) {
  if (!kit?.name) return PLAIN_STRIDE;
  const { name, height = 1.82, build = "average" } = kit;
  const key = `${name}|${height}|${build}`;
  let one = strides.get(key);
  if (!one) {
    const heavy = ((BUILDS[build] ?? 1) - 1) / 0.14;
    const tall = Math.max(-1, Math.min(1, (height - 1.82) / 0.12));
    const [a, b, c, d, e] = habits(name, 5);
    one = {
      stride: 1 - 0.09 * heavy + 0.07 * tall + 0.05 * a,
      spring: 1 - 0.22 * heavy + 0.1 * tall + 0.14 * b,
      roll: 1 + 0.6 * heavy + 0.3 * a,
      twist: 1 + 0.2 * heavy + 0.25 * c,
      lean: 1 + 0.45 * d,
      swing: 1 - 0.08 * heavy + 0.2 * c,
      cadence: 1 + 0.03 * heavy - 0.05 * tall + 0.04 * b,
      hands: 0.05 * e - 0.02 * heavy,
      out: 0.03 * heavy + 0.035 * d,
    };
    strides.set(key, one);
  }
  return one;
}

const RAD = Math.PI / 180;
const wrapped = (p) => p - Math.floor(p);
const smooth = (k) => k * k * (3 - 2 * k);

/** The stride at `speed`: STRIDE's numbers, eased from one speed to the next. */
function strideAt(speed) {
  const v = Math.min(AT.at(-1), Math.max(0, speed));
  let i = 0;
  while (i < AT.length - 2 && v > AT[i + 1]) i++;
  const k = (v - AT[i]) / (AT[i + 1] - AT[i]);
  const out = {};
  for (const name in STRIDE) out[name] = STRIDE[name][i] + (STRIDE[name][i + 1] - STRIDE[name][i]) * k;
  return out;
}

/** Strides a second at `speed` (m/s) for someone who runs like `own`: what his phase should be counted at. */
export const cadenceAt = (speed, own = PLAIN_STRIDE) => (strideAt(speed).cadence * own.cadence) / own.stride;

/** A value through [when, what] pairs, level at each. */
function through(keys, k) {
  let i = 0;
  while (i < keys.length - 2 && k > keys[i + 1][0]) i++;
  const [a, from] = keys[i];
  const [b, to] = keys[i + 1];
  return from + (to - from) * smooth(Math.min(1, Math.max(0, (k - a) / (b - a))));
}

/** One foot `p` (0..1) of the way through its stride from landing: { fwd, up, toes }; `sweep` is how far it goes back (m). */
function footAt(p, g, sweep, spring) {
  const front = sweep * g.ahead;
  const back = front - sweep;
  if (p < g.down) {
    // Down: back under him at the speed he's going, rolling from heel to toe and up onto the ball of the foot.
    const k = p / g.down;
    const off = smooth(Math.max(0, (k - 0.5) / 0.5));
    return { fwd: front - sweep * k, up: TIPTOE * off, toes: g.push * off - g.land * (1 - smooth(Math.min(1, k / 0.22))) };
  }
  // Through the air: it trails on a moment as the heel comes up, and is already coming back as it lands.
  const w = (p - g.down) / (1 - g.down);
  const pull = -0.3 * (sweep / g.down) * (1 - g.down);
  const w2 = w * w;
  const w3 = w2 * w;
  const fwd = back * (2 * w3 - 3 * w2 + 1) + front * (3 * w2 - 2 * w3) + pull * (w3 - 2 * w2 + w) + pull * (w3 - w2);
  return {
    fwd,
    up: through(
      [
        [0, TIPTOE],
        [0.34, Math.max(TIPTOE, g.heel * spring)],
        [0.72, g.knee * spring],
        [1, 0],
      ],
      w,
    ),
    toes: through(
      [
        [0, g.push],
        [0.3, g.push * 0.8],
        [0.7, 4],
        [1, -g.land],
      ],
      w,
    ),
  };
}

/**
 * What he's putting into it on top of a steady stride: `surge`, 1 getting away as hard as he can and -1 pulling up,
 * tips him into it or sits him back; `bank` leans him into a turn (degrees, to his right).
 */
export function leaning(spec, { surge = 0, bank = 0 }) {
  if (!surge && !bank) return spec;
  const tip = surge > 0 ? 13 * surge : 17 * surge;
  const [hx, hy, hz] = spec.pelvis;
  return {
    ...spec,
    // Braking, he sits back over his heels with his weight low; getting away, it's ahead of his feet.
    pelvis: [hx + bank * 0.004, hy - 0.05 * Math.abs(surge), hz + 0.07 * surge],
    pitch: spec.pitch + tip,
    curl: (spec.curl ?? spec.pitch * 0.4) + tip * 0.3,
    roll: spec.roll + bank,
    hands: spec.hands.map(([r, up, fwd]) => [r + bank * 0.008, up - 0.05 * Math.abs(surge), fwd + 0.1 * surge]),
  };
}

/** `phase` counts strides (0.5: his weight's over his left foot, 0: over his right), at `speed` (m/s). */
export function gait(phase, speed, own = PLAIN_STRIDE) {
  const g = strideAt(speed);
  const sweep = Math.min(1.05, (speed * g.down) / cadenceAt(speed, own));
  const left = phase - 0.5 + g.down / 2;
  const feet = [footAt(wrapped(left), g, sweep, own.spring), footAt(wrapped(left + 0.5), g, sweep, own.spring)];
  // 1 with the left foot furthest forward, -1 with the right; and 1 over the left foot, -1 over the right.
  const lead = Math.cos((left + 0.04) * Math.PI * 2);
  const over = -Math.cos(phase * Math.PI * 2);
  const twist = g.twist * own.twist;
  const height = g.height - g.bob * own.spring * Math.cos(phase * Math.PI * 4);
  const lean = g.lean * own.lean;
  const turn = -twist * 1.15 * lead;
  const shoulder = [height + 0.53 * Math.cos(lean * RAD), 0.6 * Math.sin(lean * RAD)];
  // Each arm swings from its shoulder against the leg below it, the elbow opening as it goes back.
  const arm = (way, forward) => {
    const upper = (g.rest + g.arms * own.swing * forward) * RAD;
    const bent = upper + Math.max(6, g.elbow + (g.elbow > 45 ? 10 : 7) * forward) * RAD;
    const across = Math.max(0, forward) * (g.elbow / 94) * 0.13;
    return {
      hand: [
        way * (0.24 + own.out - across),
        shoulder[0] + own.hands - UPPER * Math.cos(upper) - FOREARM * Math.cos(bent),
        shoulder[1] - way * 0.2 * Math.sin(turn * RAD) + UPPER * Math.sin(upper) + FOREARM * Math.sin(bent),
      ],
      elbow: [way * 0.3, -Math.cos(upper), Math.sin(upper) - 0.25],
    };
  };
  const arms = [arm(-1, -lead), arm(1, lead)];
  const width = 0.115 - 0.006 * Math.min(8, speed);
  return pose({
    pelvis: [-g.sway * own.roll * over, height, 0],
    hips: twist * lead,
    shoulders: turn,
    pitch: lean,
    curl: lean * 0.35,
    roll: g.sway * own.roll * over * 60,
    hipRoll: -g.drop * over,
    // His eyes stay on where he's going while his shoulders turn under them.
    look: [-turn, 0],
    feet: [
      [-width, feet[0].up, feet[0].fwd],
      [width, feet[1].up, feet[1].fwd],
    ],
    toes: [feet[0].toes, feet[1].toes],
    hands: arms.map((a) => a.hand),
    elbows: arms.map((a) => a.elbow),
    // Loosely closed hands going the way of the forearm, not hanging off the wrist.
    fingers: [
      [0, -1, 0.3, 0.12],
      [0, -1, 0.3, 0.12],
    ],
  });
}

export const walk = (phase, own = PLAIN_STRIDE) => gait(phase, own.speed ?? WALKING, own);
export const run = (phase, own = PLAIN_STRIDE) => ({ ...gait(phase, own.speed ?? RUNNING, own), bat: [0, -0.5, 1] });
export const sprint = (phase, own = PLAIN_STRIDE) => gait(phase, own.speed ?? SPRINTING, own);
