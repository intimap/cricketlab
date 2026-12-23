import { keys, mouse } from "../engine/input.js";
import { lookFrom } from "../render/poster/lens.js";
import { CREASE, MID_PITCH, PITCH_LENGTH } from "../sim/geometry.js";
import { STRIKER_X } from "./batter-pose.js";

/**
 * The replays' free camera in the POSTER look (scenes/replay.js plays them; the pixel look keeps its three
 * painted angles). It flies itself: behind the ball down the pitch, chasing it off the bat, behind the stumps
 * for a throw, square on for the line decisions. The arrows, or a drag, turn it round what it's watching.
 *
 * A shot is an orbit: { target: { x, y, z } (the world, m), yaw (radians round it: 0 looks from the bowler's
 * side, a quarter turn from +x), lift (radians up), dist (m), f (focal length, px) }.
 */

const rad = (d) => (d * Math.PI) / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** How fast the arrows turn it (radians a second), and a drag (radians a px). */
const TURN = { yaw: rad(95), lift: rad(50) };
const DRAG = { yaw: rad(0.55), lift: rad(0.35) };
/** A press that moves less than this (px) is a tap, which skips the replay. */
const TAP = 6;
/** How far the camera may go: over the grass inside the fence unless it's above the stands, and never too low. */
const INSIDE = 69;
const OVER_STANDS = 16;
const LOWEST = 0.45;
/** How quickly it follows what it's watching, and swings and moves in or out (1/s). */
const FOLLOW = { target: 9, swing: 3.2 };

/** Is the ball, at `f`, on its way off the bat (or past it) rather than still on its way down the pitch? */
const struck = (f) => !!f.cur.contactDone && f.view === "wide";

/**
 * The shot for a taped frame `f`. `w` is viewFacing (the sim's x to the world's), `side` the side-on part's
 * focus (scenes/replay-side.js) or null, `from` the end the live view was at ("bat" or "bowl").
 */
export function replayShot(f, w, side, from = "bat") {
  const live = f.cur.play?.live;
  const world = (p) => ({ x: p.x * w, y: p.y ?? 0, z: p.z });
  if (side) {
    // Exactly square, in line with the crease that matters; or beside the ball down the pitch.
    if (!side.ball) return { target: { x: 0, y: 0.7, z: crease(side.end) }, yaw: rad(90), lift: rad(7), dist: 9.5, f: 600 };
    const z = live ? clamp(live.ball.pos.z, 0, PITCH_LENGTH) : PITCH_LENGTH;
    return { target: { x: 0, y: 0.8, z }, yaw: rad(90), lift: rad(8), dist: 13, f: 600 };
  }
  if (!struck(f)) {
    if (from === "bowl") return { target: { x: 0, y: 1, z: 5 }, yaw: rad(180 + 14 * w), lift: rad(12), dist: 12, f: 600 };
    // In behind the ball, down the pitch with it, looking at the batter.
    // From behind the bowler as he runs in.
    const z = ballOn(f)?.z ?? PITCH_LENGTH + 7;
    return { target: { x: 0, y: 1, z: 1.5 }, yaw: rad(-9), lift: rad(5.5), dist: clamp(z + 5.5, 8.5, 32), f: 640 };
  }
  const ball = live.ball;
  const at = world(ball.pos);
  if (ball.throwing && (ball.throwing.end === 0 || ball.throwing.end === 1)) {
    // Behind the stumps the throw's coming to.
    const stumps = { x: 0, z: ball.throwing.end === 0 ? 0 : PITCH_LENGTH };
    const thrown = world(ball.throwing.from);
    const target = { x: stumps.x + (at.x - stumps.x) * 0.15, y: 0.9, z: stumps.z + (at.z - stumps.z) * 0.15 };
    return { target, yaw: Math.atan2(stumps.x - thrown.x, stumps.z - thrown.z), lift: rad(13), dist: 9, f: 600 };
  }
  // Off the bat: after it, from the batter's side.
  const [dx, dz] = [at.x - STRIKER_X * w, at.z - CREASE];
  const v = ball.vel ? world(ball.vel) : { x: dx, z: dz };
  const yaw = Math.hypot(dx, dz) > 4 ? Math.atan2(-dx, -dz) : Math.atan2(-v.x, -v.z);
  if (ball.held >= 0) {
    // Somebody has it: in on him, from in front.
    const f1 = live.fielders[ball.held];
    const him = f1 ? world(f1.pos) : at;
    return { target: { ...him, y: 1.2 }, yaw, lift: rad(11), dist: 6.5, f: 600 };
  }
  return {
    target: { ...at, y: Math.max(0.9, at.y * 0.92) },
    yaw,
    lift: rad(at.y > 8 ? 4 : 13),
    dist: 10 + Math.min(12, at.y * 0.5),
    f: 600,
  };
}

