import { bowlingGeometry, armOf } from "./bowling-side.js";
import { clamp } from "../math.js";
import { CREASE, STUMPS_HALF_WIDTH, STUMPS_HEIGHT, BALL_RADIUS } from "./geometry.js";
import { isSpinner, bowlingSpeed } from "./teams.js";
import { rhythmEffect } from "./rhythm.js";
import {
  SPIN_SPRAY,
  SPIN_STAMINA,
  dipOf,
  driftOf,
  offPitch,
  spinDirection,
  spinSpeed,
  spinSpeedSpread,
  turnOf,
  usualTurn,
} from "./spin.js";
import { CRACK_ACTS } from "./pitch-traits.js";
import { simulateFlight, releaseFor, crossingAtZ, airTime, timeOffPitch, RELEASE_Z } from "./bowled-flight.js";

export { SPIN_EFFORT_NAMES } from "./spin.js";
export { simulateFlight, crossingAtZ, sampleAtTime, airTime, timeOffPitch } from "./bowled-flight.js";

export const EFFORTS = ["low", "med", "high"];
// High effort is a few km/h more, not a different bowler: about 4 km/h on a 140 km/h stock ball.
const EFFORT_SPEED = { low: 0.94, med: 1, high: 1.03 };
const EFFORT_SPRAY = { low: 0.8, med: 1, high: 1.4 };
export const EFFORT_STAMINA = { low: 0.65, med: 1, high: 2.6 };
/** What a ball at this effort takes out of him (a spinner's is only flight, so less). */
export const staminaFor = (effort, skills) => (isSpinner(skills) ? SPIN_STAMINA : EFFORT_STAMINA)[effort];
const effortSpeed = (effort, spinner) => (spinner ? spinSpeed(effort) : EFFORT_SPEED[effort]);

export const DELIVERY_NAMES = {
  seam: "SEAM",
  outswing: "OUTSWING",
  inswing: "INSWING",
  bouncer: "BOUNCER",
  yorker: "YORKER",
  slower: "SLOWER BALL",
  cutter: "CUTTER",
  offspin: "OFFSPIN",
  legspin: "LEGSPIN",
  armBall: "ARM BALL",
  googly: "GOOGLY",
};

/** A delivery's name for this bowler: a left-armer's finger-spinner is LEFT-ARM SPIN, not OFFSPIN. */
export function deliveryName(type, skills) {
  if (type === "offspin" && skills?.arm === "left") return "LEFT-ARM SPIN";
  return DELIVERY_NAMES[type] ?? "";
}

/** Seam-up variations that otherwise behave like a seam ball. */
const SEAM_LIKE = new Set(["seam", "bouncer", "yorker", "slower", "cutter"]);
/**
 * Aftertouch (the player holding left/right through the run-up), at full
 * strength: extra sideways swing (m/s^2) for seamers (a spinner's extra turn: sim/spin.js), and how much it
 * costs in accuracy (spray multiplier).
 */
const AFTERTOUCH_SWING = 0.6;
const AFTERTOUCH_SPRAY = 0.6;

const SPEED_FACTOR = { slower: 0.78, cutter: 0.9, armBall: 1.06 };

/**
 * Swing in the air, at real sizes: CricViz measures the average in Tests at about 1 degree (some 15 cm by
 * the time a full ball arrives), the best swing bowlers 1.0-1.3 degrees, and 3 degrees (about 45 cm) is
 * rare. SWING_REACH is how far a perfect swing bowler moves it sideways over SWING_OVER
 * metres of flight (to a good length) with a new ball, in neutral conditions, at a pace
 * that swings; the ball's age, the air (pitch and weather), his skill and his pace scale it. A fuller ball
 * is in the air longer and swings more, a shorter one less; none more than SWING_MOST.
 *
 * Pace: conventional swing needs the air over the shiny side to stay smooth while the seam side's goes
 * turbulent. Above SWING_FADE's first speed the shiny side goes turbulent too, and the swing fades fast. An
 * old, roughed-up ball turns that into reverse swing, which grows with pace from REVERSE_FROM km/h.
 */
const SWING_REACH = 0.34;
const SWING_OVER = 12;
const SWING_MOST = 0.34;
/**
 * How much of the swing a batter reads out of the hand, on average (0: none, 1: all of it). Real swing is
 * small (see above) and goes late (LATE_SWING), so it's the unread part after his last look that beats him.
 */
