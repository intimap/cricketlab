import { clamp } from "../math.js";

/**
 * The spinner's own part of a delivery (sim/delivery.js): his pace, how he flights it, how far it turns, and
 * what the pitch does with it. A flighted ball goes up over the batter's eyes and is slow through the air, so it
 * grips, turns and bounces more and can drop short of where he thought, but gives him time and is harder to
 * land; a flat one hurries him, skids, and turns less.
 */

/** Spinners use effort as flight: tossed up, stock, or fired in flat. */
export const SPIN_EFFORT_NAMES = { low: "FLIGHTED", med: "STOCK", high: "FLAT" };
/** How fast each comes, against his stock ball, and how much that varies ball to ball (sd). */
const SPEED = { low: 0.82, med: 1, high: 1.12 };
const SPEED_SPREAD = { low: 0.03, med: 0.015, high: 0.012 };
/** How far each strays: the slow, high one is the hard one to land. */
export const SPIN_SPRAY = { low: 1.25, med: 1, high: 1.05 };
export const SPIN_STAMINA = { low: 0.8, med: 1, high: 1.7 };
const TURN = { low: 1.12, med: 1, high: 0.72 };
/** Off the pitch, by flight then by delivery: how high it comes and how much of its pace it keeps (times). */
const OFF_PITCH = {
  low: { bounce: 1.1, pace: 0.97 },
  med: { bounce: 1, pace: 1 },
  high: { bounce: 0.96, pace: 1.03 },
};
const BY_TYPE = {
  googly: { bounce: 1.07, pace: 0.98 }, // over the top: it kicks
  armBall: { bounce: 0.9, pace: 1.07 }, // undercut: it skids on
};
/** Sideways in the air (m/s^2, + away from the right-hander): away from the way it turns. The arm ball swings away. */
const DRIFT = { offspin: 0.9, legspin: -0.9, googly: 0.45, armBall: 0.6 };
/** The dip overspin gives (m/s^2 downwards, for a spinner of skill 1). */
const DIP = { offspin: 1.6, legspin: 1.8, googly: 2.6, armBall: -0.8 };

const DIRECTION = { offspin: -1, legspin: 1, googly: -1 };
export const spinDirection = (type) => DIRECTION[type] ?? 0;

/** His stock ball (m/s): each has a pace of his own. The accurate ones push it through, the big turners give it air. */
export function spinnerPace(skills) {
  const kmh = 82 + 38 * (skills.accuracy - 0.82) - 32 * (skills.spin - 0.79) + (skills.arm === "left" ? 1.5 : 0);
  return clamp(kmh, 75, 91) / 3.6;
}

export const spinSpeed = (effort) => SPEED[effort];
export const spinSpeedSpread = (effort) => SPEED_SPREAD[effort];

/** Turn (m/s sideways) runs free to here, and never gets past the most: a soft limit, so big ones still differ. */
const FREE_TURN = 1.7;
const MOST_TURN = 3.1;
const limited = (turn) =>
  turn <= FREE_TURN ? turn : FREE_TURN + (MOST_TURN - FREE_TURN) * (1 - Math.exp(-(turn - FREE_TURN) / (MOST_TURN - FREE_TURN)));

const RIP = 0.85;
/** How far this bowler usually turns it here (m/s off the pitch, no direction). */
export const usualTurn = (skills, ball, pitch, effort) => limited(RIP * skills.spin * ball.grip * pitch.turn * TURN[effort]);

/**
 * The player's aftertouch: up to this share more (or less) of his usual turn, so a pitch that doesn't turn still
 * doesn't. The batter sees some of it coming.
 */
const AFTERTOUCH = 0.42;
const AFTERTOUCH_READ = 0.4;

/** This ball's turn: { kick, expected, decoy } (m/s, signed), before anything it lands on. */
export function turnOf(type, skills, stamina, ball, pitch, effort, touch, rng) {
  const dir = spinDirection(type);
  const usual = usualTurn(skills, ball, pitch, effort);
  // What a batter who doesn't pick the variation expects instead.
  const decoy = type === "googly" ? usual : type === "armBall" ? -usual : dir * usual;
  if (!dir) return { kick: 0, expected: 0, decoy };
  const spread = 0.26 + 0.2 * (1 - skills.consistency) + 0.12 * pitch.traits.crumble;
  let rip = clamp(rng.normal(1, spread) * (0.85 + 0.15 * stamina), 0.25, 1.7);
  // On a dry, broken top one rips and the next goes straight on.
  if (rng.chance(pitch.straightOn)) rip = 0.08;
  const added = AFTERTOUCH * touch * usual;
  const kick = dir * limited(RIP * skills.spin * ball.grip * pitch.turn * TURN[effort] * rip) + added;
  return { kick, expected: dir * usual + added * AFTERTOUCH_READ, decoy };
}

export const driftOf = (type, skills, ball, effort) =>
  (DRIFT[type] ?? 0) * skills.spin * ball.grip * 0.6 * (effort === "low" ? 0.95 : 1);

export const dipOf = (type, skills, effort) => (DIP[type] ?? 0) * skills.spin * (0.7 + 0.3 * TURN[effort]);

/** What this flight and delivery do off the pitch: { bounce, pace }, times the pitch's own. */
export function offPitch(type, effort) {
  const flight = OFF_PITCH[effort];
  const own = BY_TYPE[type] ?? OFF_PITCH.med;
  return { bounce: flight.bounce * own.bounce, pace: flight.pace * own.pace };
}
