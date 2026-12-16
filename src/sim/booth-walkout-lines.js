import { byCase, voiceLines } from "./lines.js";

/**
 * The box on the walk-outs (scenes/walk-out.js): the side taking the field (a limited-overs game's or a
 * Test's), the openers, and a new batter, by how he comes in (the usual, at a collapse, in a chase, as a
 * nightwatchman, on debut). Lines in sim/lines/scene.json ("walkOut"); voice order as in the other banks.
 */

const WALK_OUT = byCase("walkOut", voiceLines);

const fill = (text, facts) => text.replace(/\{(\w+)\}/g, (_, k) => String(facts[k] ?? "")).toUpperCase();

/** One voice's line for a walk-out. facts: { team, b (the batter), score, need, balls }. */
export function walkOutCall(who, kase, facts, pick) {
  return fill(pick((WALK_OUT[kase] ?? WALK_OUT.batter)[who]), facts);
}
