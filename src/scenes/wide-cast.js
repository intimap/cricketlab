import { appealNow } from "../render/bowler-motion.js";
import { clamp } from "../math.js";
import { figureSpec, mixSpecs } from "../render/rig/figure-poses.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { walkInSpot } from "../sim/fielder-motion.js";
import { keeperSpot } from "../sim/field.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { viewFacing } from "../render/camera.js";
import { playerKit } from "../render/sprites.js";
import { activeWicketSide } from "./bowling-side.js";
import { STRIKER_X } from "./batter-pose.js";
import { LEFT_CREASE } from "./match-striker.js";
import { runnerCast, trudging } from "./runner-cast.js";
import { nonStrikerDepth, bowlerState, runnerSpot, walkInShare } from "./match-positions.js";
import { settling } from "./close-catchers.js";
import { fielderCast } from "./fielder-cast.js";
import { idling, keeping, moving } from "./figure-life.js";
import { dejected, raising, strolling, umpireNow, waiting, walkingOff } from "./reactions.js";
import { fieldJog } from "./team-walk-out.js";

/**
 * Everyone on the ground as people in the world, for the poster's wide view and replays (scenes/poster-field.js):
 * where each is, which way he faces and what he's doing. The pixel wide view (scenes/match-wide.js) draws its
 * small figures from the same state.
 */

/** The phases everyone's where the ball in play has him, rather than at his mark for the next. */
const IN_PLAY = new Set(["flight", "appeal", "decision", "after", "return"]);

/**
 * [{ x, z (the world, m), way: { x, z } (the way he faces), kit, pose, phase, side, umpire, keeper, bat }],
 * with { role: "striker" } alone while he's batting and `rig` for the bowler before the ball's hit.
 */
export function wideCast(scene) {
  const { cur, inn } = scene;
  const w = viewFacing();
  const world = (p) => ({ x: p.x * w, z: p.z });
  const live = cur?.play?.live;
  // (Bowling, what will happen is worked out as the ball's bowled: nobody moves to it till it does.)
  const inPlay = live && cur.contactDone && IN_PLAY.has(scene.phase);
  const geometry = bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(inn.bowler?.p.bowl));
  const white = { ...scene.kitBowl, cap: "#f4f4f0", hair: "#6a5a4a" };
  const watched = world(live ? live.ball.pos : { x: STRIKER_X, z: CREASE });
  const cast = [];
  /** Someone at a world spot, facing the ball (or the striker waiting for it) unless he says otherwise. */
  const add = (at, one) => cast.push({ way: { x: watched.x - at.x, z: watched.z - at.z }, ...at, ...one });
  add({ x: geometry.umpireX, z: PITCH_LENGTH + 2.4 }, { kit: white, umpire: true, ...umpireNow(scene) });
  add({ x: -26 * w, z: 1 }, { kit: white, pose: "stand", umpire: true, phase: scene.now + 4, rest: "front" });

  if (inPlay) {
    for (const f of live.fielders) {
      const at = f.role === "bowler" ? bowlerAfter(scene, f, w) : null;
      add(at ?? world(f.pos), at?.rig || at?.appealing ? at : fielderCast(scene, f, live, w, at));
    }
    for (const [i, r] of live.runners.entries()) batting(scene, i, r, live, geometry.nonStrikerX * w, world, add, w);
    return cast;
  }
  // The fielding side jogging out at the start of an innings (scenes/team-walk-out.js), the batters not out yet.
  const jog = fieldJog(scene);
  const place = (at, i, one) => {
    const j = jog?.(at, i);
    if (!j?.running) return add(at, one);
    const way = { x: Math.sin(j.heading), z: Math.cos(j.heading) };
    add({ x: j.x, z: j.z }, { ...one, rig: null, ...moving(scene, `jog${i}`, one.kit, j, { speed: 3, start: i * 0.37 }), way });
  };
  place(world(keeperSpot(scene.spinner)), 0, { kit: plain(scene.kitBowl), keeper: true, ...keeping(scene) });
  const bowler = bowlerState(scene);
  place({ x: bowler.x, z: bowler.z }, 1, {
    kit: playerKit(scene.kitBowl, inn.bowler?.p),
    pose: bowler.pose,
    phase: bowler.phase,
    rig: bowler.rig,
    from: bowler.from,
    side: bowler.side,
    tweak: bowler.tweak,
    rest: bowler.rest,
    ...(bowler.way && { way: bowler.way }),
  });
  inn.placements.forEach((spot, i) =>
    place(world(walkInSpot(spot.pos, walkInShare(scene))), i + 2, { kit: plain(scene.kitBowl), ...ringman(scene, spot, i, w) }),
  );
  if (!jog) {
    cast.push({ role: "striker" });
    const partner = playerKit(scene.kitBat, inn.bat[inn.nonStriker]?.p);
    add({ x: geometry.nonStrikerX, z: nonStrikerDepth(scene) }, { kit: partner, bat: true, ...waiting(scene) });
  }
  return cast;
}

