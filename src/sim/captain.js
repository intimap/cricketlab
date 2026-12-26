import { isSpinner } from "./teams.js";
import { MID_PITCH, bearingOf, fromBearing } from "./geometry.js";
import { positionName } from "./field.js";
import { deepLimit, inPowerplay, outsideRing } from "./powerplay.js";

/** With the new ball swinging in a limited-overs game, slips stay in for this many overs. */
const NEW_BALL_OVERS = 2;

/** The field the captain sets for the over (sim/field.js), from the bowler, the plan and the state of the game. */
export function pickFieldPreset(inn) {
  const spinner = !!inn.bowler && isSpinner(inn.bowler.p.bowl);
  const settled = inn.batterState(inn.striker).settled;
  if (inn.tempo > 0 && !inn.test) return limitedField(inn, spinner, settled);
  if (spinner) return inn.overPlan === "squeeze" ? "ring" : "spin";
  if (inn.overPlan === "short") return "bouncer";
  if (inn.overPlan === "squeeze") return "ring";
  if (inn.ball.overs < 25 || settled < 0.25 || inn.ball.reverse > 0.3) return "attacking";
  if (inn.bat[inn.striker].runs > 60 && inn.ball.hardness < 0.7) return "defensive";
  return "balanced";
}

/** Limited overs: the new ball, the powerplay, then the boundary guarded. */
function limitedField(inn, spinner, settled) {
  if (inPowerplay(inn)) return !spinner && inn.overNo < NEW_BALL_OVERS && inn.ball.swing > 0.18 ? "attacking" : "powerplay";
  // Fifty overs: a new man in the middle overs gets catchers.
  if (inn.oversLimit > 20 && inn.overNo < inn.oversLimit * 0.7 && settled < 0.15) return spinner ? "spin" : "balanced";
  return "spread";
}

/**
 * The adapting captain. It remembers, ball by ball, where each batter has scored and what was bowled to him
 * (inn.chart), then puts a man where the runs are going and bowls more of what he hasn't hit. How much it
 * notices and how soon is its sharpness, 0..1 (Match.captain.sharp, from the player's level).
 */
export const SHARPNESS = { easy: 0.25, normal: 0.6, hard: 1 };
export const DEFAULT_SHARPNESS = 0.6;

/** Older balls count for less: each one back keeps this much. */
const MEMORY = 0.94;
/** A scoring area is this wide (degrees either side, falling away). */
const AREA = 16;
/** Runs' worth of heat in one area before the captain moves someone: the sharpest, and the dullest. */
const NOTICE_SHARP = 6;
const NOTICE_DULL = 16;
/** A man this close (degrees) to the hot spot already has it covered. */
const COVERED = 10;
/** Boundary riders stand this far from the middle of the ground (m). */
const ROPE_SPOT = 62;
/** Where the ball can't be swept up by an outfielder: the keeper's arc. */
const BEHIND = 160;

/** What each of `striker`'s balls was worth and where it went, newest first, in his own frame. */
function ballsTo(inn, striker) {
  return (inn.chart ?? [])
    .filter((b) => b.striker === striker)
    .reverse()
    .map((b, age) => ({
      weight: MEMORY ** age,
      runs: b.runs,
      wicket: b.wicket,
      bearing: b.reach ? bearingOf(b.reach.x * b.facing, b.reach.z) : null,
      pitched: b.pitched ? { x: b.pitched.x * b.facing, z: b.pitched.z } : null,
    }));
}

const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

/** How much he has scored around `bearing`: boundaries most, since a man there would have stopped them. */
function heatAt(balls, bearing) {
  let heat = 0;
  for (const b of balls) {
    if (b.bearing === null || !b.runs) continue;
    const worth = b.runs >= 4 ? b.runs : b.runs * 0.4;
    heat += b.weight * worth * Math.exp(-((apart(b.bearing, bearing) / AREA) ** 2));
  }
  return heat;
}

/** The areas he's scoring in, hottest first: [{ bearing, heat }], each past `need`, at most `most` of them. */
export function hotAreas(inn, striker, need, most = 2) {
  const balls = ballsTo(inn, striker);
  const found = [];
  while (found.length < most) {
    let best = null;
    for (let bearing = -BEHIND; bearing <= BEHIND; bearing += 8) {
      if (found.some((f) => apart(f.bearing, bearing) < AREA * 2)) continue;
      const heat = heatAt(balls, bearing);
      if (heat >= need && (!best || heat > best.heat)) best = { bearing, heat };
    }
    if (!best) break;
    found.push(best);
  }
  return found;
}

/** On the rope at `bearing` from the striker. */
function ropeSpot(bearing) {
  const u = fromBearing(bearing, 1);
  const along = u.z * MID_PITCH;
  return fromBearing(bearing, along + Math.sqrt(along * along + ROPE_SPOT ** 2 - MID_PITCH ** 2));
}

/**
 * Set the field: the captain's usual one for the over, then men moved to where this batter is scoring.
 * Leaves inn.fieldChange ({ from, to, striker }) when a move is news, for the screen and the commentators.
 */
