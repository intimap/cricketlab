import { aimAtCrack, planSpin } from "./spin-plan.js";
import { facingOf } from "./handedness.js";
import { armOf } from "./bowling-side.js";
import { pickBowler } from "./bowling-plan.js";
import { finishing, playingIn } from "./finish.js";
import { clamp } from "../math.js";
import { isSpinner } from "./teams.js";
import { simulateFlight, crossingAtZ, readOf } from "./delivery.js";
import { reactionTime } from "./batting.js";
import { computerFeet } from "./feet.js";
import { battingStyle, styledCharge, deathOvers, deathBall, lengthAgainstFeet, TEST_FULLER } from "./styles.js";
import { describeBall, readAgainst, exploits, difficulty } from "./plans.js";
import { TEST_BATTING as TEST } from "./test-match.js";
import { pickFieldPreset } from "./captain.js";
import { moodEffect } from "./mood.js";
import { inPowerplay } from "./powerplay.js";
import { draggedDown } from "./shot-choice.js";

/**
 * How wayward the computer's shot timing is (times its ratings' spread). Tuned against simulated innings
 * (tools/sim-report.mjs) once the feet, the bats and the format styles were in: the geometry of the feet now
 * makes most of its mistakes, so it needs less of this than it did.
 */
const AI_TIMING_SPREAD = 0.5;
/**
 * How hard the computer's batters swing (1 = as it was). Wayward timing alone brings the runs down but
 * gives away far more edges and wickets; swinging softer as well keeps innings their old length.
 */
const AI_SHOT_POWER = 0.8;
// How much pressure makes computer batters impatient (tuned against simulated innings).
const PRESSURE_AGGRESSION = 0.15;
const SLOG_FROM = 0.45;
const SLOG_RATE = 0.35;
/** Chasing: the required rate (runs per over) at which batters play their normal game, more in a shorter one. */
const chasePar = (inn) => (inn.test ? 4.5 : 3 + 2 * inn.tempo);
/** Chasing: extra aggression per run an over above (or below) par. */
const CHASE_PUSH_PER_RUN = 0.08;
/** Chasing: the most the run rate can push aggression either way. */
const CHASE_MAX_PUSH = 0.45;
/** Extra aggression in any limited-overs game, and at its full tempo (see Innings.tempo). */
const LIMITED_OVERS_BASE = 0.16;
const LIMITED_OVERS_PUSH = 0.5;
/** And in the powerplay, with the boundary open (times the tempo). */
const POWERPLAY_PUSH = 0.3;
/** At the finish (sim/finish.js): extra aggression, and the odds he goes after a ball he'd leave, or block. */
const FINISH_PUSH = 0.25;
const FINISH_REACH = 0.9;
const FINISH_HIT = 0.6;
/** ...and that a drive goes over the top instead, with a full swing. */
const FINISH_LOFT = 0.45;
/** Just in, in a limited-overs game: he goes at it this much less, hits it softer, and times it better for it. */
const PLAY_IN_CARE = 0.25;
const PLAY_IN_CHARGE = 0.4;
const PLAY_IN_TIMING = 0.25;

// The captain sets the field in sim/captain.js and picks his bowlers in sim/bowling-plan.js; older callers import them from here.
export { pickFieldPreset, pickBowler };

/**
 * The computer captain's plan for the over, from the bowler's type, the
 * conditions, the pressure, and what he knows of the batter's weakness
 * (scouted, or worked out once the batter has been in a while).
 *   short    - bouncer barrage with a yorker to finish
 *   setup    - three or four going away, then one back in
 *   corridor - outside off, good length, all over
 *   squeeze  - straight, tight, ring field: build pressure
 *   rough    - spinner into the footmarks
 *   flight   - spinner tossing it up to a nervous starter
 */
