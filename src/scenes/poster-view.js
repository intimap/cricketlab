import { layUnder } from "../engine/screen.js";
import { load, save } from "../engine/storage.js";
import { closeFromBowlerEnd, closeDepth, projectClose, viewFacing } from "../render/camera.js";
import { figureJoints } from "../render/figures.js";
import { bowlerSkeleton } from "../render/bowler/bowler-skeleton.js";
import { batterFigure } from "../render/batter/batter-figure.js";
import { solveBatterSkeleton, UNITS_PER_METRE } from "../render/batter/batter-skeleton.js";
import { batMesh } from "../render/batter/bat-mesh.js";
import { fielderPose } from "../render/tiny-figures.js";
import { createPoster } from "../render/poster/poster.js";
import { canBuild } from "../render/poster/poster-ground.js";
import { inksFor } from "../render/poster/inks.js";
import { POSTER_LENS, posterEye } from "../render/poster/lens.js";
import { addFigure } from "../render/poster/poster-figure.js";
import { addBall, addBat, addBit, addPitched, addStreak, addStumps } from "../render/poster/poster-props.js";
import { PAINT } from "../render/poster/solids.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { keeperSpot } from "../sim/field.js";
import { walkInSpot } from "../sim/fielder-motion.js";
import { STRIKER_X, chargeOf } from "./batter-pose.js";
import { ballPast, ballPosition, closeCast, stumpsBroken } from "./close-cast.js";
import { effectsSetting } from "./effects-auto.js";
import { posterWanted } from "./look-setting.js";
import { walkInShare } from "./match-positions.js";
import { showingWide } from "./match-panels.js";
import { strikerNow } from "./match-striker.js";
import { closeFar } from "./venue-view.js";

/**
 * The match's close view in the poster look (render/poster/): where everyone is, put into the world and
 * handed to the printer. The wide view, and grounds the poster can't build yet, keep the pixel look.
 */

/** The printer in use: { map, quality, poster } (poster null if this browser can't). */
let press = null;

/** "light" on SIMPLE effects, or where AUTO has found the full print too slow (watchPace). */
function quality() {
  const setting = effectsSetting();
  if (setting === "auto") return load("posterAuto", "full");
  return setting === "full" ? "full" : "light";
}

function pressFor(map) {
  const q = quality();
  if (press?.map !== map || press.quality !== q || press.poster?.lost) {
    press?.poster?.close();
    press = { map, quality: q, poster: createPoster(map, q) };
  }
  return press.poster;
}

/** Is this frame the poster's to draw? */
export function posterShown(scene) {
  const map = scene.ground?.venue;
  return posterWanted() && !showingWide(scene) && canBuild(map) && !!pressFor(map);
}

/** Nearer the camera than this (m from its stumps) a player would fill the frame, so he's left out. */
const NEAREST = -2.2;
/** A fielder closer than this to the camera's stumps would block the view of the ball: left to the mini-map. */
const FIELDERS_FROM = 6;
/** How long the streak behind the ball is: points, and the time between them (s). */
const STREAK = { points: 7, step: 1 / 75 };

/** Joints are points or directions: directions turn but don't move. */
const DIRECTIONS = new Set(["up", "chestUp", "neckUp", "headUp", "headFacing", "across", "facing", "hipFacing", "bat"]);

/** A skeleton's joints in the world: `at` a point, `way` a direction. */
function placed(skeleton, at, way) {
  const out = {};
  for (const [name, p] of Object.entries(skeleton)) if (p && p.y !== undefined) out[name] = DIRECTIONS.has(name) ? way(p) : at(p);
  return out;
}

/** The shared skeleton stood at (x, z): its +x is his right, so the world's x runs the other way. */
const standing = (skeleton, x, z) =>
  placed(
    skeleton,
    (p) => ({ x: x - p.x, y: p.y, z: z + p.z }),
    (p) => ({ x: -p.x, y: p.y, z: p.z }),
  );

const usualHeadwear = (one) => one.headwear ?? (one.umpire ? "hat" : one.bat ? "helmet" : "cap");

export function drawPoster(scene, tilt) {
  const poster = pressFor(scene.ground.venue);
  const { people } = poster;
  const fromBowler = closeFromBowlerEnd();
  const eye = posterEye(fromBowler);
  const w = viewFacing();
  people.clear();
  poster.casting = null;
  if (scene.phase !== "rain") {
    for (const one of closeCast(scene))
      if (one.role === "striker") addStriker(people, scene);
      else if (closeDepth(one.z) > NEAREST) addPerson(people, one, w, fromBowler);
    addFielders(people, scene, w);
    for (const bit of scene.particles) if (!bit.wide) addBit(people, { x: bit.x * w, y: Math.max(0.02, bit.y), z: bit.z });
    addStumps(people, 0, stumpsBroken(scene, 0));
    addStumps(people, PITCH_LENGTH, stumpsBroken(scene, 1));
    addTheBall(poster, scene, eye, w);
  }
  layUnder(poster.draw(viewOf(scene, fromBowler), tilt));
  watchPace();
}

