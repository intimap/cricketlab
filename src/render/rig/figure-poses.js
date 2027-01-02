import { add3, v3 } from "./vec3.js";
import { trunk, leg, arm, skeletonOf, plantedPelvis, shoulderFor, RAD } from "./skeleton.js";
import * as life from "./figure-life.js";
import { walk, run, sprint, PLAIN_STRIDE } from "./figure-gait.js";
import * as field from "./figure-fielding.js";
import * as appeals from "./figure-appeals.js";
import { keeperWaiting } from "./figure-keeper.js";
import * as signals from "./figure-signals.js";
import { pose, ELBOWS_OUT, mixSpecs } from "./figure-moves.js";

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

const POSES = {
  stand: (t, own, rest) => life.standing(t, rest),
  walk,
  run,
  sprint,
  keeper: (t) => life.keeper(t),
  // Come up from his crouch with the ball.
  keeperUp: (t) => mixSpecs(life.keeper(t), life.KEEPER_UP, 1),
  keeperWaiting,
  ready: (t) => life.ready(t),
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
  celebrate: (t, own, rest) => life.celebrate(t, rest),
  // The bowler's own celebration.
  wicket: (t, own) => life.wicket(t, own),
  // The bowler's appeal, the others' (`rest`: which way each goes up), and an umpire having none of it.
  appeal: (t) => appeals.appeal(t),
  shout: (t, own, rest) => appeals.shout(t, rest),
  unmoved: appeals.unmoved,
  outFinger: (t) => life.outFinger(t),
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
  throw: field.throwing,
  flick: field.flicking,
  release: () => field.throwing(field.RELEASE),
  fieldDive: field.diving,
  down: () => field.diving(1),
  getUp: field.rising,
  // Hands to the ball, and bringing it in, `rest` m up.
  take: (t, own, rest) => field.taking(rest),
  catch: (p, own, rest) => field.gathering(p, rest),
  breakStumps: field.breaking,
  // The umpire's signals, and what people make of it all (rig/figure-signals.js).
  four: signals.signalFour,
  six: signals.signalSix,
  wide: signals.signalWide,
  noBall: signals.signalNoBall,
  bye: signals.signalBye,
  legBye: signals.signalLegBye,
  tvBox: signals.signalTvBox,
  crossArms: signals.signalCrossArms,
  overturned: signals.signalOverturned,
  applaud: signals.applaud,
  rueful: signals.rueful,
  huddle: signals.huddle,
  dismissed: signals.dismissed,
  crumpled: signals.crumpled,
  raiseBat: signals.raiseBat,
  leanOnBat: signals.leaning,
};

/** Every pose the figures know. */
export const FIGURE_POSES = Object.keys(POSES);

/**
 * The spec for `name` at `phase`: 0..1 through a throw, dive or catch, strides for a gait, seconds for the rest
 * (rig/figure-life.js). `own` is how he runs (rig/figure-gait.js strideOf), `rest` how he stands or celebrates.
 * Unknown names stand.
 */
export function figureSpec(name, phase = 0, own = PLAIN_STRIDE, rest = undefined) {
  return (POSES[name] ?? POSES.stand)(phase, own, rest);
}

/** The spec mirrored left for right: a dive to his left, say. */
export function mirrorSpec(s) {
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
export function figureSkeleton(name, phase, body, facing = 0, side = 1, tweak = null, own, rest) {
  let spec = figureSpec(name, phase, own, rest);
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
export function turned(s, deg) {
  if (!deg) return s;
  const c = Math.cos(deg * RAD);
  const n = Math.sin(deg * RAD);
  const out = {};
  for (const [name, p] of Object.entries(s)) out[name] = v3(p.x * c - p.z * n, p.y, p.x * n + p.z * c);
  return out;
}
