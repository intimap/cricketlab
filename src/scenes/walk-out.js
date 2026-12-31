import { keys, mouse } from "../engine/input.js";
import { battingRating } from "../sim/ratings.js";
import { arrivalCard } from "../sim/player-card.js";
import { drawStatCard } from "../render/y2k/y2k-stat-card.js";
import { walkoutStat } from "../sim/walkout-stats.js";
import { gateOf } from "../render/venue/venue-map.js";
import { gateCamera } from "../render/venue/venue-cameras.js";
import { playerKit } from "../render/kit.js";
import { playerBust } from "../render/y2k/y2k-busts.js";
import { drawWalkOutCaption } from "../render/walk-out.js";
import { JOG_PACE, newBatterLook, outBatterLook, PACE, RAISE_BAT_FROM } from "../render/walk-out-poses.js";
import { homeGroundOf } from "../render/home-grounds.js";
import { sfx } from "../engine/audio.js";
import { battersWalk } from "./walkout-level.js";
import { onWalkOut } from "./booth-beats.js";
import { drawPosterGate } from "./poster-gate.js";

/**
 * The walk-outs: after a wicket, the new batter walking out to the middle with his name and a stat on a
 * caption (sim/walkout-stats.js); at the start of an innings, the fielding side jogging out to their places
 * and then the openers walking out (scenes/team-walk-out.js). On a ground built from a map the batters come
 * through its gate camera (the players' gate: render/venue/venue-map.js gateOf); on a painted ground, in the
 * close view, walking in to their creases. Space, Enter or a tap skips it; the WALK-OUTS setting
 * (scenes/walkout-level.js) turns them off. Looking only: nothing here touches the match or its dice.
 */

/** How long a new batter's walk-out lasts (s), and how soon a press skips it. */
export const WALK_TIME = 4.2;
export const SKIP_AFTER = 0.3;
/** The close view's walk-in: from this far behind his crease and out to the side (m) to his guard. */
const CLOSE_FROM = { back: 7, aside: 2.6 };
/** When the card of his figures comes (s). */
const CARD_AT = 1.3;
/** Two batters walking out together, this far apart (m); the one who's out passes a little wider. */
const SIDE_BY_SIDE = 1.3;
/** Passing in the gate's gap (3.2 m: render/venue/venue-parts.js), the new man on one side, the out one the other. */
const PASSING = { in: -0.6, out: 0.9 };
/** Hurrying in (a T20 chase, or its last overs) starts this many overs from the end. */
const LAST_OVERS = 4;
/** The crowd as someone walks out: louder for the home side. */
const CHEER = { home: 0.75, away: 0.3, bigScore: 0.85 };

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

/** Who's in with him, and his own bowling earlier in the match (or null). */
const partnerOf = (inn, idx) => inn.bat[idx === inn.striker ? inn.nonStriker : inn.striker];
const bowledBy = (scene, p) => scene.match.innings.flatMap((i) => i.bowl).find((b) => b.p === p && b.balls) ?? null;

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

/** How loud the crowd greets `team` walking out: louder at its home ground. */
export function cheerFor(scene, team) {
  return homeGroundOf(team.abbr) === scene.cfg.ground ? CHEER.home : CHEER.away;
}

/** How he comes in, for the box (sim/booth-walkout-lines.js cases) and the tag on his caption. */
function walkCase(entry, ctx) {
  if (entry.nightwatchman) return "nightwatchman";
  if (entry.p.debut) return "debut";
  if (ctx.chase && ctx.chase.balls <= 60) return "chase";
  if (ctx.score.wkts >= 3 && ctx.score.runs < 20 * ctx.score.wkts) return "collapse";
  return "batter";
}
const TAGS = { nightwatchman: "NIGHTWATCHMAN", debut: "DEBUT" };

/** A T20's new batter jogs in during a chase or its last few overs; a Test's always walks. */
function jogsIn(scene, ctx) {
  const inn = scene.inn;
  return ctx.t20 && (!!ctx.chase || inn.oversLimit - inn.overNo <= LAST_OVERS);
}

/** Start the walk-out for the batter coming in, passing the one who's out. */
export function startWalkOut(scene) {
  const inn = scene.inn;
  const idx = freshBatter(inn);
  const entry = inn.bat[idx];
  const p = entry.p;
  const ctx = statContext(scene, idx);
  const kase = walkCase(entry, ctx);
  const gone = inn.bat[scene.cur.done.rec.wicket.batter];
  const facts = {
    b: p.short,
    team: inn.batTeam.name,
    score: `${inn.runs}/${inn.wkts}`,
    need: ctx.chase?.runs,
    balls: ctx.chase?.balls,
  };
  scene.walkOut = {
    then: "return",
    gate: gateShot(scene),
    shots: [
      {
        kind: "batters",
        time: WALK_TIME,
        name: p.name.toUpperCase(),
        stat: pickStat(scene, ctx),
        card: {
          name: `NO. ${idx + 1}`,
          ...arrivalCard({ ...ctx, hand: p.hand, partner: partnerOf(inn, idx), bowled: bowledBy(scene, p) }),
        },
        tag: TAGS[kase] ?? null,
        bust: playerBust(p.name, playerKit(scene.kitBat, p), "helmet"),
        jog: jogsIn(scene, ctx),
        walkers: [{ striker: idx === inn.striker, kit: playerKit(scene.kitBat, p) }],
        passing: gone ? { kit: playerKit(scene.kitBat, gone.p), runs: gone.runs } : null,
        cheer: Math.max(cheerFor(scene, inn.batTeam), gone?.runs >= RAISE_BAT_FROM ? CHEER.bigScore : 0),
        call: { kase, facts },
      },
    ],
  };
  scene.setPhase("walkout");
}

