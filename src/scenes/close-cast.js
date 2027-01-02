import { activeWicketSide } from "./bowling-side.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { clamp } from "../math.js";
import { CREASE } from "../sim/geometry.js";
import { sampleAtTime } from "../sim/delivery.js";
import { LANE } from "../sim/net-lane.js";
import { viewFacing, closeFromBowlerEnd } from "../render/camera.js";
import { playerKit } from "../render/sprites.js";
import { STRIKER_X } from "./batter-pose.js";
import { LEFT_CREASE } from "./match-striker.js";
import { NON_STRIKER_Z, nonStrikerDepth, bowlerState } from "./match-positions.js";
import { dejected, strikerOut, umpireNow, waiting } from "./reactions.js";
import { moving } from "./figure-life.js";
import { runnerCast } from "./runner-cast.js";
import { closeWalker, closeWalking } from "./walk-out.js";
import { inLane, netsBall } from "./nets-flow.js";

/**
 * Who and what is in the close view just now, as plain facts, for
 * scenes/poster-view.js to draw from. x is in the striker's frame, as projectClose takes it.
 */

/** Where the non-striker stands for this ball, across the pitch. */
export function nonStrikerAcross(scene) {
  return bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(scene.inn.bowler?.p.bowl)).nonStrikerX * viewFacing();
}

/**
 * Everyone: { role, x, z, kit, height, pose, phase, ... } with the pose's own options (render/figures.js), or
 * the bowler with his `rig` (render/bowler-motion.js), or `role: "striker"` alone, who has his own drawing
 * (scenes/match-striker.js). `heading`: +1 running up the pitch, -1 down it.
 */
export function closeCast(scene) {
  // In the nets there's only the two of them.
  if (inLane(scene)) return [bowlerOf(scene), { role: "striker", x: STRIKER_X, z: 1.25 }];
  const { cur, inn } = scene;
  const cast = [];
  // The non-striker, umpire and bowler are where they are in the world, whoever is batting.
  const w = viewFacing();
  const live = cur?.play?.live;
  cast.push({
    role: "umpire",
    x: bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(inn.bowler?.p.bowl)).umpireX * w,
    z: 22.6,
    height: 1.78,
    kit: { ...scene.kitBowl, cap: "#f4f4f0" },
    ...umpireNow(scene),
    umpire: true,
  });
  const nonStrikerX = nonStrikerAcross(scene);
  const out = strikerOut(scene);
  const walking = closeWalking(scene);
  const runners = live && cur.contactDone ? live.runners : null;
  if (runners && (runners[1].target !== null || runners[1].progress < 1)) {
    // Running: both batters along the pitch (the striker only once he's left his crease; until then he's
    // drawn batting). Depths run from the crease to where the non-striker backed up, so nobody jumps.
    for (const [i, r] of runners.entries()) {
      if (i === 0 && r.progress <= LEFT_CREASE) continue;
      if (i === 0 && out) continue;
      const kit = playerKit(scene.kitBat, inn.bat[r.bat].p);
      const x = i === 0 ? STRIKER_X + (nonStrikerX - STRIKER_X) * clamp(r.progress / 0.15) : nonStrikerX;
      const z = CREASE + r.progress * (NON_STRIKER_Z - CREASE);
      const { way, ...doing } = runnerCast(scene, live, r, i, kit, { x: x * w, z }) ?? waiting(scene, i);
      cast.push({
        role: i ? "nonStriker" : "runner",
        x,
        z,
        height: kit.height,
        kit,
        ...doing,
        struck: i === 0,
        bat: true,
        heading: way?.z ?? 0,
      });
    }
  } else {
    // A new non-striker walks in to his end (scenes/walk-out.js).
    const home = { x: nonStrikerX, z: nonStrikerDepth(scene) };
    const at = walking?.nonStriker ? closeWalker(false, walking.t, home, walking.time) : home;
    const kit = playerKit(scene.kitBat, inn.bat[inn.nonStriker].p);
    const coming = walking?.nonStriker && !at.done;
    cast.push({
      role: "nonStriker",
      x: at.x,
      z: at.z,
      height: kit.height,
      kit,
      ...waiting(scene),
      bat: true,
      ...(coming ? { ...walkingIn(scene, walking, kit, { x: at.x, z: at.z }), facing: closeFromBowlerEnd() ? 180 : 0 } : {}),
    });
  }
  cast.push(bowlerOf(scene));
  // A new striker walks in to his guard (scenes/walk-out.js), then takes it.
  const walkIn = walking?.striker ? closeWalker(true, walking.t, { x: STRIKER_X * w, z: 1.25 }, walking.time) : null;
  if (walkIn && !walkIn.done) {
    const kit = playerKit(scene.kitBat, inn.bat[inn.striker].p);
    cast.push({
      role: "walkIn",
      x: walkIn.x,
      z: walkIn.z,
      height: kit.height,
      kit,
      ...walkingIn(scene, walking, kit, { x: walkIn.x, z: walkIn.z }),
      bat: true,
      facing: closeFromBowlerEnd() ? 0 : 180,
    });
  } else if (out) {
    // Out, and still in the picture: a look back at his stumps, and his head goes down (the walk off is the wide view's).
    const kit = playerKit(scene.kitBat, inn.bat[cur.play.striker].p);
    const gone = { ...dejected(scene), struck: true, bat: true, facing: closeFromBowlerEnd() ? 180 : 0 };
    cast.push({ role: "outBatter", x: STRIKER_X, z: CREASE, height: kit.height, kit, ...gone });
  } else cast.push({ role: "striker", x: STRIKER_X, z: 1.25 });
  return cast;
}

