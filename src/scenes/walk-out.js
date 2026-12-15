import { keys, mouse } from "../engine/input.js";
import { battingRating } from "../sim/ratings.js";
import { walkoutStat } from "../sim/walkout-stats.js";
import { gateOf } from "../render/venue/venue-map.js";
import { gateCamera } from "../render/venue/venue-cameras.js";
import { playerKit } from "../render/kit.js";
import { drawGateWalk, drawWalkOutCaption } from "../render/walk-out.js";
import { battersWalk } from "./walkout-level.js";

/**
 * The walk-outs: after a wicket, the new batter walking out to the middle with his name and a stat on a
 * caption (sim/walkout-stats.js); at the start of an innings, the fielding side jogging out to their places
 * and then the openers walking out (scenes/team-walk-out.js). On a ground built from a map the batters come
 * through its gate camera (the players' gate: render/venue/venue-map.js gateOf); on a painted ground, in the
 * close view, walking in to their creases. Space, Enter or a tap skips it; the WALK-OUTS setting
 * (scenes/walkout-level.js) turns them off. Looking only: nothing here touches the match or its dice.
 */

/** How long a new batter's walk-out lasts (s), how soon a press skips it, and how fast he walks (m/s). */
export const WALK_TIME = 4.2;
export const SKIP_AFTER = 0.3;
const PACE = 1.45;
/** The close view's walk-in: from this far behind his crease and out to the side (m) to his guard. */
const CLOSE_FROM = { back: 7, aside: 2.6 };
/** Strides a second, for the walk's legs (render/rig/figure-poses.js "walk" cycles). */
const STRIDES = 0.95;
/** Two batters walking out together, this far apart (m). */
const SIDE_BY_SIDE = 1.3;

/** The batter coming in after this ball's wicket: the striker if he's new (no ball faced), else the non-striker. */
export function freshBatter(inn) {
  return inn.bat[inn.striker].balls === 0 && inn.bat[inn.striker].batted ? inn.striker : inn.nonStriker;
}

/** Is a new batter coming in after this ball? (Not in the nets, nor when the innings is over, nor set OFF.) */
export function walkOutDue(scene) {
  const done = scene.cur?.done;
  return battersWalk() && !scene.nets && !!done?.rec.wicket && !done.applied.inningsOver && scene.inn.wkts < 10;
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

/** A caption's stat, not one already shown this match (unless nothing else fits). */
export function pickStat(scene, ctx, stats) {
  scene.walkStats ??= new Set();
  const stat = walkoutStat(ctx, scene.walkStats, stats);
  scene.walkStats.add(stat.id);
  return stat.text;
}

/** The gate camera's setting for this ground ({ bearing, fence, cam }), or null on a painted ground. */
export function gateShot(scene) {
  const map = scene.ground.venue;
  const gate = map ? gateOf(map) : null;
  if (!gate) return null;
  return { bearing: gate.bearing, fence: map.fence.radius, cam: gateCamera(gate, map.fence.radius) };
}

/** Start the walk-out for the batter coming in. */
export function startWalkOut(scene) {
  const inn = scene.inn;
  const idx = freshBatter(inn);
  const p = inn.bat[idx].p;
  const striker = idx === inn.striker;
  scene.walkOut = {
    then: "return",
    gate: gateShot(scene),
    shots: [
      {
        kind: "batters",
        time: WALK_TIME,
        name: p.name.toUpperCase(),
        stat: pickStat(scene, statContext(scene, idx)),
        walkers: [{ striker, kit: playerKit(scene.kitBat, p) }],
      },
    ],
  };
  scene.setPhase("walkout");
}

/** The shot on now: { ...shot, t } with `t` s into it, or null once they're all done. */
export function walkShot(scene) {
  const walk = scene.walkOut;
  if (!walk) return null;
  let t = scene.phaseT;
  for (const shot of walk.shots) {
    if (t < shot.time) return { ...shot, t };
    t -= shot.time;
  }
  return null;
}

/** Is the walk-out on the wide view just now (the fielders jogging out)? */
export const walkOnWide = (scene) => scene.phase === "walkout" && walkShot(scene)?.kind === "field";

/** A frame of it: on to the next ball once it's over or skipped. */
export function updateWalkOut(scene) {
  const skip = scene.phaseT > SKIP_AFTER && (keys.pressed("Space") || keys.pressed("Enter") || mouse.pressed);
  if (!skip && walkShot(scene)) return;
  const then = scene.walkOut?.then;
  scene.walkOut = null;
  if (then === "nextBall") scene.nextBall();
  else scene.setPhase("return");
}

/**
 * Where the walkers are on the gate camera, `shot.t` s in: from the gate, straight in towards the middle, side
 * by side when there are two.
 */
export function gateWalkers(gate, shot) {
  const a = (gate.bearing * Math.PI) / 180;
  const r = gate.fence + 1 - PACE * shot.t;
  const n = shot.walkers.length;
  return shot.walkers.map((w, i) => {
    const off = (i - (n - 1) / 2) * SIDE_BY_SIDE;
    return {
      x: Math.sin(a) * r + Math.cos(a) * off,
      z: Math.cos(a) * r - Math.sin(a) * off,
      heading: (gate.bearing + 180) % 360,
      kit: w.kit,
      phase: shot.t * STRIDES + i * 0.5,
    };
  });
}

/**
 * The close view's walk-in for a new batter, `t` s into a shot of `time` s: { x, z, phase, done } in the world
 * (m), from behind his crease (`striker`) or the far one, and out to the side, easing into place as the shot
 * ends. `to`: where he ends up.
 */
export function closeWalker(striker, t, to, time = WALK_TIME) {
  const k = Math.min(1, t / (time * 0.85));
  const ease = 1 - (1 - k) * (1 - k);
  const away = striker ? -1 : 1;
  return {
    x: to.x + CLOSE_FROM.aside * Math.sign(to.x || 1) * (1 - ease),
    z: to.z + away * CLOSE_FROM.back * (1 - ease),
    phase: t * STRIDES,
    done: k >= 1,
  };
}

/**
 * Are the batters on the gate camera? Decided as their shot starts, by whether its picture is drawn yet
 * (scenes/venue-view.js draws it ahead), so it never cuts part-way through a walk.
 */
function onGate(scene) {
  const walk = scene.walkOut;
  if (!walk?.gate) return false;
  walk.onGate ??= !!scene.groundArt?.gateFor?.();
  return walk.onGate;
}

/** Who's walking in on the close view just now: { striker, nonStriker, t, time } (which are new), or null. */
export function closeWalking(scene) {
  if (scene.phase !== "walkout") return null;
  const shot = walkShot(scene);
  if (shot?.kind !== "batters" || onGate(scene)) return null;
  return {
    striker: shot.walkers.some((w) => w.striker),
    nonStriker: shot.walkers.some((w) => !w.striker),
    t: shot.t,
    time: shot.time,
  };
}

/** The walk-out's own picture (the gate camera), or false to draw the close or wide view under it. */
export function drawWalkOutPicture(scene) {
  const walk = scene.walkOut;
  const shot = walkShot(scene);
  if (shot?.kind !== "batters" || !onGate(scene)) return false;
  const picture = scene.groundArt.gateFor();
  if (!picture) return false;
  drawGateWalk(picture, walk.gate.cam, gateWalkers(walk.gate, shot));
  return true;
}

/** The caption over it, sliding in again for each shot. */
export function drawWalkOutOverlay(scene) {
  const shot = walkShot(scene);
  if (shot) drawWalkOutCaption(shot.name, shot.stat, shot.t, scene.phaseT > SKIP_AFTER);
}
