import { clamp } from "../math.js";
import { GRAVITY } from "./geometry.js";
import { AIR_DRAG } from "./ball-flight.js";

/**
 * A bowled ball's path from hand to keeper: slowed by the air, swinging (late), dipping with overspin, then
 * bouncing. What the bowler puts on it is worked out in sim/delivery.js; the batter's and the computer's reads
 * of the ball run the same flight with what they expect.
 */

/** Flight simulation time step (seconds). */
const DT = 1 / 240;
/** Coming down slower than this (m/s) after it has pitched, it rolls. */
const ROLLS_BELOW = 0.5;
/** Where the ball leaves the hand (z), and how far on (m) a late swinger is moving its most. */
export const RELEASE_Z = 18.7;
const SWING_BUILDS = 12;

/** How long (s) the ball takes to travel `distance` metres through the air from `speed`, slowing all the way. */
export const airTime = (speed, distance) => (Math.exp(AIR_DRAG * Math.max(0, distance)) - 1) / (AIR_DRAG * Math.max(1, speed));

/** How long (s) from pitching at `pitchZ` to depth `z`, for a ball bowled at `speed` that keeps `paceKept` of its pace. */
export function timeOffPitch(speed, pitchZ, paceKept, z = 0) {
  const arrives = speed * Math.exp(-AIR_DRAG * (RELEASE_Z - pitchZ));
  return airTime(arrives * paceKept, pitchZ - z);
}

/** The share of the swing acting at depth z: even all the way for `late` 0, building from nothing for 1. */
const swingShare = (z, late) => 1 - late + 3 * late * clamp((RELEASE_Z - z) / SWING_BUILDS, 0, 1.1);

/**
 * Integrate the ball from `start` until it passes `stopZ`, a sample per step. `move`: { swing (m/s^2, before
 * it pitches), late, dip (m/s^2), kick (m/s sideways off the pitch), bounce, paceKept }.
 * Returns { samples, bounceIndex, pitchedAt }.
 */
export function simulateFlight(start, move, { bounced = false, stopZ = -16 } = {}) {
  const { swing = 0, late = 0, dip = 0, kick = 0, bounce, paceKept } = move;
  const s = { ...start };
  const samples = [{ ...s }];
  let bounceIndex = -1;
  let pitchedAt = null;
  for (let i = 0; i < 2400; i++) {
    const drag = 1 - AIR_DRAG * Math.hypot(s.vx, s.vy, s.vz) * DT;
    s.vx *= drag;
    s.vy *= drag;
    s.vz *= drag;
    if (!bounced) {
      s.vx += swing * swingShare(s.z, late) * DT;
      s.vy -= dip * DT;
    }
    s.vy -= GRAVITY * DT;
    s.x += s.vx * DT;
    s.y += s.vy * DT;
    s.z += s.vz * DT;
    s.t += DT;
    if (s.y <= 0 && s.vy < 0) {
      s.y = 0;
      if (bounced) {
        // A second bounce; once it's hardly leaving the ground it rolls on rather than stopping dead.
        const rolling = s.vy > -ROLLS_BELOW;
        s.vy = rolling ? 0 : -s.vy * 0.28;
        s.vz *= rolling ? 1 - 0.4 * DT : 0.8;
      } else {
        bounced = true;
        pitchedAt = { x: s.x, z: s.z };
        s.vy = -s.vy * bounce;
        s.vz *= paceKept;
        s.vx = s.vx * 0.9 + kick;
        bounceIndex = samples.length;
      }
    }
    samples.push({ ...s });
    if (s.z < stopZ) break;
  }
  return { samples, bounceIndex, pitchedAt };
}

/**
 * The release from `hand` at `speed` that pitches the ball at (line, length): a first guess without the air,
 * then put right by where it passes that length (three goes land it within a centimetre or two).
 */
export function releaseFor(hand, speed, line, length, move) {
  const t = airTime(speed, hand.z - length);
  let vx = (line - hand.x) / t;
  let vy = (0.5 * GRAVITY * t * t - hand.y) / t;
  const release = () => ({ t: 0, ...hand, vx, vy, vz: -speed });
  for (let i = 0; i < 3; i++) {
    const at = passing(release(), move, length);
    vx += (line - at.x) / t;
    vy -= at.y / t;
  }
  return release();
}

/** Where the ball would pass depth z if the ground weren't there. */
function passing(start, move, z) {
  const high = simulateFlight({ ...start, y: start.y + 50 }, move, { stopZ: z - 0.5 });
  const at = crossingAtZ(high.samples, z);
  return { x: at.x, y: at.y - 50 };
}

/** Interpolated ball state where the flight first crosses depth z, or null. */
export function crossingAtZ(samples, z) {
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    if (a.z >= z && b.z < z) {
      const k = (a.z - z) / (a.z - b.z);
      return {
        t: a.t + (b.t - a.t) * k,
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        z,
        vx: b.vx,
        vy: b.vy,
        vz: b.vz,
      };
    }
  }
  return null;
}

/** Interpolated ball state at time t. */
export function sampleAtTime(samples, t) {
  const i = Math.min(samples.length - 1, Math.max(1, Math.ceil(t / DT)));
  const a = samples[i - 1];
  const b = samples[i];
  const k = clamp((t - a.t) / (b.t - a.t || 1));
  return {
    t,
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    z: a.z + (b.z - a.z) * k,
    vx: b.vx,
    vy: b.vy,
    vz: b.vz,
  };
}
