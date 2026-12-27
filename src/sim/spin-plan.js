import { expectedTurnAtBat } from "./delivery.js";
import { crackX, worthAiming } from "./pitch-traits.js";

/**
 * What the computer's spinner tries next (sim/ai.js pickDeliveryPlan): which ball, where it pitches, and how he
 * flights it. He mixes his flight, because it's the change of pace that beats a set batter: a loop after a dart.
 */

/** How often each plan flights it, and fires it in flat (the rest are stock balls). */
const FLIGHT_MIX = {
  stock: [0.24, 0.24],
  rough: [0.15, 0.15],
  flight: [0.6, 0.12],
  squeeze: [0.06, 0.55],
};
/** In a hurry (a T20) more of them are darts. */
const HURRY = 0.15;
/** Where the turn is meant to bring it, just outside off stump (m, + his off side). */
const ARRIVES = { offspin: 0.1, legspin: 0.14 };
/** How often he goes for a crack that's in a good place, on the most cracked pitch. */
const CRACK_SHARE = 0.25;

function flightFor(plan, inn, rng) {
  const [low, high] = FLIGHT_MIX[plan] ?? FLIGHT_MIX.stock;
  const roll = rng.next();
  if (inn.bowler.stamina < 0.3) return roll < 0.5 ? "low" : "med";
  return roll < low ? "low" : roll > 1 - high - HURRY * inn.tempo ? "high" : "med";
}

export function planSpin(inn, plan, rng) {
  const skills = inn.bowler.p.bowl;
  const has = (t) => skills.repertoire.includes(t);
  const stock = skills.style === "offspin" ? "offspin" : "legspin";
  const effort = flightFor(plan, inn, rng);
  // A loop is pitched up to bring him forward, a dart a little shorter.
  let length = 5.2 + (effort === "low" ? -0.35 : effort === "high" ? 0.3 : 0) + rng.normal(0, 0.45);
  if (plan === "rough") length = 4.6 + rng.normal(0, 0.4);
  if (rng.chance(0.06)) length = 7.5;
  if (has("googly") && rng.chance(0.1)) return { type: "googly", line: 0.1, length, effort };
  if (has("armBall") && rng.chance(0.11))
    return { type: "armBall", line: 0.05, length, effort: effort === "low" ? "med" : effort };
  if (rng.chance(0.03)) return { type: "seam", line: 0.05, length, effort: "med" };
  let line = ARRIVES[stock] - expectedTurnAtBat({ type: stock, length, effort }, skills, inn.ball, inn.pitch);
  // Leg-spinner into the rough outside leg; off-spinner into the patch outside off.
  if (plan === "rough") line = stock === "offspin" ? 0.5 : -0.55;
  return { type: stock, line, length, effort };
}

/**
 * Somewhere to land it on a crack that could bowl him, or null: { line, length }. Only for a right-armer to a
 * right-hander, whose lines are the pitch's own.
 */
export function aimAtCrack(inn, rng) {
  const { pitch } = inn;
  if (!rng.chance(CRACK_SHARE * pitch.traits.cracks)) return null;
  const crack = (pitch.cracks[inn.overNo % 2] ?? []).find(worthAiming);
  if (!crack) return null;
  const length = rng.range(crack.z0, crack.z1);
  return { line: crackX(crack, length), length };
}