export function pickOverPlan(inn, rng, known) {
  const skills = inn.bowler.p.bowl;
  const batter = inn.bat[inn.striker];
  const knows = known ?? (batter.balls > 24 || rng.chance(0.25)); // the player's captain: only what's given away
  const weakness = knows ? batter.p.weakness : null;
  if (isSpinner(skills)) {
    if (weakness === "earlySpin" && inn.batterState(inn.striker).settled < 0.5) return "flight";
    const rough = inn.pitch.roughPatches[0]?.strength ?? 0;
    return rough > 0.25 && rng.chance(0.4) ? "rough" : inn.pressure > 0.4 ? "squeeze" : "stock";
  }
  // Hookers score as well as get out, so the barrage is a gamble against them.
  const shortOdds = weakness === "bouncer" ? 0.6 : weakness === "hook" ? 0.35 : 0;
  if (skills.style === "fast" && inn.bowler.stamina > 0.45 && rng.chance(shortOdds)) return "short";
  if (weakness === "offStump") return "corridor";
  const swinging = (inn.ball.swing > 0.18 || inn.ball.reverse > 0.25) && skills.repertoire.includes("inswing");
  if (weakness === "inswingYorker" && swinging) return "setup";
  if (inn.pressure > 0.45 && rng.chance(0.6)) return "squeeze";
  return swinging ? "setup" : "corridor";
}

/** What the computer bowler tries to bowl next, and how cleanly it's released. */
export function pickDeliveryPlan(inn, rng) {
  const bowler = inn.bowler;
  const skills = bowler.p.bowl;
  const batter = inn.bat[inn.striker];
  const state = inn.batterState(inn.striker);
  const ball = inn.ball;
  const greenTop = inn.pitch.type.id === "green";
  let effort = "med";
  if (bowler.stamina > 0.7 && (state.settled < 0.3 || ball.overs < 12)) effort = "high";
  if (bowler.stamina < 0.42) effort = "low";

  let type = skills.repertoire[0];
  let line = 0.2;
  let length = 6.5;
  const ballOfOver = bowler.seq % 6;
  const plan = inn.overPlan;
  const has = (t) => skills.repertoire.includes(t);
  if (isSpinner(skills)) {
    ({ type, line, length, effort } = planSpin(inn, plan, rng));
    if (batter.p.bat.vsSpin < 0.45 && rng.chance(0.15)) length -= 0.6;
    const read = lengthAgainstFeet(batter, true, rng);
    if (read !== null) length = read;
  } else {
    const swinging = ball.swing > 0.18 && ball.reverse < 0.25;
    const reversing = ball.reverse > 0.25;
    const stockSwing = reversing ? "inswing" : "outswing";
    const otherSwing = reversing ? "outswing" : "inswing";
    type = has("outswing") && (swinging || reversing) ? stockSwing : "seam";
    line = 0.22 + rng.normal(0, 0.04);
    length = (greenTop ? 6.1 : 6.7) + rng.normal(0, 0.35) - (inn.test ? TEST_FULLER : 0);
    if (plan === "corridor") {
      // Tight outside off: hard to leave, hard to score off.
      line = 0.15 + rng.normal(0, 0.04);
    }
    if (plan === "squeeze") {
      line = 0.04 + rng.normal(0, 0.03);
      type = "seam";
    }
    if (plan === "short" && (ballOfOver === 1 || ballOfOver === 3) && inn.overBouncers < 2) {
      type = "bouncer";
      line = -0.05 + rng.normal(0, 0.1);
      length = 11;
      effort = "high";
    } else if (plan === "short" && ballOfOver === 5 && has("yorker")) {
      type = "yorker";
      line = 0.02;
      length = 1.9;
    } else if (
      (plan === "setup" || plan === "corridor") &&
      ((ballOfOver === 4 && rng.chance(0.6)) || (ballOfOver === 5 && rng.chance(0.25))) &&
      (swinging || reversing) &&
      has("inswing")
    ) {
      // Set them up outside off, then a full one swinging back in.
      type = otherSwing;
      line = 0.02;
      length = plan === "setup" && has("yorker") && rng.chance(0.5) ? 2 : 4.4;
    } else if (state.settled < 0.2 && rng.chance(0.07)) {
      // Yorker for the new batter.
      type = has("yorker") ? "yorker" : "seam";
      line = 0;
      length = 1.9;
      effort = bowler.stamina > 0.5 ? "high" : effort;
    } else if (
      has("bouncer") &&
      inn.overBouncers < 2 &&
      bowler.stamina > 0.5 &&
      rng.chance(batter.p.bat.vsPace < 0.5 ? 0.05 : 0.025)
    ) {
      type = "bouncer";
      line = -0.05;
      length = 11;
      effort = "high";
    } else if (has("slower") && rng.chance(0.05)) {
      type = "slower";
      length = 5.5;
    } else if (has("cutter") && inn.pitch.type.id !== "dust" && rng.chance(0.1)) {
      type = "cutter";
    }
    // The death in a short game, or what he's read of the batter's feet (sim/styles.js).
    const death = deathOvers(inn) ? deathBall(has, rng) : null;
    const read = death ? null : lengthAgainstFeet(batter, false, rng);
    if (death) ({ type, line, length, effort } = death);
    else if (read !== null && type !== "bouncer" && type !== "yorker") length = read;
    if (inn.preset === "defensive") {
      line = 0.32;
      length += 0.4;
    }
  }
  const crack = facingOf(batter.p) > 0 && armOf(skills) > 0 && type !== "bouncer" ? aimAtCrack(inn, rng) : null;
  if (crack) ({ line, length } = crack);
  const releaseSd = 0.012 + 0.024 * (1 - skills.accuracy) + 0.02 * (1 - bowler.stamina);
  return { intent: { type, line, length, effort }, releaseError: rng.normal(0, releaseSd) };
}