/** As each shot starts: the crowd, and a word from the box. */
function shotStarts(scene, shot) {
  if (shot.cheer) sfx.cheer(shot.cheer);
  if (shot.call) onWalkOut(scene, shot.call.kase, shot.call.facts, 0.3);
}

/** The shot on now: { ...shot, t, index } with `t` s into it, or null once they're all done. */
export function walkShot(scene) {
  const walk = scene.walkOut;
  if (!walk) return null;
  let t = scene.phaseT;
  for (const [index, shot] of walk.shots.entries()) {
    if (t < shot.time) return { ...shot, t, index };
    t -= shot.time;
  }
  return null;
}

/** Is the walk-out on the wide view just now (the fielders jogging out)? */
export const walkOnWide = (scene) => scene.phase === "walkout" && walkShot(scene)?.kind === "field";

/** A frame of it: on to the next ball once it's over or skipped. */
export function updateWalkOut(scene) {
  const skip = scene.phaseT > SKIP_AFTER && (keys.pressed("Space") || keys.pressed("Enter") || mouse.pressed);
  const shot = walkShot(scene);
  if (!skip && shot) {
    if (scene.walkOut.started !== shot.index) {
      scene.walkOut.started = shot.index;
      shotStarts(scene, shot);
    }
    return;
  }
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
  const pace = shot.jog ? JOG_PACE : PACE;
  const r = gate.fence + 1 - pace * shot.t;
  const k = shot.t / shot.time;
  const n = shot.walkers.length;
  // At `r` from the middle and `off` to the side of the line in from the gate.
  const at = (r, off) => ({ x: Math.sin(a) * r + Math.cos(a) * off, z: Math.cos(a) * r - Math.sin(a) * off });
  const walkers = shot.walkers.map((w, i) => ({
    ...at(r, shot.passing ? PASSING.in : (i - (n - 1) / 2) * SIDE_BY_SIDE),
    heading: (gate.bearing + 180) % 360,
    kit: w.kit,
    ...newBatterLook(w.kit, k, shot.t + i * 0.5, shot.jog),
  }));
  // The one who's out walks off the other way, passing him halfway through.
  if (shot.passing) {
    const meet = shot.time / 2;
    const rOut = gate.fence + 1 - pace * meet + PACE * (shot.t - meet);
    walkers.push({
      ...at(rOut, PASSING.out),
      heading: gate.bearing,
      kit: shot.passing.kit,
      ...outBatterLook(shot.passing.kit, k, shot.t, shot.passing.runs),
    });
  }
  return walkers;
}

/**
 * The close view's walk-in for a new batter, `t` s into a shot of `time` s: { x, z, done } in the world
 * (m), from behind his crease (`striker`) or the far one, and out to the side, easing into place as the shot
 * ends. `to`: where he ends up.
 */
export function closeWalker(striker, t, to, time = WALK_TIME) {
  const k = Math.min(1, t / (time * 0.85));
  // At a steady walk, slowing up over the last of it.
  const ease = k < 0.7 ? (k * 2) / 1.7 : 1 - ((1 - k) * (1 - k)) / (0.3 * 1.7);
  const away = striker ? -1 : 1;
  return {
    x: to.x + CLOSE_FROM.aside * Math.sign(to.x || 1) * (1 - ease),
    z: to.z + away * CLOSE_FROM.back * (1 - ease),
    done: k >= 1,
  };
}

/** Are the batters on the gate camera? (Every ground with a gate has one.) */
const onGate = (scene) => !!scene.walkOut?.gate;

/**
 * Who's walking in on the close view just now: { striker, nonStriker, t, time, look(kit) } (which are new, and how
 * each carries himself: render/walk-out-poses.js), or null.
 */
export function closeWalking(scene) {
  if (scene.phase !== "walkout") return null;
  const shot = walkShot(scene);
  if (shot?.kind !== "batters" || onGate(scene)) return null;
  return {
    striker: shot.walkers.some((w) => w.striker),
    nonStriker: shot.walkers.some((w) => !w.striker),
    t: shot.t,
    time: shot.time,
    look: (kit) => newBatterLook(kit, shot.t / shot.time, shot.t, shot.jog),
  };
}

/** The walk-out's own picture (the gate camera), or false to draw the close or wide view under it. */
export function drawWalkOutPicture(scene) {
  const walk = scene.walkOut;
  const shot = walkShot(scene);
  if (shot?.kind !== "batters" || !onGate(scene)) return false;
  drawPosterGate(scene, walk.gate.cam, gateWalkers(walk.gate, shot), shot.walkers.length, shot.t / shot.time);
  return true;
}

/** The caption over it, sliding in again for each shot. */
export function drawWalkOutOverlay(scene) {
  const shot = walkShot(scene);
  if (!shot) return;
  drawWalkOutCaption(shot.name, shot.stat, shot.t, scene.phaseT > SKIP_AFTER, shot.tag, shot.bust);
  // His figures beside him once the camera's come in.
  if (shot.card) drawStatCard(shot.card, shot.t - CARD_AT);
}