const SWING_READ = 0.65;
const SWING_FADE = [
  [138, 1],
  [142, 0.85],
  [146, 0.62],
  [150, 0.45],
  [155, 0.32],
  [165, 0.25],
];
const REVERSE_FROM = 128;
const REVERSE_FULL = 145;
/** How much the air helps (pitch and weather, `swingAir`): softened, so a green top under cloud adds rather than multiplies. */
const airHelp = (swingAir) => 1 + 0.45 * (swingAir - 1);

/** Conventional swing's share at this pace (km/h). */
export function conventionalAt(kmh) {
  if (kmh <= SWING_FADE[0][0]) return 1;
  for (let i = 1; i < SWING_FADE.length; i++) {
    const [k1, v1] = SWING_FADE[i];
    const [k0, v0] = SWING_FADE[i - 1];
    if (kmh <= k1) return v0 + ((v1 - v0) * (kmh - k0)) / (k1 - k0);
  }
  return SWING_FADE[SWING_FADE.length - 1][1];
}

/** Reverse swing's share at this pace (km/h), with a ball old enough to reverse. */
export const reverseAt = (kmh) => clamp((kmh - REVERSE_FROM) / (REVERSE_FULL - REVERSE_FROM));

/** How late it goes (sim/bowled-flight.js): 0 bends evenly all the way, 1 not at all until it's well on its way. */
const LATE_SWING = 0.3;
const LATE_REVERSE = 0.6;
/** A quick's slower ball rolls out of the fingers and drops (m/s^2; a spinner's dip: sim/spin.js). */
const SLOWER_DIP = 1.6;
/** The share of the dip a batter allows for, seeing the ball come out. */
const DIP_READ = 0.6;
/** The share of its pace the ball keeps when it pitches. */
const paceOffPitch = (pitch, spinner) => clamp((spinner ? 0.9 : 0.915) * pitch.pace, 0.6, 0.98);

/** The sideways acceleration (m/s^2) that moves the ball `reach` metres over SWING_OVER metres at `speed`. */
const swingAccFor = (reach, speed) => (2 * reach) / airTime(speed, SWING_OVER) ** 2;

/** How hard a crack throws the ball sideways (m/s). */
const CRACK_JAG = 1;

/** A mistimed release moves the line this far (m) per second of error, mostly wide of off. */
const LOOSE_LINE = 1.2;
/** Released this late (s) or later, the bowler has overstepped: a no-ball (sim/runup.js shows it in red). */
export const NO_BALL_LATE = 0.14;

/** Half-width (seconds) of the perfect-release window at the delivery stride; shrinks as the bowler tires. */
export const releaseSweetSpot = (stamina) => 0.03 * (0.5 + stamina);

/**
 * Turn a bowler's intent into an actual delivery: speed, where it really
 * lands (accuracy, fatigue and release timing all spray it), swing, seam,
 * spin and bounce, then simulate its flight.
 *
 * intent: { type, line, length, effort, wicketSide? ("over" or "around") }. line is x at the stumps, length is
 * the intended pitching distance from the striker's stumps.
 * releaseError: seconds early (<0) or late (>0) at the delivery stride.
 */
/**
 * How far (m, + towards a right-hander's off side) a delivery of `intent` usually moves off the pitch before
 * it reaches the bat: the turn or the seam a bowler allows for in his line. No dice: what he expects.
 */
export function expectedTurnAtBat(intent, skills, ball, pitch) {
  const spinDir = spinDirection(intent.type);
  if (!spinDir || !isSpinner(skills)) return 0;
  const turn = spinDir * usualTurn(skills, ball, pitch, intent.effort);
  const speed = bowlingSpeed(skills) * effortSpeed(intent.effort, true) * (SPEED_FACTOR[intent.type] ?? 1);
  return turn * timeOffPitch(speed, intent.length, paceOffPitch(pitch, true), CREASE);
}

/**
 * How far (m, striker's frame) to move a line set for a right-armer over the wicket to a right-hander, so the
 * ball still arrives where it was meant to when the angle or the turn is the other way: a left-armer, a
 * left-hander, or around the wicket. `flip` is -1 when the bowler and batter are opposite-handed (the world
 * is mirrored for him: sim/match.js), `side` "over" or "around". The keeper's advice allows for every angle
 * (`angles` "all"); the computer, so far, only for a left-armer's ("leftArm"): its right-armers have always
 * bowled their right-hander's lines to left-handers, and the game's balance is set with that (see TODO.md).
 */
