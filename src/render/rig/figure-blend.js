import { figureSpec, mirrorSpec } from "./figure-poses.js";
import { mixSpecs } from "./figure-moves.js";
import { mix3, v3 } from "./vec3.js";

/**
 * Going from one thing to the next without a snap: a fielder who was running and is now set, or down and then up,
 * eases from the pose he was last seen in. What each was doing is kept by name (`key`) for as long as time runs
 * on; a jump in time (a new ball, a cut, a replay starting) starts him afresh.
 */

/** How long (s) one pose takes to give way to the next, and the longest gap between frames that's still one move. */
const EASE = 0.24;
const GAP = 0.25;

/** The parts of a spec a pose may leave out, as the skeleton takes them. */
const whole = (spec) => ({ bat: [0, -1, 0.18], curl: spec.pitch * 0.4, ...spec });

const seen = new Map();

/**
 * `one` ({ pose, phase, side?, tweak?, own (rig/figure-gait.js strideOf), rest?, ease? (s, for
 * something too quick to come to slowly) }) at `now`, as the same figure with
 * a tweak that eases him out of whatever `key` was doing before.
 */
export function eased(key, now, one) {
  let spec = figureSpec(one.pose, one.phase, one.own, one.rest);
  if (one.tweak) spec = one.tweak(spec);
  if (one.side < 0) spec = mirrorSpec(spec);
  const last = seen.get(key);
  const going = last && now >= last.now && now - last.now < GAP;
  const same = going && last.pose === one.pose && last.rest === one.rest;
  const from = same ? last.from : going ? last.shown : null;
  const since = same ? last.since : now;
  const k = from ? (now - since) / (one.ease ?? EASE) : 1;
  const shown = k < 1 ? mixSpecs(whole(from), whole(spec), k * k * (3 - 2 * k)) : spec;
  seen.set(key, { now, pose: one.pose, rest: one.rest, from: k < 1 ? from : null, since, shown });
  return { ...one, side: 1, tweak: () => shown };
}

const strides = new Map();

/** How many strides `key` has run by `now`, at `rate` a second: added up, so a change of pace never jumps his legs. */
export function strideCount(key, now, rate, start = 0) {
  const last = strides.get(key);
  const gap = last ? now - last.now : -1;
  const count = gap >= 0 && gap < GAP ? last.count + gap * rate : start + now * rate;
  strides.set(key, { now, count });
  return count;
}

/** One set of joints `k` of the way to another (both rig/skeleton.js skeletons). */
export function mixJoints(a, b, k) {
  const out = {};
  for (const name of Object.keys(b)) out[name] = a[name] ? mix3(a[name], b[name], k) : b[name];
  return out;
}

/** A skeleton moved to stand over (0, 0) from `at`, and mirrored left for right when `arm` is -1. */
export function overOrigin(s, at, arm) {
  const out = {};
  for (const [name, p] of Object.entries(s)) {
    if (p?.y === undefined) continue;
    const joint = WAYS.has(name) ? p : v3(p.x - at.x, p.y, p.z - at.z);
    if (arm > 0) out[name] = joint;
    else if (name === "across") out[name] = v3(joint.x, -joint.y, -joint.z);
    else out[name.replace(/[LR]$/, (c) => (c === "L" ? "R" : "L"))] = v3(-joint.x, joint.y, joint.z);
  }
  return out;
}
const WAYS = new Set(["up", "chestUp", "neckUp", "headUp", "headFacing", "across", "facing", "hipFacing", "hipRight", "bat"]);