/** 0..1: how attacking a batter is right now. */
export function battingAggression(inn, index) {
  const b = inn.bat[index];
  const state = inn.batterState(index);
  let a = b.p.bat.aggression * (0.6 + 0.5 * state.settled);
  a += clamp(b.dotStreak / 25) * 0.25 * (1 - b.p.bat.temperament);
  if (inn.wkts >= 7) a += 0.15;
  a += FINISH_PUSH * finishing(inn) - PLAY_IN_CARE * playingIn(inn, index);
  // Only two men out: hit over and through the ring while it lasts.
  if (inPowerplay(inn)) a += POWERPLAY_PUSH * inn.tempo;
  if (inn.ball.hardness > 0.85 && inn.ball.overs < 10) a -= 0.12;
  // Pressure gets to the impatient ones.
  a += inn.pressure * PRESSURE_AGGRESSION * (1.1 - b.p.bat.temperament);
  if (inn.freeHit) a += 0.5;
  a += chaseAggression(inn) + (inn.tempo > 0 ? LIMITED_OVERS_BASE + inn.tempo * LIMITED_OVERS_PUSH : 0);
  if (inn.test) a -= TEST.caution;
  a += moodEffect(inn).aggression;
  return clamp(a, 0.05, 0.98);
}

/** Running risk (lower safety margin, s) for the chase and the batter's nature; see runningRisk. */
const RUN_RISK_BASE = 0.06;
/** A touch more in the short games, on top of the tempo they already bat with. */
const RUN_RISK_TEMPO = 0.02;
const RUN_RISK_CHASE = 0.35;
const RUN_RISK_NATURE = 0.18;

/**
 * How much more the computer's batters will risk on a run than their usual margin (s): much more behind the
 * rate late in a chase, and more for a cavalier runner (aggressive, impatient) than a nervous one. (Short
 * games are already run harder, through battingAggression's tempo.) Feeds the running calls, not the shots.
 */