const crease = (end) => (end === 0 ? CREASE : PITCH_LENGTH - CREASE);

/** The ball on its way down the pitch at this frame (scenes/replay.js tapes only the time since its release). */
function ballOn(f) {
  const samples = f.cur.delivery?.samples;
  if (!samples || f.phase === "runup") return null;
  return samples.find((s) => s.t >= f.cur.t) ?? samples.at(-1);
}

/** Move `orbit` on towards `want` over `dt` s of the ball's time (straight there if it's a new shot). */
export function follow(orbit, want, dt) {
  if (!orbit) return { ...want, target: { ...want.target } };
  const near = 1 - Math.exp(-FOLLOW.target * dt);
  const swing = 1 - Math.exp(-FOLLOW.swing * dt);
  const to = (a, b, k) => a + (b - a) * k;
  const round = Math.atan2(Math.sin(want.yaw - orbit.yaw), Math.cos(want.yaw - orbit.yaw));
  return {
    target: {
      x: to(orbit.target.x, want.target.x, near),
      y: to(orbit.target.y, want.target.y, near),
      z: to(orbit.target.z, want.target.z, near),
    },
    yaw: orbit.yaw + round * swing,
    lift: to(orbit.lift, want.lift, swing),
    dist: to(orbit.dist, want.dist, swing),
    f: want.f,
  };
}

/** The camera for an orbit, turned `turn` { yaw, lift } by the player and kept inside the ground. */
export function orbitCamera(orbit, turn = { yaw: 0, lift: 0 }) {
  const yaw = orbit.yaw + turn.yaw;
  const lift = clamp(orbit.lift + turn.lift, rad(1), rad(80));
  const { target, dist } = orbit;
  const flat = Math.cos(lift) * dist;
  const eye = { x: target.x + Math.sin(yaw) * flat, y: target.y + Math.sin(lift) * dist, z: target.z + Math.cos(yaw) * flat };
  eye.y = Math.max(LOWEST, eye.y);
  const r = Math.hypot(eye.x, eye.z - MID_PITCH);
  if (r > INSIDE && eye.y < OVER_STANDS) {
    eye.x *= INSIDE / r;
    eye.z = MID_PITCH + ((eye.z - MID_PITCH) * INSIDE) / r;
  }
  return lookFrom(eye, target, orbit.f);
}

/** The player's hand on it this frame: the arrows, or a drag. Returns true when a press was only a tap. */
export function turnCamera(replay, dt) {
  const turn = (replay.turn ??= { yaw: 0, lift: 0 });
  const held = (code) => (keys.down(code) ? 1 : 0);
  turn.yaw += (held("ArrowRight") - held("ArrowLeft")) * TURN.yaw * dt;
  turn.lift += (held("ArrowUp") - held("ArrowDown")) * TURN.lift * dt;
  if (mouse.pressed) replay.drag = { x: mouse.x, y: mouse.y, far: 0 };
  const drag = replay.drag;
  if (drag && mouse.down) {
    turn.yaw -= (mouse.x - drag.x) * DRAG.yaw;
    turn.lift += (mouse.y - drag.y) * DRAG.lift;
    drag.far += Math.abs(mouse.x - drag.x) + Math.abs(mouse.y - drag.y);
    Object.assign(drag, { x: mouse.x, y: mouse.y });
  }
  turn.lift = clamp(turn.lift, rad(-20), rad(78));
  if (!drag || !mouse.released) return false;
  replay.drag = null;
  return drag.far < TAP;
}

/** Is this a new shot, to be cut to rather than swung to? A new part, or the ball being struck. */
export const shotKey = (part, f) => `${part}:${struck(f)}`;
