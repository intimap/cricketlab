import { add3, v3 } from "./vec3.js";
import { trunk, leg, arm, skeletonOf, plantedPelvis, shoulderFor, RAD } from "./skeleton.js";
import { pose, ELBOWS_BACK, ELBOWS_OUT, THROW, DIVE, CATCH, keyframes, mixSpecs } from "./figure-moves.js";

export { mixSpecs };

/**
 * Everyone but the striker and the bowler's run-up (fielders, keeper, umpires, the non-striker, runners) posed
 * on the shared skeleton. A pose says where the pelvis, feet and hands go, in metres for a reference-height
 * player facing 0, as [right, up, forward] from the ground under him; the skeleton (rig/skeleton.js) works out
 * knees and elbows. Moves with a phase (a throw, a dive, a catch) are keyframes eased between, so nothing snaps.
 *
 * A spec: { pelvis, hips, shoulders, pitch, roll, feet: [left, right], hands: [left, right],
 *           elbows?: [left, right] (where each elbow bends towards, from its shoulder), bat?: (the bat's way),
 *           curl?: the back's bend (degrees, minus arches), look: [turn, nod] (degrees), toes: [left, right]
 *           (degrees pointed), fingers: [left, right] ([right, up, forward, weight]) }.
 */

/** Walking, running at the camera, or sprinting side-on: legs and arms swinging against each other. */
function gait(phase, g) {
  const a = phase * Math.PI * 2;
  const s = Math.sin(a);
  const c = Math.cos(a);
  // A foot lifts as it swings forward (and its heel kicks up behind, running).
  const lift = (forward, back) => g.lift * Math.max(0, forward) + g.heel * Math.max(0, back);
  // His weight goes over whichever foot is down (the left while it moves back under him, cos < 0), the hips
  // turning with the leading leg and the shoulders against them.
  return pose({
    pelvis: [g.sway * c, g.height - g.bob * Math.abs(c), 0.04 * g.lean],
    hips: g.twist * s,
    shoulders: -g.twist * 0.7 * s,
    pitch: g.lean * 10,
    roll: -g.sway * c * 60,
    feet: [
      [-0.12, lift(c, -s), g.stride * s],
      [0.12, lift(-c, s), -g.stride * s],
    ],
    hands: [
      [-0.22, g.hand, -g.swing * s + g.carry],
      [0.22, g.hand, g.swing * s + g.carry],
    ],
    // Heel to toe: the foot ahead lands on its heel, toes up; the one behind pushes off its toes.
    toes: [g.push * Math.max(0, -s) - g.strike * Math.max(0, s), g.push * Math.max(0, s) - g.strike * Math.max(0, -s)],
  });
}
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

const POSES = {
  stand: () => pose({}),
  walk: (p) => gait(p, WALK),
  run: (p) => ({ ...gait(p, RUN), bat: [0, -0.5, 1] }),
  sprint: (p) => gait(p, SPRINT),
  // Crouched behind the stumps, gloves together low in front.
  keeper: () =>
    pose({
      pelvis: [0, 0.52, 0],
      pitch: 28,
      look: [0, -12],
      // Gloves open to the ball, fingers forward and down.
      fingers: [
        [0, -0.3, 1, 0.6],
        [0, -0.3, 1, 0.6],
      ],
      feet: [
        [-0.32, 0, 0.04],
        [0.32, 0, 0.04],
      ],
      hands: [
        [-0.07, 0.36, 0.45],
        [0.07, 0.36, 0.45],
      ],
      elbows: ELBOWS_OUT,
    }),
  // A fielder set as the bowler runs in: knees bent, hands on his thighs.
  ready: () =>
    pose({
      pelvis: [0, 0.82, 0],
      pitch: 30,
      // Bent over, but his eyes up on the batter.
      look: [0, -15],
      feet: [
        [-0.28, 0, 0],
        [0.28, 0, 0],
      ],
      hands: [
        [-0.17, 0.62, 0.3],
        [0.17, 0.62, 0.3],
      ],
      elbows: ELBOWS_OUT,
    }),
  bound: () =>
    pose({
      pelvis: [0, 1.15, 0],
      feet: [
        [-0.12, 0.3, -0.05],
        [0.15, 0.45, 0.2],
      ],
      hands: [
        [-0.4, 1.85, 0.05],
        [0.38, 1.9, 0.15],
      ],
      elbows: ELBOWS_OUT,
    }),
  follow: () =>
    pose({
      pelvis: [0, 0.88, 0.1],
      shoulders: -25,
      pitch: 28,
      feet: [
        [-0.2, 0, 0.4],
        [0.18, 0.15, -0.35],
      ],
      hands: [
        [-0.35, 0.9, -0.1],
        [-0.15, 0.75, 0.5],
      ],
    }),
  // Arms up, bouncing on his toes.
  celebrate: (p) => {
    const hop = 0.08 * Math.max(0, Math.sin(p * Math.PI * 2));
    return pose({
      pelvis: [0, 0.98 + hop, 0],
      feet: [
        [-0.16, hop, 0],
        [0.16, hop, 0],
      ],
      hands: [
        [-0.42, 2.08 + hop, 0.1],
        [0.42, 2.08 + hop, 0.1],
      ],
      elbows: ELBOWS_OUT,
    });
  },
  appeal: () =>
    pose({
      pelvis: [0, 0.92, 0.05],
      pitch: 12,
      feet: [
        [-0.2, 0, 0.15],
        [0.2, 0, -0.1],
      ],
      hands: [
        [-0.2, 2.12, 0.28],
        [0.45, 1.2, 0.35],
      ],
      elbows: ELBOWS_OUT,
    }),
  // The umpire's finger: his right arm straight up.
  outFinger: () =>
    pose({
      hands: [
        [-0.26, 0.78, 0.03],
        [0.14, 2.1, 0.16],
      ],
      elbows: [ELBOWS_BACK[0], ELBOWS_OUT[1]],
    }),
  // A batter flat out for his crease: low, legs trailing, the bat stretched out ahead along the turf.
  dive: () =>
    pose({
      pelvis: [0, 0.32, 0],
      pitch: 80,
      toes: [45, 45],
      look: [0, -30],
      feet: [
        [-0.15, 0.04, -0.92],
        [0.15, 0.1, -0.88],
      ],
      hands: [
        [-0.12, 0.14, 1.18],
        [0.14, 0.16, 1.12],
      ],
      elbows: [
        [-0.3, 0.3, 0],
        [0.3, 0.3, 0],
      ],
      bat: [0, -0.05, 1],
    }),
  throw: (p) => keyframes(THROW, p),
  release: () => keyframes(THROW, 0.45),
  fieldDive: (p) => keyframes(DIVE, p),
  down: () => keyframes(DIVE, 1),
  catch: (p) => keyframes(CATCH, p),
};

