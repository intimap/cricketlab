import { clamp } from "../math.js";
import { isSpinner } from "./teams.js";

/**
 * Who bowls when. In a Test the captain goes by the conditions and who's fresh, in long spells. In limited overs
 * everyone has a share and no more, so he plans it: short spells, and his two best finishers held back so they have
 * the last fifth of the innings between them.
 */

/** The last overs, kept for the finishers: this share of the innings. */
const DEATH_SHARE = 0.2;
/** Overs in a spell, as a share of the innings (two of twenty, five of fifty), and one more for a spinner in a long game. */
const SPELL_SHARE = 0.1;

const qualityOf = ({ accuracy, swing, seam, spin }) => (accuracy + Math.max(swing, seam, spin)) / 2;
/** How good he'd be at the end: his quality, and a yorker or a slower ball to go to. Pace before spin. */
const finisherOf = (skills) =>
  qualityOf(skills) +
  (skills.repertoire.includes("yorker") ? 0.1 : 0) +
  (skills.repertoire.includes("slower") ? 0.03 : 0) -
  (isSpinner(skills) ? 0.15 : 0);

/** The two he'd have bowling at the end (places in inn.bowl). */
export function finishers(inn) {
  return inn.bowl
    .map((b, i) => ({ i, worth: b.suspended ? -1 : finisherOf(b.p.bowl) }))
    .sort((a, b) => b.worth - a.worth)
    .slice(0, 2)
    .map((b) => b.i);
}

/** The first over of the last fifth. */
export const deathFrom = (overs) => overs - Math.max(1, Math.round(overs * DEATH_SHARE));

/** The plan as it stands: who the finishers are, the overs each must have left for the end, and how many go before it. */
function planOf(inn) {
  const overs = inn.oversLimit;
  const from = deathFrom(overs);
  return {
    last: finishers(inn),
    from,
    hold: Math.ceil((overs - from) / 2),
    before: from - inn.overNo,
    spell: Math.max(1, Math.round(overs * SPELL_SHARE)),
  };
}

/** What the plan adds to bowler `i`'s case for this over. */
function byPlan(inn, i, { last, from, hold, before, spell }) {
  const b = inn.bowl[i];
  const left = inn.bowlerQuota / 6 - Math.ceil(b.balls / 6);
  const finisher = last.includes(i);
  let score = qualityOf(b.p.bowl) * 1.4;
  // From this end, he finishes his spell, and then has a rest.
  const long = spell + (spell > 3 && isSpinner(b.p.bowl) ? 1 : 0);
  if (b.lastOver === inn.overNo - 2) score += b.spell < long ? 0.35 : -0.9;
  if (inn.overNo >= from) return score + (finisher ? 1.2 : 0);
  if (finisher && left <= hold) return score - 2;
  // The others' overs have to go somewhere before then: whoever has most to get through.
  return score + clamp((left - (finisher ? hold : 0)) / Math.max(1, before)) * 0.8;
}

/** The computer's (or the suggested) bowler for the next over: by the plan in limited overs, else by form and fatigue. */
export function pickBowler(inn) {
  const plan = inn.test || inn.nets || !Number.isFinite(inn.oversLimit) ? null : planOf(inn);
  const ball = inn.ball;
  let best = -1;
  let bestScore = -1e9;
  // Whoever bowled the over before last can carry on their spell from this end.
  const thisEnd = inn.bowl.findIndex((b) => b.lastOver === inn.overNo - 2);
  inn.bowl.forEach((b, i) => {
    if (!inn.canBowl(i)) return;
    const skills = b.p.bowl;
    const spinner = isSpinner(skills);
    let suits = 0.5;
    if (spinner) suits = 0.25 + 0.55 * ball.rough + 0.6 * (inn.pitch.turn - 0.6) + 0.15 * inn.pitch.wear;
    else if (skills.style === "swing") suits = 0.5 + 0.45 * ball.swing + 0.6 * ball.reverse;
    else if (skills.style === "fast")
      suits = 0.55 + 0.35 * ball.hardness + 0.2 * inn.pitch.type.bounce - 0.25 + 0.4 * ball.reverse;
    else suits = 0.42 + 0.1 * ball.seam;
    const quality = (skills.accuracy + Math.max(skills.swing, skills.seam, skills.spin)) / 2;
    let score = suits * 0.8 + quality * 0.6 + b.stamina * 0.9;
    if (b.stamina < 0.45) score -= 0.6;
    if (plan) score = suits * 0.5 + b.stamina * 0.5 + byPlan(inn, i, plan);
    else if (i === thisEnd && b.stamina > 0.62 && b.spell < (spinner ? 14 : 7)) score += 0.45;
    if (!plan && b.spell >= (spinner ? 16 : 8)) score -= 0.6;
    score += inn.rng.normal(0, 0.05);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best < 0 ? inn.bowl.findIndex((_, i) => inn.canBowl(i)) : best;
}