export function runningRisk(inn, index) {
  const b = inn.bat[index].p.bat;
  let risk = RUN_RISK_BASE + inn.tempo * RUN_RISK_TEMPO;
  const rate = inn.requiredRate;
  const forDraw = inn.test && rate > TEST.drawRate;
  if (rate !== null && rate !== Infinity && inn.ballsLeft > 0 && !forDraw) {
    const scoring = inn.legal ? (6 * inn.runs) / inn.legal : rate;
    const behind = clamp((rate - Math.max(scoring, chasePar(inn))) / 3);
    const late = clamp(1 - inn.ballsLeft / 60);
    risk += RUN_RISK_CHASE * behind * (0.4 + 0.6 * late);
  }
  return risk + RUN_RISK_NATURE * (b.aggression - b.temperament);
}

/**
 * How the state of a chase pushes the batters: above par they go harder, well
 * below it they knock it around, and with few wickets left they temper both.
 */
function chaseAggression(inn) {
  const rate = inn.requiredRate;
  if (rate === null) return 0;
  if (inn.test && rate > TEST.drawRate) return TEST.forDraw;
  if (rate === Infinity || inn.runsNeeded > inn.ballsLeft * 3) return CHASE_MAX_PUSH;
  const push = clamp((rate - chasePar(inn)) * CHASE_PUSH_PER_RUN, -CHASE_MAX_PUSH, CHASE_MAX_PUSH);
  const wicketsLeft = 10 - inn.wkts;
  return push * (wicketsLeft <= 2 ? 0.6 : 1);
}

/** Between a spinner's loop and his dart (m/s), and the power a full dart takes off the shot. */
const LOOP_TO_DART = 23;
const RUSHED_POWER = 0.3;
/** How early (s) a spinner's ball 7 m/s slower than the last one has him, or how late a quicker one. */
const PACE_CHANGE = 0.024;