function bowlerOf(scene) {
  const bowler = bowlerState(scene);
  const kit = playerKit(scene.kitBowl, scene.inn.bowler?.p);
  return {
    role: "bowler",
    x: bowler.x * viewFacing(),
    z: bowler.z,
    height: kit.height,
    kit,
    pose: bowler.pose,
    phase: bowler.phase,
    rig: bowler.rig,
    from: bowler.from,
    way: bowler.way,
    side: bowler.side,
    tweak: bowler.tweak,
    rest: bowler.rest,
    motion: bowler,
  };
}

/** A new batter walking in, at the pace he's seen to go, putting his gloves and helmet on (scenes/walk-out.js). */
function walkingIn(scene, walking, kit, at) {
  const { tweak, headwear } = walking.look(kit);
  return { ...moving(scene, "walkIn", kit, at, { speed: 2 }), tweak, headwear };
}

/** Bowled, the ball goes on past the stumps it's hit, slower, bouncing to a stop (the ball in play stops at them). */
function offStumps({ t, play }) {
  const { x, y, z } = play.live.ball.pos;
  const since = Math.max(0, t - play.res.start.t);
  const far = 1 - Math.exp(-since * 1.8);
  const fall = since * 3.1;
  const hop = Math.abs(Math.cos(Math.min(fall, 7))) * Math.exp(-since * 1.7);
  return { x: x + 0.9 * far, y: Math.max(0.036, y * hop), z: z - 4.2 * far };
}

/** The net behind him stops it. */
const heldBack = (p) => ({ ...p, z: Math.max(LANE.back, p.z) });

/** Where the ball is (striker's frame), or null before it's bowled. */
export function ballPosition(scene) {
  const cur = scene.cur;
  if (!cur || !cur.delivery) return null;
  if (cur.play && cur.contactDone && inLane(scene)) return cur.play.res.bowled ? heldBack(offStumps(cur)) : netsBall(cur);
  if (cur.play && cur.contactDone) return cur.play.res.bowled ? offStumps(cur) : { ...cur.play.live.ball.pos };
  const samples = cur.delivery.samples;
  const p = sampleAtTime(samples, Math.min(cur.t, samples[samples.length - 1].t));
  return { x: p.x, y: p.y, z: p.z };
}

/** Where the delivery was `step` seconds ago, twice that, ... (newest first), until it reaches the bat or pads. */
export function ballPast(scene, count, step) {
  const cur = scene.cur;
  if (!cur?.delivery || cur.contactDone || scene.phase !== "flight") return [];
  const samples = cur.delivery.samples;
  const past = [];
  for (let i = 1; i <= count; i++) {
    const t = cur.t - i * step;
    if (t <= 0) break;
    const s = sampleAtTime(samples, Math.min(t, samples[samples.length - 1].t));
    if (s.z >= 0) past.push({ x: s.x, y: s.y, z: s.z });
  }
  return past;
}

/** Are the stumps at `end` (0 = striker's, 1 = bowler's) broken right now? */
export function stumpsBroken(scene, end) {
  const cur = scene.cur;
  const rec = cur?.done?.rec;
  const live = cur?.contactDone ? cur.play?.live : null;
  const runOutHere = live?.events.some((e) => e.type === "runout" && e.end === end && e.t <= live.t);
  if (end === 1) return !!runOutHere;
  if (cur?.play?.res?.bowled && cur.contactDone && !cur.delivery.noBall) return true;
  if (cur?.contactDone && cur.play.live.events.some((e) => e.type === "stumped" && e.t <= cur.play.live.t)) return true;
  return !!(rec?.wicket && (rec.wicket.how === "bowled" || rec.wicket.how === "stumped" || runOutHere));
}
