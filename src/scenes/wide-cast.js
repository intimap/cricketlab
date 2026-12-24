import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { DIVE_TIME, walkInSpot } from "../sim/fielder-motion.js";
import { keeperSpot } from "../sim/field.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { clamp } from "../math.js";
import { viewFacing } from "../render/camera.js";
import { playerKit } from "../render/sprites.js";
import { fielderPose } from "../render/tiny-figures.js";
import { activeWicketSide } from "./bowling-side.js";
import { STRIKER_X } from "./batter-pose.js";
import { LEFT_CREASE } from "./match-striker.js";
import { nonStrikerDepth, bowlerState, runnerSpot, walkInShare } from "./match-positions.js";
import { celebrating, flowing, idling, keeping, runnerStrides, stridesOf } from "./figure-life.js";
import { fieldJog } from "./team-walk-out.js";

/**
 * Everyone on the ground as people in the world, for the poster's wide view and replays (scenes/poster-field.js):
 * where each is, which way he faces and what he's doing. The pixel wide view (scenes/match-wide.js) draws its
 * small figures from the same state.
 */

/** How long (s) the walk off lasts, a throw takes, and the hands stay up after taking the ball. */
const WALK_OFF_TIME = 8;
const THROW_TIME = 0.4;
const GATHER_TIME = 0.35;
/** Quicker than this (m/s) a fielder sprints rather than runs. */
const FLAT_OUT = 5;

/**
 * [{ x, z (the world, m), way: { x, z } (the way he faces), kit, pose, phase, side, umpire, keeper, bat }],
 * with { role: "striker" } alone while he's batting and `rig` for the bowler before the ball's hit.
 */
export function wideCast(scene) {
  const { cur, inn } = scene;
  const w = viewFacing();
  const world = (p) => ({ x: p.x * w, z: p.z });
  const live = cur?.play?.live;
  const inPlay = live && (scene.phase === "flight" || scene.phase === "after" || scene.phase === "return");
  const geometry = bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(inn.bowler?.p.bowl));
  const white = { ...scene.kitBowl, cap: "#f4f4f0", hair: "#6a5a4a" };
  const watched = world(live ? live.ball.pos : { x: STRIKER_X, z: CREASE });
  const cast = [];
  /** Someone at a world spot, facing the ball (or the striker waiting for it) unless he says otherwise. */
  const add = (at, one) => cast.push({ way: { x: watched.x - at.x, z: watched.z - at.z }, ...at, ...one });
  add(
    { x: geometry.umpireX, z: PITCH_LENGTH + 2.4 },
    { kit: white, pose: "stand", umpire: true, phase: scene.now, rest: "front" },
  );
  add({ x: -26 * w, z: 1 }, { kit: white, pose: "stand", umpire: true, phase: scene.now + 4, rest: "front" });

  if (inPlay) {
    for (const f of live.fielders) add(world(f.pos), fielding(scene, f, live, w));
    for (const [i, r] of live.runners.entries()) batting(scene, i, r, live, geometry.nonStrikerX * w, world, add);
    return cast;
  }
  // The fielding side jogging out at the start of an innings (scenes/team-walk-out.js), the batters not out yet.
  const jog = fieldJog(scene);
  const place = (at, i, one) => {
    const j = jog?.(at, i);
    if (!j?.running) return add(at, one);
    const way = { x: Math.sin(j.heading), z: Math.cos(j.heading) };
    add({ x: j.x, z: j.z }, { ...one, rig: null, pose: "run", phase: scene.now * 2.2 + i * 0.37, way });
  };
  place(world(keeperSpot(scene.spinner)), 0, { kit: plain(scene.kitBowl), keeper: true, ...keeping(scene) });
  const bowler = bowlerState(scene);
  place({ x: bowler.x, z: bowler.z }, 1, {
    kit: playerKit(scene.kitBowl, inn.bowler?.p),
    pose: bowler.pose,
    phase: bowler.phase,
    rig: bowler.rig,
    from: bowler.from,
  });
  const walk = walkInShare(scene);
  inn.placements.forEach((spot, i) =>
    place(world(walkInSpot(spot.pos, walk)), i + 2, {
      kit: plain(scene.kitBowl),
      pose: walk <= 0 ? "stand" : walk < 1 ? "walk" : "ready",
      ...idling(scene, i),
      ...(walk > 0 && walk < 1 ? { phase: scene.now * 1.1 + i * 0.37 } : {}),
    }),
  );
  if (!jog) {
    cast.push({ role: "striker" });
    const partner = playerKit(scene.kitBat, inn.bat[inn.nonStriker]?.p);
    add({ x: geometry.nonStrikerX, z: nonStrikerDepth(scene) }, { kit: partner, pose: "stand", phase: scene.now + 6, bat: true });
  }
  return cast;
}