export function aimAllowance(intent, skills, ball, pitch, flip, side = "over", angles = "all") {
  const spinner = isSpinner(skills);
  const turn = flip < 0 ? 2 * expectedTurnAtBat(intent, skills, ball, pitch) : 0;
  if (angles === "leftArm" && armOf(skills) > 0) return turn;
  // The angle: from a release on the other side of the stumps, a ball pitched on the same spot carries on
  // further across him. Aim straighter by as much as keeps its line at the crease.
  const usual = bowlingGeometry(spinner, "over").releaseX;
  const actual = bowlingGeometry(spinner, side).releaseX * flip;
  const pitchZ = Math.min(14, Math.max(CREASE + 0.5, intent.length));
  const r = (pitchZ - CREASE) / (18.7 - pitchZ);
  return turn + ((actual - usual) * r) / (1 + r);
}

/** `at`: which end he's bowling to, and `mirror` -1 if it's all being worked out in a mirror (a left-armer). */
export function bowlDelivery(intent, skills, stamina, ball, pitch, releaseError, rng, { end = 0, mirror = 1 } = {}) {
  const spinner = isSpinner(skills);
  const tiredness = 1 - stamina;
  const type = intent.type;
  // The player's run-up rhythm (sim/rhythm.js): his pace, his line and the aftertouch he's earned.
  const rhythm = typeof intent.rhythm === "number" ? rhythmEffect(intent.rhythm, intent.effort) : null;
  let speed = bowlingSpeed(skills) * effortSpeed(intent.effort, spinner) * (0.88 + 0.12 * stamina) * (SPEED_FACTOR[type] ?? 1);
  speed *= (1 + rng.normal(0, spinner ? spinSpeedSpread(intent.effort) : 0.012)) * (rhythm?.speed ?? 1);

  const touch = (intent.aftertouch ?? 0) * (rhythm?.touch ?? 1);
  const spray =
    (1.35 - skills.accuracy) *
    (1 + tiredness * 1.3) *
    (spinner ? SPIN_SPRAY : EFFORT_SPRAY)[intent.effort] *
    (1 + AFTERTOUCH_SPRAY * Math.abs(touch)) *
    (rhythm?.spray ?? 1);
  // A mistimed release is a loose ball rather than a wild one: it drifts wide of off (there to be hit), and
  // a badly mistimed one sprays a little more.
  const badRelease = Math.abs(releaseError) > 0.1 ? 1.5 : 1;
  const line =
    intent.line + rng.normal(0, 0.075 * spray * badRelease) + Math.abs(releaseError) * LOOSE_LINE * (rng.chance(0.8) ? 1 : -1);
  // A bouncer is banged in short; a yorker is aimed at the toes and is easy to over-pitch.
  let target = intent.length;
  if (type === "bouncer") target = Math.max(target, 11);
  if (type === "yorker") target = Math.min(target, 2.2);
  const lengthSpray = type === "yorker" ? 1.6 : 1;
  // Releasing late drags the ball fuller, early drops it shorter.
  let length = target + rng.normal(0, 0.55 * spray * badRelease * lengthSpray) - releaseError * 26;
  length = clamp(length, -1.5, 15);

  // Only a very late release oversteps; a late one is dragged full (a full toss, there to be hit).
  const noBall =
    releaseError > NO_BALL_LATE ||
    (intent.effort === "high" && releaseError > NO_BALL_LATE - 0.02 && rng.chance(0.5)) ||
    rng.chance(0.002 + tiredness * 0.004);

  let swingDir = 0;
  if (intent.type === "outswing") swingDir = 1;
  else if (intent.type === "inswing") swingDir = -1;
  else if (SEAM_LIKE.has(type)) swingDir = rng.normal(0, 0.25);

  // Lateral acceleration in the air (m/s^2).
  let swingAcc = 0;
  let reversing = false;
  if (spinner) {
    swingAcc = driftOf(type, skills, ball, intent.effort);
  } else {
    const kmh = speed * 3.6;
    const conventional = ball.swing * airHelp(pitch.swingAir) * conventionalAt(kmh);
    const reverse = ball.reverse * reverseAt(kmh);
    // How far it moves over SWING_OVER metres (m), before his consistency (and tiredness) on the day.
    let reach;
    if (reverse > conventional * 0.8 && reverse > 0.12) {
      reversing = true;
      reach = -swingDir * SWING_REACH * skills.swing * reverse;
    } else {
      reach = swingDir * SWING_REACH * skills.swing * conventional;
    }
    const wobble = 1 + rng.normal(0, 0.12 + 0.18 * (1 - skills.consistency)) + tiredness * rng.normal(0, 0.12);
    swingAcc = swingAccFor(reach * clamp(wobble, 0.4, 1.4), speed);
  }

  // How much of the swing the batter reads out of the hand. It's the late movement that beats him, not the
  // size of it; the better the swing bowler, the more often he's fooled into playing for the other way.
  let read = rng.normal(SWING_READ, 0.3);
  if (reversing) read = rng.normal(0.25, 0.4);
  else if (!spinner && rng.chance(0.14 + 0.1 * skills.swing)) read = -0.4;
  const expectedSwingAcc = swingAcc * read;

  // Sideways kick off the pitch (m/s).
  const seamFactor = type === "cutter" ? 3 : SEAM_LIKE.has(type) ? 1.25 : spinner ? 0.25 : 0.75;
  let seamKick = rng.normal(0, 1) * 0.3 * skills.seam * ball.seam * pitch.seam * seamFactor * (speed / 36);
  // The turn he puts on it, and what the batter looks for (none of a googly's he's taken for a leg-break).
  const turn = spinner ? turnOf(type, skills, stamina, ball, pitch, intent.effort, touch, rng) : null;
  let spinKick = turn?.kick ?? 0;
  // Overspin makes a spinner's ball dip; he reads some of it.
  const dip = spinner ? dipOf(type, skills, intent.effort) : type === "slower" ? SLOWER_DIP : 0;
  const expectedDip = dip * DIP_READ;
  const disguised = type === "googly" || type === "armBall" || type === "slower";

  // Coefficient of restitution at the bounce, with occasional shooters and lifters.
  const own = spinner ? offPitch(type, intent.effort) : { bounce: 1, pace: 1 };
  const expectedBounce = 0.5 * pitch.bounce * ball.bounceFactor * (spinner ? 0.92 : 1) * own.bounce;
  let bounce = expectedBounce * (1 + rng.normal(0, pitch.variability));
  let bounceNote = "";
  const roll = rng.next();
  if (roll < pitch.lowChance) {
    bounce *= 0.5;
    bounceNote = "low";
  } else if (roll < pitch.lowChance + pitch.highChance) {
    bounce *= 1.38;
    bounceNote = "high";
  }
  // Damp, it sticks in the surface a moment.
  const paceKept = clamp(paceOffPitch(pitch, spinner) * own.pace * (1 - 0.08 * pitch.damp), 0.55, 0.98);

  // Solve the release velocity that lands the ball at (line, length).
  const hand = { x: bowlingGeometry(spinner, intent.wicketSide).releaseX, y: spinner ? 1.95 : 2.18, z: RELEASE_Z };
  const flightTime = airTime(speed, hand.z - length);
  // However everything lines up, no ball swings more than SWING_MOST before it pitches.
  const mostAcc = (2 * SWING_MOST) / (flightTime * flightTime);
  if (!spinner) swingAcc = clamp(swingAcc, -mostAcc, mostAcc);
  // How it goes: the swing (and how late), the dip, then what the pitch does to it.
  const move = { swing: swingAcc, late: spinner ? 0 : reversing ? LATE_REVERSE : LATE_SWING, dip, bounce, paceKept };
  // He allows for most of his swing, not all: a big one takes it a little past his line.
  const release = releaseFor(hand, speed, line + 0.075 * swingAcc * flightTime * flightTime, length, move);
  // Aftertouch: extra swing put on after the aim was set (and unread by the batter).
  if (touch && !spinner) swingAcc = clamp(swingAcc + AFTERTOUCH_SWING * touch, -mostAcc, mostAcc);
  move.swing = swingAcc;
  move.kick = seamKick + spinKick;

  let flight = simulateFlight(release, move);
  // Landing in the footmarks: spin grips and rips, anything else does something odd.
  const rough = flight.pitchedAt ? pitch.roughAt(flight.pitchedAt.x * mirror, flight.pitchedAt.z) : 0;
  let inRough = false;
  if (rough > 0.05) {
    inRough = true;
    if (spinKick) spinKick *= 1 + 0.45 * rough;
    else seamKick += rng.normal(0, 0.4 * rough);
    bounce *= 1 + rng.normal(0, 0.15 * rough);
    flight = simulateFlight(release, { ...move, bounce, kick: seamKick + spinKick });
  }
  // On a crack (drawn where it is), now and then: each has its own trick (sim/pitch-traits.js).
  const crack = flight.pitchedAt ? pitch.crackAt(flight.pitchedAt.x * mirror, flight.pitchedAt.z, end) : null;
  const cracked = crack && rng.chance(CRACK_ACTS) ? crack.habit : null;
  if (cracked) {
    if (cracked === "low") bounce *= 0.55;
    else if (cracked === "high") bounce *= 1.38;
    else seamKick += (cracked === "right" ? 1 : -1) * mirror * CRACK_JAG;
    if (cracked === "low" || cracked === "high") bounceNote = cracked;
    flight = simulateFlight(release, { ...move, bounce, kick: seamKick + spinKick });
  }
  return {
    intent,
    speed,
    release,
    swingAcc,
    expectedSwingAcc,
    swingLate: move.late,
    dip,
    expectedDip,
    seamKick,
    spinKick,
    expectedSpinKick: turn?.expected ?? 0,
    decoySpinKick: turn?.decoy ?? 0,
    disguised,
    inRough,
    /** It landed on a crack, and what that did (null: nothing). */
    onCrack: !!crack,
    cracked,
    bounce,
    expectedBounce,
    bounceNote,
    paceKept,
    noBall,
    releaseError,
    reversing,
    samples: flight.samples,
    bounceIndex: flight.bounceIndex,
    pitchedAt: flight.pitchedAt,
    /** Where the ball passes the batter (for the batter's memory of it). */
    atCrease: crossingAtZ(flight.samples, CREASE),
  };
}

