import { clamp } from "../math.js";
import { RELEASE } from "../render/rig/figure-fielding.js";
import { CREASE, ENDS } from "../sim/geometry.js";
import { STRIKER_X } from "./batter-pose.js";

/**
 * What a fielder's hands are doing with the ball in play, timed to what the ball does (sim/ball-in-play.js): out to
 * it a moment before it arrives and at the height it comes, bringing it in, throwing so it leaves his hand when it's
 * thrown, breaking the stumps as they're broken; and a dive that gets there as the ball does, then up again. Null
 * when he's only running or waiting (scenes/figure-life.js). For all the looks that draw him close enough to see.
 */

/** He goes for the ball this long before it's in his hands (s), and dives this long before. */
const REACH_FOR = 0.34;
const DIVE_FOR = 0.24;
/** A dive: in the air and down, then lying there, then getting up (s): quicker if he's the ball to throw. */
const DIVE = 0.62;
const LIE = 0.3;
const UP = { slow: 0.62, quick: 0.42 };
/** Bringing the ball in (s), and how long he holds it out in front of him if there's no throw to make. */
const GATHER = 0.42;
/** His arm starts back this long before he's ready to throw; the least the rest of the wind-up takes; the follow-through (s). */
const READY = 0.16;
const WIND_UP = 0.12;
const FOLLOW = 0.5;
/** Moves over this fast are come to this quickly (s: render/rig/figure-blend.js). */
const QUICK = 0.1;
/** Nearer than this (m) he flicks it in underarm. */
const FLICK_FROM = 13;
/** Breaking the stumps: how long it takes (s) and how much of that's before they go. */
const BREAK = 0.55;
const BREAK_AT = 0.36;

const smooth = (k) => k * k * (3 - 2 * k);
/** From a to b: the way he'd face. */
const towards = (a, b) => ({ x: b.x - a.x, z: b.z - a.z });

/** The height a ball he's planned to get to will be at, or was when he got it. */
const heightOf = (spot) => clamp(spot?.y ?? 1.2, 0.1, 2.3);

/**
 * `f`'s move now: { pose, phase, rest?, side?, way? } (render/figures.js; `way` in the striker's frame), or null.
 * `cur` keeps when he dived and how high he took it, for this ball only.
 */
export function fieldingMove(cur, live, f) {
  const { t, plan, ball } = live;
  const notes = (cur.fielding ??= {});
  if (plan?.fielder === f.idx && !live.dead) {
    const due = plan.t - t;
    const note = { at: plan.t, height: heightOf(plan.point), dive: plan.dive ? diveSide(f, plan.point) : null };
    if (plan.dive && due < DIVE_FOR) notes[f.idx] = note;
    else if (due < REACH_FOR) {
      notes[f.idx] = note;
      // Still running to it, his hands go down for it as he gets there; the last of it he's still.
      const k = smooth(clamp(1 - due / REACH_FOR));
      return { pose: "take", phase: 0, rest: note.height, reach: k, way: towards(f.pos, ball.pos) };
    }
  }
  const note = notes[f.idx];
  const dived = note?.dive && diving(live, f, note);
  if (dived) return dived;
  const broke = breakingStumps(live, f);
  if (broke) return broke;
  const thrown = throwingNow(live, f, notes);
  if (thrown) return thrown;
  const since = t - f.stateAt;
  const has = ball.held === f.idx;
  if (has && f.state === "hold" && since < GATHER)
    return { pose: "catch", phase: since / GATHER, rest: note && t - note.at < 1 ? note.height : 1.2, way: watching(live, f) };
  if (f.state === "celebrate" && since < GATHER * 0.8 && has)
    return { pose: "catch", phase: since / GATHER, rest: note?.height ?? 1.2 };
  return null;
}

/** Where he looks with the ball in hand: the end he'll throw to. */
function watching(live, f) {
  const to = nextEnd(live, f);
  return Math.hypot(to.x - f.pos.x, to.z - f.pos.z) > 1.5 ? towards(f.pos, to) : undefined;
}

