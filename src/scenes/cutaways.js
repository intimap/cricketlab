import { putDown } from "../sim/drops.js";
import { hintLineOf } from "./new-player.js";
import { raising } from "./reactions.js";

/**
 * What television shows between balls now and then: the bowler with his hands on his hips and the crowd a blur behind him,
 * or the crowd enjoying a four. Only in the time the fielders take to get back, so nobody waits for it. Which balls get one is
 * for show, so it's not the match's dice.
 */

/** How often a quiet ball gets the bowler and a four gets the crowd, and at least this many balls between any two. */
const OFTEN = { bowler: 0.25, fans: 0.5 };
const APART = 6;
/** When it comes (s after the ball's dead), and not till the bowler's back out of his follow-through (s after the ball's hit). */
const FROM = { bowler: 0.35, fans: 0.7 };
const RECOVERED = 1.7;

/** Which this ball gets: "bowler", "fans" or null. Settled once. */
function chosen(scene) {
  const { cur, inn } = scene;
  if (cur.cutaway !== undefined) return cur.cutaway;
  const { rec } = cur.done;
  const since = inn.chart.length - (scene.lastCutaway?.inn === inn ? scene.lastCutaway.at : -APART);
  // (A line up telling a new player what happened stays readable.)
  const busy = rec.wicket || putDown(rec) || rec.nearRunout || hintLineOf(scene) || raising(scene, rec.striker);
  const kind = rec.boundary === 4 && rec.runsBat === 4 ? "fans" : !rec.boundary && rec.total <= 1 ? "bowler" : null;
  const on = kind && !busy && !scene.nets && !scene.lesson && since >= APART && Math.random() < OFTEN[kind];
  if (on) scene.lastCutaway = { inn, at: inn.chart.length };
  return (cur.cutaway = on ? kind : null);
}

/** The cutaway on just now ("bowler", "fans"), or null. */
export function cutaway(scene) {
  const { cur, phase, phaseT } = scene;
  if (!cur?.done || !cur.play || scene.cam !== "auto" || (phase !== "after" && phase !== "return")) return null;
  const kind = chosen(scene);
  if (!kind || (phase === "after" && phaseT < FROM[kind])) return null;
  return kind === "bowler" && cur.t - cur.play.res.start.t < RECOVERED ? null : kind;
}