/** The computer batter's shot to delivery `d`, judged from an early read of it. */
export function pickShot(d, inn, rng) {
  const index = inn.striker;
  const skills = inn.bat[index].p.bat;
  const state = inn.batterState(index);
  const spinner = isSpinner(inn.bowler.p.bowl);
  const aggression = battingAggression(inn, index);
  const style = battingStyle(inn);
  const react = reactionTime(skills, state, spinner, d.speed);

  const readFrom = d.samples[Math.min(d.samples.length - 1, Math.floor((0.33 + react * 0.5) * 240 * (spinner ? 1.3 : 1)))];
  const read = simulateFlight(readFrom, readOf(d, d.expectedSpinKick * (0.7 + 0.3 * skills.vsSpin)), {
    bounced: d.bounceIndex >= 0 && readFrom.t >= d.samples[d.bounceIndex].t,
    stopZ: -0.2,
  });
  const misjudge =
    0.07 * (1.25 - skills.technique) * (1.3 - 0.3 * state.settled) * (inn.test ? TEST.read : 1) * moodEffect(inn).read;
  const atBat = crossingAtZ(read.samples, 1.4) ?? readFrom;
  const line = atBat.x + rng.normal(0, misjudge);
  const height = atBat.y + rng.normal(0, misjudge);
  const pitchZ = (read.pitchedAt?.z ?? 0) + rng.normal(0, misjudge * 6);
  const onStumps = Math.abs(line) < 0.2 && height < 0.85;

  // The battle: does this ball go at his weakness, repeat itself, or spring a surprise?
  const batter = inn.bat[index];
  const seenBall = describeBall(d);
  const weak = exploits(batter.p.weakness, seenBall, { spinner, settled: state.settled });
  const { familiar, surprise } = readAgainst(batter.seen, seenBall);
  const hard = difficulty({ weak, surprise, familiar });

  let type = "defend";
  const roll = rng.next();
  // A dart from a spinner gives no time to set up a big hit; a loop asks for one.
  const rushed = spinner ? clamp((d.speed - LOOP_TO_DART) / 4, -1, 1) : 0;
  if (line > (spinner ? 0.62 : 0.42)) {
    // Wide outside off.
    if (pitchZ > 7.5 && roll < 0.25 + aggression * 0.5) type = "cutpull";
    else if (pitchZ < 4.5 && roll < aggression * 0.6) type = "drive";
    else type = roll < 0.08 + 0.35 * aggression * (1 - skills.temperament) ? "drive" : "leave";
  } else if (line < -0.32) {
    // Down leg.
    type =
      pitchZ > 8 ? (roll < 0.4 + aggression * 0.4 ? "cutpull" : "leave") : roll < 0.55 + aggression * 0.3 ? "drive" : "leave";
  } else if (draggedDown(spinner, pitchZ)) {
    // Dragged down by a spinner: there to be hit.
    type = roll < 0.4 + aggression * 0.6 ? (height > 0.4 ? "cutpull" : "drive") : "defend";
  } else if (height > 1.25) {
    // Short: take it on, or (more often when it's really up there) sway out of the way.
    const hooker = batter.p.weakness === "hook";
    const takeOn = (aggression * 0.6 + skills.vsPace * 0.2) * (hooker ? 1 : height > 1.6 ? 0.3 : height > 1.35 ? 0.5 : 1);
    type = roll < takeOn ? "cutpull" : "leave";
  } else if (!spinner && pitchZ < 2.6 && pitchZ > 1.3 && onStumps) {
    // Yorker on the stumps: dig it out, unless he's going for broke.
    type = roll < aggression * 0.3 ? "drive" : "defend";
  } else if (pitchZ < 4.2 && pitchZ > 1.3) {
    type =
      roll < 0.5 + aggression * 0.45 ? (spinner && rng.chance(aggression * 0.35 * style.overSpin) ? "loft" : "drive") : "defend";
  } else if (pitchZ > 8 && onStumps) {
    type = roll < 0.25 + aggression * 0.45 ? "cutpull" : "defend";
  } else if (onStumps) {
    type = roll < 0.3 + aggression * 0.4 ? "drive" : "defend";
  } else {
    let leaveOdds = (0.18 + 0.4 * skills.temperament - 0.3 * aggression + (inn.ball.overs < 15 ? 0.12 : 0)) * style.leave;
    if (spinner) leaveOdds = line < 0.45 ? 0 : leaveOdds * 0.25;
    type = roll < leaveOdds ? "leave" : rng.chance(0.4) ? "defend" : "drive";
  }
  // The finish: nothing's left alone that can be reached, and there's no point in blocking.
  const finish = finishing(inn);
  if (finish > 0) {
    const reach = line > -0.75 && line < 1.05 && height < 1.6;
    if (type === "leave" && reach && rng.chance(FINISH_REACH * finish)) type = pitchZ > 6.5 || height > 1 ? "cutpull" : "drive";
    else if (type === "defend" && height < 1.2 && pitchZ > 1.6 && rng.chance(FINISH_HIT * finish))
      type = pitchZ > 8 ? "cutpull" : "drive";
  }
  // Weaknesses pull the bat towards the wrong shot.
  if (batter.p.weakness === "offStump" && weak > 0 && type === "leave" && rng.chance(0.25 * weak)) type = "drive";
  if (batter.p.weakness === "hook" && seenBall.length === "short" && height > 1.1) type = "cutpull";
  if (batter.p.weakness === "bouncer" && weak > 0 && height > 1.1 && rng.chance(0.7)) type = "defend";
  // Under pressure (or on a free hit) the impatient ones go for it.
  const slogOdds = inn.freeHit ? 0.7 : Math.max(0, inn.pressure - SLOG_FROM) * SLOG_RATE * (1.1 - skills.temperament);
  let slog = false;
  if (type !== "leave" && Math.abs(line) < 0.6 && rng.chance(slogOdds)) {
    type = pitchZ > 8 ? "cutpull" : "loft";
    slog = true;
  }
  // Nobody drives a ball at chest height.
  if ((type === "drive" || type === "loft") && height > 1.2) type = height > 1.5 ? "leave" : "defend";
  let softPush = false;
  if (type === "defend" && height < 1.1 && rng.chance(0.25 + 0.3 * aggression)) {
    type = "drive";
    softPush = true;
  }
  if (spinner && type === "drive" && rng.chance(aggression * 0.25 * style.overSpin * (1 - 0.7 * rushed))) type = "loft";
  // The format's style: lofted drives in a hurry, the odd ramp off a quick (sim/styles.js).
  if (!spinner && type === "drive" && rng.chance(style.loft * aggression * (1 - playingIn(inn, index)))) type = "loft";
  if (!spinner && type === "drive" && pitchZ > 1.5 && pitchZ < 5 && rng.chance(style.ramp * aggression)) type = "ramp";
  if (type === "drive" && pitchZ > 1.8 && rng.chance(FINISH_LOFT * finish)) {
    type = "loft";
    slog = true;
  }
  // Sweep the spinner when it's pitched up.
  if (
    spinner &&
    (type === "drive" || type === "defend") &&
    pitchZ > 1.5 &&
    pitchZ < 6 &&
    height < 0.8 &&
    rng.chance(aggression * 0.2 * (1 - 0.6 * rushed))
  ) {
    type = rng.chance(0.15) ? "reverseSweep" : "sweep";
  }

  // Limited overs: rather than block it or hit it hard to a fielder, work it into a gap for one.
  const working =
    (type === "defend" || type === "drive") && !slog && height < 1.1 && rng.chance(style.work * (1 - 0.5 * aggression));
  if (working) type = "drive";

  let charge =
    type === "defend" || type === "leave"
      ? 0
      : working
        ? rng.range(0.02, 0.3)
        : softPush
          ? rng.range(0, 0.12)
          : clamp(0.15 + aggression * 0.6 + rng.normal(0, 0.15) + (type === "loft" ? 0.15 : 0), 0.05, 1);
  if (slog) charge = Math.max(charge, rng.range(0.8, 1));
  else if (batter.p.weakness === "hook" && type === "cutpull" && height > 1.1) charge = Math.max(charge, rng.range(0.5, 0.8));
  // He's seen this one before: he's lined it up.
  if (familiar >= 3 && charge > 0) charge = Math.min(1, charge + 0.1);
  const fresh = playingIn(inn, index);
  charge = styledCharge(charge, style) * AI_SHOT_POWER * (1 - PLAY_IN_CHARGE * fresh) * (1 - RUSHED_POWER * Math.max(0, rushed));
  const vsType = spinner ? skills.vsSpin : skills.vsPace;
  const timingSd =
    ((0.03 - 0.012 * skills.timing - 0.006 * state.settled) * (1.25 - 0.4 * vsType) * (1 + charge * 0.4) + 0.006) *
    AI_TIMING_SPREAD *
    (1 - PLAY_IN_TIMING * fresh) *
    (inn.test ? TEST.timing : 1);
  // A slower ball he hasn't picked: through the shot too early.
  // A spinner's change of pace drags him the same way: early on the loop, late on the dart.
  const paceJump = spinner ? clamp((d.paceDrop ?? 0) / 7, -1, 1) * PACE_CHANGE * (1.2 - 0.6 * skills.vsSpin) : 0;
  const timingError = rng.normal((d.paceMisread ? -0.035 : 0) - paceJump, Math.max(0.006, timingSd) * Math.sqrt(hard));
  // His feet from his read of the length, so a misread can leave him on the wrong foot.
  const feet = computerFeet({
    type,
    pitchZ,
    line,
    spinner,
    footwork: skills.footwork,
    settled: state.settled,
    aggression,
    slog,
    rng,
    charge: style.charge,
  });
  // Going for it against spin, a sweep is slogged.
  const slogSweep = (type === "sweep" || type === "reverseSweep") && aggression > 0.7 && rng.chance(0.4);
  return {
    type,
    charge,
    timingError,
    feet,
    variant: slogSweep ? "slog" : null,
    foot: type === "defend" ? (feet.stride === "back" ? "back" : "front") : null,
    footwork: feet.across,
    difficulty: hard,
    battle: { seenBall, weak, familiar, surprise },
  };
}