export function setCaptainsField(inn, sharp = DEFAULT_SHARPNESS) {
  inn.setPreset(pickFieldPreset(inn));
  if (inn.test && inn.preset !== "defensive" && inn.preset !== "balanced") return;
  const balls = ballsTo(inn, inn.striker);
  const need = NOTICE_DULL + (NOTICE_SHARP - NOTICE_DULL) * sharp;
  const limit = Math.min(deepLimit(inn), 5);
  const placed = new Set();
  const moves = [];
  for (const { bearing } of hotAreas(inn, inn.striker, need, sharp >= 0.9 ? 2 : 1)) {
    const spots = inn.placements.map((p, i) => ({ i, out: outsideRing(p.pos), at: bearingOf(p.pos.x, p.pos.z) }));
    const free = spots.filter((s) => !placed.has(s.i));
    const near = spots.find((s) => s.out && apart(s.at, bearing) <= COVERED);
    if (near) {
      placed.add(near.i);
      continue;
    }
    // Someone deep where he isn't scoring; with none out there to spare, someone from the ring if that's allowed.
    const deep = free.filter((s) => s.out);
    const from = spots.filter((s) => s.out).length < limit ? free.filter((s) => !s.out) : deep;
    const cold = (from.length ? from : deep).sort((a, b) => heatAt(balls, a.at) - heatAt(balls, b.at))[0];
    if (!cold) continue;
    const pos = ropeSpot(bearing);
    const was = inn.placements[cold.i].name;
    inn.placements[cold.i] = { name: positionName(pos), pos };
    placed.add(cold.i);
    moves.push({ from: was, to: inn.placements[cold.i].name });
  }
  noteMove(inn, moves[0]);
}

/** A move is news once: not again for the same batter and place. */
function noteMove(inn, move) {
  if (!move) return;
  inn.fieldNews ??= {};
  if (inn.fieldNews[inn.striker] === move.to) return;
  inn.fieldNews[inn.striker] = move.to;
  inn.fieldChange = { ...move, striker: inn.striker };
}

/**
 * What can be bowled at a batter who's scoring: the ball, and what it's expected to cost (runs a ball, a
 * wicket counted as five saved) before he's faced any. Wide of off on a length is the hardest to get away.
 */
const PACE_PLANS = [
  { key: "good", line: 0.12, length: 6.5, cost: 0.9 },
  { key: "wide", line: 0.45, length: 6.5, cost: 0.95 },
  { key: "yorker", line: 0.02, length: 1.9, cost: 1.1, needs: "yorker" },
  { key: "wideYorker", line: 0.5, length: 2, cost: 1.1, needs: "yorker" },
  { key: "short", line: -0.05, length: 9.5, cost: 1.6 },
];
const SPIN_PLANS = [
  { key: "wide", line: 0.45, length: 5.8, cost: 0.9 },
  { key: "good", line: 0.15, length: 6.6, cost: 0.95 },
  { key: "short", line: 0.1, length: 7.8, cost: 1 },
];
/** How many balls the captain's own expectations are worth against what it has seen. */
const TRUST = 3;
/** He has to have faced this many, and be scoring at this many runs a ball, before they bowl to a plan for him. */
const WATCH_BALLS = 5;
const HITTING_RATE = 1;

const planOf = (pitched, plans) => {
  let best = null;
  let near = Infinity;
  for (const p of plans) {
    const d = Math.hypot((pitched.x - p.line) * 6, pitched.z - p.length);
    if (d < near) [near, best] = [d, p];
  }
  return near < 2 ? best : null;
};

/** What each plan has cost against this batter so far, mixed with what's expected: [{ plan, cost }], best first. */
export function plansAgainst(inn, striker, spinner, has) {
  const plans = (spinner ? SPIN_PLANS : PACE_PLANS).filter((p) => !p.needs || has(p.needs));
  const seen = new Map(plans.map((p) => [p.key, { n: TRUST, cost: TRUST * p.cost }]));
  for (const b of ballsTo(inn, striker)) {
    const p = b.pitched && planOf(b.pitched, plans);
    if (!p) continue;
    const s = seen.get(p.key);
    s.n += b.weight;
    s.cost += b.weight * (b.runs - (b.wicket ? 5 : 0));
  }
  return plans.map((plan) => ({ plan, cost: seen.get(plan.key).cost / seen.get(plan.key).n })).sort((a, b) => a.cost - b.cost);
}

/** Is he getting away from them? Then they bowl to a plan for him, more often the sharper the captain. */
export function bowlToPlan(inn, delivery, sharp, rng) {
  const recent = ballsTo(inn, inn.striker).slice(0, 12);
  if (inn.test || inn.nets || recent.length < WATCH_BALLS) return delivery;
  const rate = recent.reduce((sum, b) => sum + b.runs, 0) / recent.length;
  if (rate < HITTING_RATE || !rng.chance(0.85 * sharp)) return delivery;
  const skills = inn.bowler.p.bowl;
  const spinner = isSpinner(skills);
  const choices = plansAgainst(inn, inn.striker, spinner, (t) => skills.repertoire.includes(t));
  // Mostly the best, sometimes the next best, so it isn't the same ball six times.
  const { plan } = choices[rng.chance(0.7) ? 0 : Math.min(1, choices.length - 1)];
  const intent = { ...delivery.intent, line: plan.line + rng.normal(0, 0.05), length: plan.length + rng.normal(0, 0.3) };
  if (plan.needs) intent.type = plan.needs;
  else if (!spinner && (intent.type === "yorker" || intent.type === "bouncer")) intent.type = "seam";
  return { ...delivery, intent };
}