/** What a batter expects of delivery `d` from here (a `move` for simulateFlight), turning `kick` m/s off the pitch. */
export const readOf = (d, kick) => ({
  swing: d.expectedSwingAcc,
  late: d.swingLate,
  dip: d.expectedDip,
  kick,
  bounce: d.expectedBounce,
  paceKept: d.paceKept,
});

export function hitsStumps(samples) {
  const p = crossingAtZ(samples, 0);
  return p ? Math.abs(p.x) < STUMPS_HALF_WIDTH + BALL_RADIUS && p.y < STUMPS_HEIGHT + BALL_RADIUS * 0.5 : false;
}

/** Wide if it passes the popping crease out of the batter's reach. */
export function isWide(samples) {
  const p = crossingAtZ(samples, CREASE);
  return p ? p.x > 0.93 || p.x < -0.78 || p.y > 2.05 : false;
}

/**
 * How much a delivery moved, for speed guns, commentary and the coach:
 * { kmh, swing, offPitch, spin } with distances in metres, positive = away
 * from the right-hander (towards the off side). `offPitch` is seam or turn.
 */
export function movementOf(d) {
  const pitchZ = d.pitchedAt?.z ?? 0;
  const tAir = airTime(d.speed, d.release.z - pitchZ);
  const tAfter = timeOffPitch(d.speed, pitchZ, d.paceKept);
  return {
    kmh: d.speed * 3.6,
    swing: 0.5 * d.swingAcc * tAir * tAir,
    offPitch: (d.spinKick + d.seamKick) * tAfter,
    spin: d.spinKick !== 0,
  };
}

/** ["SWING 18 CM AWAY", "SEAM 6 CM IN"] (empty when it went straight on). */
export function movementParts(d) {
  const m = movementOf(d);
  const part = (label, v) => `${label} ${Math.round(Math.abs(v) * 100)} CM ${v > 0 ? "AWAY" : "IN"}`;
  const parts = [];
  if (Math.abs(m.swing) > 0.03) parts.push(part(d.reversing ? "REVERSE" : "SWING", m.swing));
  if (Math.abs(m.offPitch) > 0.03) parts.push(part(m.spin ? "TURN" : "SEAM", m.offPitch));
  return parts;
}

export const movementText = (d) => movementParts(d).join("  ");

export function lengthName(length, spinner) {
  if (length < 1.3) return "full toss";
  if (length < 2.6) return "yorker";
  if (length < 4.5) return "full";
  if (length < (spinner ? 6.5 : 7.5)) return "good length";
  if (length < 9.5) return "back of a length";
  return "short";
}

export function lineName(line) {
  if (line > 0.55) return "wide outside off";
  if (line > 0.2) return "outside off";
  if (line > 0.06) return "off stump";
  if (line > -0.06) return "middle";
  if (line > -0.16) return "leg stump";
  return "down leg";
}
