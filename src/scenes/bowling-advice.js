import { Rng } from "../sim/rng.js";
import { pickDeliveryPlan } from "../sim/ai.js";
import { deliveryName, aimAllowance, lineName } from "../sim/delivery.js";
import { armOf } from "../sim/bowling-side.js";
import { selectedWicketSide } from "./bowling-side.js";

/**
 * The keeper's word while the player sets up a ball: the ball the computer's own plan for the over
 * would bowl next (sim/ai.js), from what the player knows (the over plan only uses a weakness once it's
 * been given away). Enter takes it. Rolled on presentation dice, so asking never changes the match.
 */

/** The keeper's suggestion for the next ball: { intent, short (as its button says it: scenes/bowling-controls.js) }. */
export function suggestBall(scene) {
  const inn = scene.inn;
  const rng = new Rng(Math.floor(Math.random() * 2 ** 31));
  const { intent } = pickDeliveryPlan(inn, rng);
  const skills = inn.bowler.p.bowl;
  // The computer's lines are for a right-armer over the wicket to a right-hander: allow for the angle and turn.
  const flip = scene.match.facing * armOf(skills);
  const allow = aimAllowance(intent, skills, inn.ball, inn.pitch, flip, selectedWicketSide(scene));
  const plan = { ...intent, line: intent.line + allow };
  // (Short enough for a button: the length only where the ball doesn't say it.)
  const where = plan.type === "yorker" || plan.type === "bouncer" ? "" : `, ${lineName(intent.line)}`;
  return { intent: plan, short: `${deliveryName(plan.type, skills)}${where}`.toUpperCase() };
}

/** The player takes the keeper's ball (the "takeAdvice" action): delivery, effort and aim. */
export function takeAdvice(scene, plan) {
  scene.deliveryType = plan.type;
  scene.effort = plan.effort;
  scene.target = { line: plan.line, length: plan.length };
}
