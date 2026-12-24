import { activeWicketSide } from "./bowling-side.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { clamp } from "../math.js";
import { CREASE } from "../sim/geometry.js";
import { sampleAtTime } from "../sim/delivery.js";
import { viewFacing, closeFromBowlerEnd } from "../render/camera.js";
import { playerKit } from "../render/sprites.js";
import { STRIKER_X } from "./batter-pose.js";
import { LEFT_CREASE } from "./match-striker.js";
import { NON_STRIKER_Z, nonStrikerDepth, bowlerState } from "./match-positions.js";
import { runnerStrides } from "./figure-life.js";
import { closeWalker, closeWalking } from "./walk-out.js";

/**
 * Who and what is in the close view just now, as plain facts: the pixel look (scenes/match-view.js) and the
 * poster (scenes/poster-view.js) both draw from these. x is in the striker's frame, as projectClose takes it.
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
  const { cur, inn } = scene;
  const cast = [];
  // The non-striker, umpire and bowler are where they are in the world, whoever is batting.
  const w = viewFacing();
  const live = cur?.play?.live;
  const rec = cur?.done?.rec;
  const out =
    (rec?.wicket && scene.phase === "after" && scene.phaseT > 0.5 && (rec.wicket.how === "lbw" || rec.wicket.how === "caught")) ||
    (scene.phase === "decision" && cur?.onField);
  cast.push({
    role: "umpire",
    x: bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(inn.bowler?.p.bowl)).umpireX * w,
    z: 22.6,
    height: 1.78,
    kit: { ...scene.kitBowl, cap: "#f4f4f0" },
    pose: out ? "outFinger" : "stand",
    // The finger goes up over a moment (render/rig/figure-life.js outFinger); otherwise he stands and watches.
    phase: out ? scene.phaseT - (scene.phase === "decision" ? 0 : 0.5) : scene.now,
    rest: "front",
    umpire: true,
  });
  const nonStrikerX = nonStrikerAcross(scene);
  const walking = closeWalking(scene);
  const runners = live && cur.contactDone ? live.runners : null;
  if (runners && (runners[1].target !== null || runners[1].progress < 1)) {
    // Running: both batters along the pitch (the striker only once he's left his crease; until then he's
    // drawn batting). Depths run from the crease to where the non-striker backed up, so nobody jumps.
    for (const [i, r] of runners.entries()) {
      if (i === 0 && r.progress <= LEFT_CREASE) continue;
      const kit = playerKit(scene.kitBat, inn.bat[r.bat].p);
      const moving = r.target !== null && live.t >= r.startAt;
      // Diving for his crease, and down on the turf for a moment after it.
      const down = r.diving || live.t < (r.downUntil ?? 0);
      cast.push({
        role: i ? "nonStriker" : "runner",
        x: i === 0 ? STRIKER_X + (nonStrikerX - STRIKER_X) * clamp(r.progress / 0.15) : nonStrikerX,
        z: CREASE + r.progress * (NON_STRIKER_Z - CREASE),
        height: kit.height,
        kit,
        pose: down ? "dive" : moving ? "run" : "stand",
        phase: moving && !down ? runnerStrides(scene, i, kit) : scene.now + 6 * i,
        bat: true,
        heading: moving && r.target !== null ? Math.sign(r.target - r.progress) : 0,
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
      pose: "stand",
      phase: scene.now + 6,
      bat: true,
      ...(coming ? { ...walking.look, facing: closeFromBowlerEnd() ? 180 : 0 } : {}),
    });
  }
  const bowler = bowlerState(scene);
  const bowlerKit = playerKit(scene.kitBowl, inn.bowler?.p);
  cast.push({
    role: "bowler",
    x: bowler.x * w,
    z: bowler.z,
    height: bowlerKit.height,
    kit: bowlerKit,
    pose: bowler.pose,
    phase: bowler.phase,
    rig: bowler.rig,
    from: bowler.from,
    motion: bowler,
  });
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
      ...walking.look,
      bat: true,
      facing: closeFromBowlerEnd() ? 0 : 180,
    });
  } else cast.push({ role: "striker", x: STRIKER_X, z: 1.25 });
  return cast;
}

/** Where the ball is (striker's frame), or null before it's bowled. */
export function ballPosition(scene) {
  const cur = scene.cur;
  if (!cur || !cur.delivery) return null;
  if (cur.play && cur.contactDone) return { ...cur.play.live.ball.pos };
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
  const runOutHere = rec?.wicket?.how === "runout" && cur.play.live.events.some((e) => e.type === "runout" && e.end === end);
  if (end === 1) return !!runOutHere;
  if (cur?.play?.res?.bowled && cur.contactDone && !cur.delivery.noBall) return true;
  return !!(rec?.wicket && (rec.wicket.how === "bowled" || rec.wicket.how === "stumped" || runOutHere));
}