/** What the printer needs to know about the ground, the light and the camera's end. */
let lastView = null;
function viewOf(scene, fromBowler) {
  const { pitch } = scene.inn;
  const time = scene.lightTime ?? scene.cfg.light;
  const weather = scene.match.weather?.id ?? "sunny";
  const turned = closeFar(scene) !== (fromBowler ? 1 : 0);
  const rough = pitch.roughPatches.map((r) => ({ box: [r.x0, r.x1, r.z0, r.z1], strength: Math.round(r.strength * 10) / 10 }));
  const type = pitch.type.id ?? scene.cfg.pitch;
  const key = [time, weather, fromBowler, turned, type, ...rough.map((r) => r.strength)].join();
  if (lastView?.key !== key)
    lastView = { key, fromBowler, turned, time, rough, cracks: type === "cracked", inks: inksFor(time, weather, type) };
  return lastView;
}

function addPerson(people, one, w, fromBowler) {
  const x = one.x * w;
  let joints;
  if (one.rig) {
    // The bowler's own skeleton is already where he is along the pitch; a left-armer is his mirror image.
    const { action, line, arm } = one.rig;
    joints = placed(
      bowlerSkeleton(action, one.kit.height, one.kit.build),
      (p) => ({ x: line - p.x * arm, y: p.y, z: p.z }),
      (p) => ({ x: -p.x * arm, y: p.y, z: p.z }),
    );
  } else {
    // Facing is to the camera unless he's going somewhere; the skeleton's 0 is towards the striker's end.
    const down = one.pose === "dive" ? 35 : 0;
    const away = fromBowler ? 180 : 0;
    const far = fromBowler && one.z > PITCH_LENGTH / 2;
    const facing = one.heading ? (one.heading > 0 ? 180 - down : down) : (one.facing ?? (far ? 180 : 0)) + away;
    joints = standing(figureJoints(one, facing), x, one.z);
  }
  addFigure(people, {
    joints,
    kit: one.kit,
    umpire: one.umpire,
    batter: one.bat,
    bat: one.bat ? joints.bat : null,
    headwear: one.role === "bowler" ? "bare" : usualHeadwear(one),
  });
}

/** Where the poster puts the striker, and the blade of his bat on screen for a pose (scenes/match-striker.js). */
function strikerSpot(scene, kit, fromBowler, moved) {
  const z = CREASE + (scene.cur ? chargeOf(scene, scene.cur, scene.clock()) : 0);
  const x = STRIKER_X + moved;
  const size = kit.height / 1.82 / UNITS_PER_METRE;
  const screen = (p) => projectClose(x + p.x * size, p.y * size, z + p.z * size);
  return {
    look: "poster",
    x,
    z,
    size,
    front: fromBowler,
    scale: (POSTER_LENS.heightGain * size) / (closeDepth(z) + POSTER_LENS.cameraZ),
    blade(pose) {
      const { topHand, batDir } = solveBatterSkeleton(pose);
      return [9, 36].map((d) =>
        screen({ x: topHand.x + batDir.x * d, y: topHand.y + batDir.y * d, z: topHand.z + batDir.z * d }),
      );
    },
  };
}

function addStriker(people, scene) {
  const now = strikerNow(scene, strikerSpot);
  if (!now) return;
  const { pose, kit, place } = now;
  const w = viewFacing();
  const sk = solveBatterSkeleton({ ...pose, build: kit.build });
  const k = place.size * UNITS_PER_METRE;
  // His rig's x is the off side: a left-hander is the mirror image.
  const joints = placed(
    batterFigure(sk),
    (p) => ({ x: (place.x - p.x * k) * w, y: p.y * k, z: place.z + p.z * k }),
    (p) => ({ x: -p.x * w, y: p.y, z: p.z }),
  );
  addFigure(people, { joints, kit, batter: true, headwear: "helmet" });
  const point = (p) => ({ x: (place.x + p.x * place.size) * w, y: p.y * place.size, z: place.z + p.z * place.size });
  const mesh = batMesh(sk);
  const faces = mesh.faces.map((f) => ({ kind: f.kind, points: f.points.map(point) }));
  addBat(people, { faces, grip: mesh.grip.map(point) }, kit.batGlow);
}