/** A fielder with no name yet: the side's kit on an ordinary man. */
const plain = (kit) => ({ hair: "#3b2a1e", height: 1.82, ...kit });

/** What a fielder's doing with the ball in play: running, diving to one side, throwing, taking it. */
function fielding(scene, f, live, w) {
  return flowing(scene, f, fielderNow(scene, f, live, w));
}

function fielderNow(scene, f, live, w) {
  const doing = fielderPose(f, live.t, scene.phase);
  const since = live.t - f.stateAt;
  const one = { kit: playerKit(scene.kitBowl, f.player), keeper: f.role === "keeper", idx: f.idx };
  if (doing === "run") {
    const phase = stridesOf(scene, f, one.kit);
    const way = f.heading == null ? undefined : { x: Math.sin(f.heading) * w, z: Math.cos(f.heading) };
    return { ...one, pose: f.curSpeed > FLAT_OUT ? "sprint" : "run", phase, ...(way ? { way } : {}) };
  }
  if (doing === "dive" || doing === "down") {
    // He was facing the bat when it was hit past him: he goes to the side the ball is.
    const way = { x: (STRIKER_X - f.pos.x) * w, z: CREASE - f.pos.z };
    const to = { x: (live.ball.pos.x - f.pos.x) * w, z: live.ball.pos.z - f.pos.z };
    // His right, looking along `way`, is (way.z, -way.x).
    const side = to.x * way.z - to.z * way.x >= 0 ? 1 : -1;
    return { ...one, pose: doing === "dive" ? "fieldDive" : "down", phase: since / DIVE_TIME, side, way };
  }
  if (doing === "throw") {
    const { throwing } = live.ball;
    const way = throwing && { x: (throwing.to.x - f.pos.x) * w, z: throwing.to.z - f.pos.z };
    return { ...one, pose: "throw", phase: since / THROW_TIME, ...(way ? { way } : {}) };
  }
  if ((f.state === "hold" || f.state === "celebrate") && since < GATHER_TIME)
    return { ...one, pose: "catch", phase: since / GATHER_TIME };
  if (doing === "celebrate") return { ...one, ...celebrating(scene, f, since) };
  if (one.keeper && doing !== "idle") return { ...one, ...keeping(scene) };
  return { ...one, ...idling(scene, f.idx), pose: doing === "idle" ? "stand" : "ready" };
}

/** A batter with the ball in play: still at the crease, running, diving in, or on his way off. */
function batting(scene, i, r, live, standX, world, add) {
  const { cur, inn } = scene;
  const out = cur.done?.rec.wicket?.batter === r.bat;
  if (i === 0 && r.progress <= LEFT_CREASE && !out) return add({ x: 0, z: 0 }, { role: "striker" });
  const kit = playerKit(scene.kitBat, inn.bat[r.bat]?.p);
  const one = { kit, bat: true, phase: runnerStrides(scene, i, kit) };
  if (out && scene.walkOff) {
    // Off towards the pavilion.
    const from = scene.walkOff;
    const k = clamp((scene.now - from.t0) / WALK_OFF_TIME);
    const at = world({ x: from.x + (-30 - from.x) * k, z: from.z + (75 - from.z) * k });
    return add(at, { ...one, pose: "walk", phase: scene.now, way: { x: at.x < 0 ? -1 : 1, z: 2.2 } });
  }
  const at = world(runnerSpot(scene, live, r, standX));
  const down = !out && (r.diving || live.t < (r.downUntil ?? 0));
  const along = (r.target ?? r.from) === 1 ? 1 : -1;
  if (down) return add(at, { ...one, pose: "dive", way: { x: along * 0.7, z: along } });
  if (r.target !== null && live.t >= (r.startAt ?? 0)) return add(at, { ...one, pose: "run", way: { x: 0, z: along } });
  add(at, { ...one, pose: "stand", phase: scene.now + 6 * i });
}
