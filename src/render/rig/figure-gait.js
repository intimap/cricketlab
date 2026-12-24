import { pose } from "./figure-moves.js";
import { BUILDS } from "../skins.js";

/**
 * Walking, running and sprinting for everyone on the shared skeleton (rig/figure-poses.js), and how each player
 * does it: a heavy man runs shorter, flatter and with more roll, a tall one lopes, and on top of that everyone
 * has habits of his own (how high he carries his arms, how upright he runs), the same every time he's seen.
 */

const WALK = {
  push: 15,
  strike: 8,
  sway: 0.035,
  twist: 6,
  stride: 0.22,
  lift: 0.07,
  heel: 0.03,
  height: 0.97,
  bob: 0.02,
  lean: 0.2,
  swing: 0.15,
  hand: 0.8,
  carry: 0.02,
};
const RUN = {
  push: 30,
  strike: 10,
  sway: 0.02,
  twist: 9,
  stride: 0.32,
  lift: 0.22,
  heel: 0.12,
  height: 0.95,
  bob: 0.04,
  lean: 1,
  swing: 0.24,
  hand: 1.02,
  carry: 0.12,
};
const SPRINT = {
  push: 40,
  strike: 6,
  sway: 0.012,
  twist: 12,
  stride: 0.55,
  lift: 0.3,
  heel: 0.28,
  height: 0.95,
  bob: 0.05,
  lean: 1.4,
  swing: 0.32,
  hand: 1.0,
  carry: 0.1,
};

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

/** Legs and arms swinging against each other; `phase` counts strides, `g` is the gait, `own` how he does it. */
function gait(phase, g, own) {
  const a = phase * Math.PI * 2;
  const s = Math.sin(a);
  const c = Math.cos(a);
  const stride = g.stride * own.stride;
  const swing = g.swing * own.swing;
  const sway = g.sway * own.roll;
  const twist = g.twist * own.twist;
  // A foot lifts as it swings forward (and its heel kicks up behind, running).
  const lift = (forward, back) => (g.lift * Math.max(0, forward) + g.heel * Math.max(0, back)) * own.spring;
  const side = 0.22 + own.out;
  // An arm swinging forward comes across him and up; swinging back, out and down.
  const hand = (way, forward) => [
    way * (side - 0.22 * swing * forward),
    g.hand + own.hands + 0.3 * swing * forward,
    swing * forward + g.carry,
  ];
  // His weight goes over whichever foot is down (the left while it moves back under him, cos < 0), the hips
  // turning with the leading leg and the shoulders against them.
  return pose({
    pelvis: [sway * c, g.height - g.bob * own.spring * Math.abs(c), 0.04 * g.lean],
    hips: twist * s,
    shoulders: -twist * 0.7 * s,
    pitch: g.lean * 10 * own.lean,
    roll: -sway * c * 60,
    // His eyes stay on where he's going while his shoulders turn under them.
    look: [twist * 0.7 * s, 0],
    feet: [
      [-0.12, lift(c, -s), stride * s],
      [0.12, lift(-c, s), -stride * s],
    ],
    hands: [hand(-1, -s), hand(1, s)],
    // Heel to toe: the foot ahead lands on its heel, toes up; the one behind pushes off its toes.
    toes: [g.push * Math.max(0, -s) - g.strike * Math.max(0, s), g.push * Math.max(0, s) - g.strike * Math.max(0, -s)],
  });
}

export const walk = (phase, own = PLAIN_STRIDE) => gait(phase, WALK, own);
export const run = (phase, own = PLAIN_STRIDE) => ({ ...gait(phase, RUN, own), bat: [0, -0.5, 1] });
export const sprint = (phase, own = PLAIN_STRIDE) => gait(phase, SPRINT, own);