/** How long after the ball's hit the bowler is still in his follow-through, and then takes to get back into the field (s). */
const FOLLOW = { through: 0.55, back: 1.1 };

/**
 * The bowler once the ball's been hit: finishing his action (with its `rig`) wherever it carries him, then coming
 * back from there to where the ball in play has him ({ x, z }, the world). Null once he's there.
 */
function bowlerAfter(scene, f, w) {
  const { cur } = scene;
  // Up for an LBW he's as the close view has him, unless it's his ball to field.
  if (appealNow(scene) && f.curSpeed < 2)
    return { ...bowlerState(scene), kit: playerKit(scene.kitBowl, f.player), idx: f.idx, appealing: true };
  const since = cur.t - cur.play.res.start.t;
  if (since > FOLLOW.through + FOLLOW.back || cur.done?.rec.wicket) return null;
  const acting = bowlerState(scene);
  const kit = playerKit(scene.kitBowl, f.player);
  if (acting.rig && since < FOLLOW.through && f.curSpeed < 2) return { ...acting, kit, idx: f.idx };
  const k = clamp((since - FOLLOW.through) / FOLLOW.back);
  const back = k * k * (3 - 2 * k);
  return { x: acting.x + (f.pos.x * w - acting.x) * back, z: acting.z + (f.pos.z - acting.z) * back };
}

/** A fielder with no name yet: the side's kit on an ordinary man. */
const plain = (kit) => ({ hair: "#3b2a1e", height: 1.82, ...kit });

/** A batter with the ball in play: still at the crease, running, diving in, or on his way off. */
function batting(scene, i, r, live, standX, world, add, w) {
  const { cur, inn } = scene;
  const out = cur.done?.rec.wicket?.batter === r.bat;
  const stroll = i === 0 && r.progress <= LEFT_CREASE ? strolling(scene, w) : null;
  if (stroll) {
    const mine = playerKit(scene.kitBat, inn.bat[r.bat]?.p);
    const doing = stroll.there ? { ...idling(scene, i), pose: "stand" } : moving(scene, "stroll", mine, stroll.at, { speed: 1 });
    return add(stroll.at, { kit: mine, bat: true, struck: true, ...doing, way: stroll.way });
  }
  if (i === 0 && r.progress <= LEFT_CREASE && !out && !raising(scene, r.bat)) return add({ x: 0, z: 0 }, { role: "striker" });
  const kit = playerKit(scene.kitBat, inn.bat[r.bat]?.p);
  const one = { kit, bat: true, struck: i === 0 };
  if (out) {
    // A look back and his head goes down; then off towards the pavilion.
    const off = walkingOff(scene, w);
    if (!off) return add(world(runnerSpot(scene, live, r, standX)), { ...one, ...dejected(scene) });
    const walk = moving(scene, `off${i}`, kit, off.at, { speed: 0 });
    return add(off.at, { ...one, ...walk, tweak: (spec) => trudging(walk.tweak(spec)), way: off.way });
  }
  const at = world(runnerSpot(scene, live, r, standX));
  const running = runnerCast(scene, live, r, i, kit, at);
  if (running) return add(at, { ...one, ...running });
  const raised = raising(scene, r.bat);
  if (raised) return add(at, { ...one, ...raised, struck: true, way: { x: -30 * w, z: 75 } });
  add(at, { ...one, ...waiting(scene, i) });
}

/** A fielder in the ring (`i`, at his `spot`) before the ball's hit: waiting, walking in with the bowler, or crouched ready. */
export function ringman(scene, spot, i, w) {
  const walk = walkInShare(scene);
  if (walk <= 0) return { ...idling(scene, i), pose: "stand" };
  const at = walkInSpot(spot.pos, walk);
  const going = moving(scene, `ring${i}`, null, { x: at.x * w, z: at.z }, { speed: 1, start: i * 0.37 });
  // He comes down into his crouch over the last of it.
  const down = clamp((walk - 0.8) / 0.2);
  if (down >= 1) return settling(scene, spot.pos, { ...idling(scene, i), pose: "ready" });
  return { ...going, tweak: (spec) => mixSpecs(going.tweak(spec), figureSpec("ready", scene.now), down * down * (3 - 2 * down)) };
}
