import { keys, mouse } from "../engine/input.js";
import { battingRating } from "../sim/ratings.js";
import { walkoutStat } from "../sim/walkout-stats.js";
import { gateOf } from "../render/venue/venue-map.js";
import { gateCamera } from "../render/venue/venue-cameras.js";
import { playerKit } from "../render/kit.js";
import { drawGateWalk, drawWalkOutCaption } from "../render/walk-out.js";

/**
 * The walk-outs: after a wicket, the new batter walking out to the middle with his name and a stat on a
 * caption (sim/walkout-stats.js). On a ground built from a map, through its gate camera (the players' gate:
 * render/venue/venue-map.js gateOf); on a painted ground, in the close view, walking in to his crease. It
 * follows the wicket's replay and comes before the next ball (and any bowling change); Space, Enter or a tap
 * skips it. Looking only: nothing here touches the match or its dice.
 */

/** How long a walk-out lasts (s), how soon a press skips it, and how fast he walks (m/s). */
export const WALK_TIME = 4.2;
const SKIP_AFTER = 0.3;
const PACE = 1.45;
/** The close view's walk-in: from this far behind his crease and out to the side (m) to his guard. */
const CLOSE_FROM = { back: 7, aside: 2.6 };
/** Strides a second, for the walk's legs (render/rig/figure-poses.js "walk" cycles). */
const STRIDES = 0.95;

/** The batter coming in after this ball's wicket: the striker if he's new (no ball faced), else the non-striker. */
export function freshBatter(inn) {
  return inn.bat[inn.striker].balls === 0 && inn.bat[inn.striker].batted ? inn.striker : inn.nonStriker;
}

/** Is a new batter coming in after this ball? (Not in the nets, nor when the innings is over.) */
export function walkOutDue(scene) {
  const done = scene.cur?.done;
  return !scene.nets && !!done?.rec.wicket && !done.applied.inningsOver && scene.inn.wkts < 10;
}

/** On from the ball (after its replay): the walk-out if a new batter's coming in, else back to the marks. */
export function toReturn(scene) {
  if (walkOutDue(scene)) startWalkOut(scene);
  else scene.setPhase("return");
}

/** What the stats know about him (sim/walkout-stats.js ctx). */
export function statContext(scene, idx) {
  const inn = scene.inn;
  const p = inn.bat[idx].p;
  const balls = inn.oversLimit * 6 - inn.legal;
  const limited = !scene.match.clock;
  const earlier = scene.match.innings.find((i) => i !== inn && i.batTeam === inn.batTeam);
  const before = earlier?.bat[idx];
  return {
    slot: idx,
    rating: battingRating(p),
    t20: limited && inn.oversLimit <= 20,
    score: { runs: inn.runs, wkts: inn.wkts },
    chase: limited && inn.target !== null ? { runs: inn.target - inn.runs, balls } : null,
    first: before?.batted ? { runs: before.runs, balls: before.balls, out: before.out } : null,
    season: seasonOf(scene, p),
  };
}

/** His season's batting so far (season mode), or null. */
function seasonOf(scene, p) {
  const season = scene.cfg?.format === "season" ? scene.game?.season : null;
  if (!season) return null;
  return Object.values(season.stats.bat).find((s) => s.name === p.name) ?? { runs: 0, balls: 0, inns: 0, outs: 0, best: 0 };
}

/** Start the walk-out for the batter coming in. */
export function startWalkOut(scene) {
  const inn = scene.inn;
  const idx = freshBatter(inn);
  const p = inn.bat[idx].p;
  scene.walkStats ??= new Set();
  const stat = walkoutStat(statContext(scene, idx), scene.walkStats);
  scene.walkStats.add(stat.id);
  const map = scene.ground.venue;
  const gate = map ? gateOf(map) : null;
  const picture = gate ? scene.groundArt?.gateFor?.() : null;
  scene.walkOut = {
    idx,
    striker: idx === inn.striker,
    name: p.name.toUpperCase(),
    stat: stat.text,
    kit: playerKit(scene.kitBat, p),
    gate: picture ? { bearing: gate.bearing, fence: map.fence.radius, cam: gateCamera(gate, map.fence.radius) } : null,
  };
  scene.setPhase("walkout");
}

/** A frame of it: on to the next ball once it's over or skipped. */
export function updateWalkOut(scene) {
  const skip = scene.phaseT > SKIP_AFTER && (keys.pressed("Space") || keys.pressed("Enter") || mouse.pressed);
  if (!skip && scene.phaseT < WALK_TIME) return;
  scene.walkOut = null;
  scene.setPhase("return");
}

/** Where he is on the gate camera `t` s in: from the gate, straight in towards the middle. */
export function gateWalker(walk, t) {
  const a = (walk.gate.bearing * Math.PI) / 180;
  const r = walk.gate.fence + 1 - PACE * t;
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, heading: (walk.gate.bearing + 180) % 360, kit: walk.kit, phase: t * STRIDES };
}

/**
 * The close view's walk-in for whichever batter is new, `t` s in: { x, z, phase, done } in the world (m), from
 * behind his crease and out to the side, easing into his guard as the walk-out ends. `to`: where he ends up.
 */
export function closeWalker(walk, t, to) {
  const k = Math.min(1, t / (WALK_TIME * 0.85));
  const ease = 1 - (1 - k) * (1 - k);
  const away = walk.striker ? -1 : 1;
  return {
    x: to.x + CLOSE_FROM.aside * Math.sign(to.x || 1) * (1 - ease),
    z: to.z + away * CLOSE_FROM.back * (1 - ease),
    phase: t * STRIDES,
    done: k >= 1,
  };
}

/** The walk-out's own picture (the gate camera), or false to draw the close view with the walk-in. */
export function drawWalkOutPicture(scene) {
  const walk = scene.walkOut;
  if (!walk?.gate) return false;
  const picture = scene.groundArt.gateFor();
  if (!picture) return false;
  drawGateWalk(picture, walk.gate.cam, gateWalker(walk, scene.phaseT));
  return true;
}

/** The caption over it. */
export function drawWalkOutOverlay(scene) {
  const walk = scene.walkOut;
  if (walk) drawWalkOutCaption(walk.name, walk.stat, scene.phaseT, scene.phaseT > SKIP_AFTER);
}