const FIELDER_POSES = { idle: "stand", keeper: "ready" };

/** The fielders who can be seen beyond the pitch, and the keeper from the bowler's end. */
function addFielders(people, scene, w) {
  const { cur, inn } = scene;
  const live = cur?.contactDone ? cur.play?.live : null;
  const kit = scene.kitBowl;
  const spots = live
    ? live.fielders.filter((f) => f.role === "field").map((f) => ({ ...f.pos, pose: fielderPose(f, live.t, scene.phase) }))
    : inn.placements.map((p) => ({
        ...walkInSpot(p.pos, walkInShare(scene)),
        pose: scene.phase === "flight" ? "ready" : "stand",
      }));
  const behind = live ? live.fielders[0].pos : keeperSpot(scene.spinner);
  const gathering = live && fielderPose(live.fielders[0], live.t, scene.phase);
  spots.push({ ...behind, pose: gathering || (scene.phase === "flight" ? "ready" : "stand"), keeper: true });
  const goal = live ? live.ball.pos : { x: STRIKER_X, z: CREASE };
  spots.forEach((f, i) => {
    if (closeDepth(f.z) < FIELDERS_FROM) return;
    const pose = FIELDER_POSES[f.pose] ?? f.pose;
    const facing = (Math.atan2((f.x - goal.x) * w, f.z - goal.z) * 180) / Math.PI;
    const one = { kit: { hair: "#3b2a1e", ...kit, height: 1.82 }, pose, phase: scene.now * 2.4 + i * 0.37 };
    const x = f.x * w;
    addFigure(people, {
      joints: standing(figureJoints(one, facing), x, f.z),
      kit: one.kit,
      headwear: "cap",
      keeper: f.keeper,
      plain: true,
    });
    // Out beyond the reach of the real shadows, a stroke of shade.
    const side = closeFromBowlerEnd() ? 1 : -1;
    people.add(
      { x, y: 0.02, z: f.z },
      0.03,
      { x: x + side * 1.7, y: 0.02, z: f.z - 0.2 },
      0.02,
      PAINT.shadow,
      undefined,
      { x: 0, y: 0, z: 1 },
      6,
    );
  });
}

function addTheBall(poster, scene, eye, w) {
  const { people } = poster;
  const cur = scene.cur;
  const p = ballPosition(scene);
  const world = (q) => ({ x: q.x * w, y: q.y, z: q.z });
  if (!p) {
    // In the bowler's hand until it's bowled.
    const bowler = closeCast(scene).find((one) => one.role === "bowler");
    if (!bowler?.rig || closeDepth(bowler.z) <= NEAREST) return;
    const { action, line, arm } = bowler.rig;
    const hand = bowlerSkeleton(action, bowler.kit.height, bowler.kit.build).fingersR;
    return addBall(people, { x: line - hand.x * arm, y: hand.y, z: hand.z }, eye, scene.ballKind, true);
  }
  // Past the near stumps it's out of this shot.
  const seen = p.z >= 0 && closeDepth(p.z) >= -4;
  if (seen) addBall(people, world(p), eye, scene.ballKind);
  // The rest is only ink: no shadows.
  poster.casting = people.count;
  const past = ballPast(scene, STREAK.points, STREAK.step).map(world);
  if (seen && past.length) addStreak(people, world(p), past, eye, scene.spinner);
  const d = cur.delivery;
  const since = d.pitchedAt && d.bounceIndex >= 0 ? cur.t - d.samples[d.bounceIndex].t : -1;
  if (since >= 0) addPitched(people, world(d.pitchedAt), since);
}

// --- AUTO: is the full print too much for this machine? ---

/** Frames left out while it settles, then frames timed; slower than this (ms, most of them) steps it down. */
const SETTLE = 40;
const SAMPLE = 100;
const SLOW_MS = 21;
let gaps = [];
let lastAt = 0;

/** The time between frames, as only that counts the graphics card's work too. Once decided, it stays decided. */
function watchPace() {
  if (effectsSetting() !== "auto" || press.quality !== "full" || press.paced) return;
  const now = performance.now();
  if (now - lastAt < 100) gaps.push(now - lastAt);
  lastAt = now;
  if (gaps.length < SETTLE + SAMPLE) return;
  press.paced = true;
  const timed = gaps.slice(SETTLE).sort((a, b) => a - b);
  gaps = [];
  if (timed[SAMPLE >> 1] > SLOW_MS) save("posterAuto", "light");
}