/** Which way he faces and dives to reach `point`: chest to the bat as near as may be, `side` 1 to his right. */
function diveSide(f, point) {
  let d = towards(f.pos, point);
  // Right on top of it, he goes the way he was running.
  if (Math.hypot(d.x, d.z) < 0.3 && f.heading != null) d = { x: Math.sin(f.heading), z: Math.cos(f.heading) };
  const bat = towards(f.pos, { x: STRIKER_X, z: CREASE });
  // His right, looking along `way`, is (way.z, -way.x): so facing (-d.z, d.x) it's on his right.
  const way = { x: -d.z, z: d.x };
  return way.x * bat.x + way.z * bat.z >= 0 ? { way, side: 1 } : { way: { x: d.z, z: -d.x }, side: -1 };
}

function diving(live, f, note) {
  const since = live.t - (note.at - DIVE_FOR);
  if (since < 0) return null;
  const { way, side } = note.dive;
  if (since < DIVE) return { pose: "fieldDive", phase: since / DIVE, way, side, ease: QUICK };
  // With the ball he's up and looking to throw; without it he takes his time (and once he's hurrying, he hurries).
  note.quick ||= live.ball.held === f.idx && !live.dead;
  const lie = note.quick ? 0.04 : LIE;
  if (since < DIVE + lie) return { pose: "down", phase: 1, way, side };
  const up = note.quick ? UP.quick : UP.slow;
  const k = (since - DIVE - lie) / up;
  return k < 1 && !(f.state === "throw") ? { pose: "getUp", phase: k, way, side } : null;
}

/** Winding up, letting go as the ball does, and following through; close in, an underarm flick. */
function throwingNow(live, f, notes) {
  const { throwing, held, atEnd } = live.ball;
  if (throwing?.fielder === f.idx) {
    // (It's still his throw once the ball's got there.)
    const { t0, dist, to } = throwing;
    notes.threw = { idx: f.idx, t0, from: Math.min(f.stateAt, t0 - WIND_UP) - READY, dist, to: { x: to.x, z: to.z } };
  }
  let it = notes.threw?.idx === f.idx && (f.state === "throw" || f.state === "crowHop") ? notes.threw : null;
  // With it in his hands and about to throw, he's already drawing his arm back.
  if (!it && held === f.idx && atEnd === null && !live.dead && live.t > live.pickupAt - READY) {
    const to = nextEnd(live, f);
    const dist = Math.hypot(to.x - f.pos.x, to.z - f.pos.z);
    it = { t0: live.pickupAt + WIND_UP, from: live.pickupAt - READY, dist, to };
  }
  if (!it) return null;
  const u = live.t - it.t0;
  if (u > FOLLOW) return null;
  const phase = u < 0 ? RELEASE * clamp((live.t - it.from) / (it.t0 - it.from)) : RELEASE + (1 - RELEASE) * (u / FOLLOW);
  return { pose: it.dist < FLICK_FROM ? "flick" : "throw", phase, ease: QUICK, way: towards(f.pos, it.to) };
}

/** The end he's most likely to throw to: where a batter's running to, or the nearer. */
function nextEnd(live, f) {
  const running = live.runners.filter((r) => r.target !== null);
  const far = (e) => Math.hypot(ENDS[e].x - f.pos.x, ENDS[e].z - f.pos.z) + (running.some((r) => r.target === e) ? 0 : 30);
  return ENDS[far(0) < far(1) ? 0 : 1];
}

/** The keeper, or whoever took the throw, whipping the bails off. */
function breakingStumps(live, f) {
  const how = live.wicket?.how;
  if (how !== "stumped" && how !== "runout") return null;
  const ev = live.events.find((e) => e.type === "runout" || e.type === "stumped");
  if (!ev || ev.fielder !== f.idx || ev.text === "direct hit") return null;
  const k = (live.t - ev.t) / BREAK + BREAK_AT;
  const end = ENDS[ev.end ?? 0];
  if (k >= 1.1 || Math.hypot(end.x - f.pos.x, end.z - f.pos.z) > 3) return null;
  return { pose: "breakStumps", phase: k, way: towards(f.pos, end) };
}