/** Every pose the figures know. */
export const FIGURE_POSES = Object.keys(POSES);

/** The spec for `name` at `phase` (0..1 for moves, a running cycle count for gaits); unknown names stand. */
export function figureSpec(name, phase = 0) {
  return (POSES[name] ?? POSES.stand)(phase);
}

/** The spec mirrored left for right: a dive to his left, say. */
function mirrorSpec(s) {
  const flip = ([r, ...rest]) => [-r, ...rest];
  return {
    ...s,
    pelvis: flip(s.pelvis),
    hips: -s.hips,
    shoulders: -s.shoulders,
    roll: -s.roll,
    hipRoll: -s.hipRoll,
    feet: [flip(s.feet[1]), flip(s.feet[0])],
    hands: [flip(s.hands[1]), flip(s.hands[0])],
    elbows: [flip(s.elbows[1]), flip(s.elbows[0])],
    bat: s.bat && flip(s.bat),
    look: [-s.look[0], s.look[1]],
    toes: [s.toes[1], s.toes[0]],
    fingers: [flip(s.fingers[1]), flip(s.fingers[0])],
  };
}

/**
 * A figure's joints (rig/skeleton.js JOINTS) for pose `name` at `phase`, for `body` (rig/body.js), turned to
 * face `facing` degrees (rig/skeleton.js: 0 towards the batter's end, 90 towards +x), mirrored if `side` is -1. Positions are from the ground under him; `bat` is the way a carried bat points.
 * `tweak`: an optional change to the spec before it's built (a walk-out's hands to his helmet: render/walk-out-poses.js).
 */
export function figureSkeleton(name, phase, body, facing = 0, side = 1, tweak = null) {
  let spec = figureSpec(name, phase);
  if (tweak) spec = tweak(spec);
  if (side < 0) spec = mirrorSpec(spec);
  const k = body.k;
  const at = ([r, up, fwd]) => v3(r * k, up * k, -fwd * k);
  const foot = ([r, up, fwd]) => v3(r * k, up, -fwd * k);
  const pelvis = plantedPelvis(
    v3(spec.pelvis[0] * k, spec.pelvis[1], -spec.pelvis[2] * k),
    spec.hips,
    [
      [foot(spec.feet[0]), -1],
      [foot(spec.feet[1]), 1],
    ],
    body,
  );
  const t = trunk({ ...spec, pelvis }, body);
  const legs = {
    left: leg(t, t.hipL, foot(spec.feet[0]), -1, body, spec.toes[0]),
    right: leg(t, t.hipR, foot(spec.feet[1]), 1, body, spec.toes[1]),
  };
  // Each shoulder rides on its collarbone towards where its hand goes; the arm reaches from there.
  const fingers = ([x, y, z, w]) => [x, y, -z, w];
  const reach = (side, i) => {
    const target = at(spec.hands[i]);
    const shoulder = shoulderFor(t, side, target, body);
    return arm(shoulder, target, add3(shoulder, at(spec.elbows[i])), body, fingers(spec.fingers[i]));
  };
  const arms = { left: reach(-1, 0), right: reach(1, 1) };
  const s = skeletonOf(t, legs, arms);
  s.bat = spec.bat ? at(spec.bat) : v3(0, -1, -0.18);
  return turned(s, facing);
}

/** Every joint and direction turned `deg` about the vertical through the ground point. */
function turned(s, deg) {
  if (!deg) return s;
  const c = Math.cos(deg * RAD);
  const n = Math.sin(deg * RAD);
  const out = {};
  for (const [name, p] of Object.entries(s)) out[name] = v3(p.x * c - p.z * n, p.y, p.x * n + p.z * c);
  return out;
}
