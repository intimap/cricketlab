import { bleed } from "../engine/bleed.js";
import { drawUnderfoot, layUnder } from "../engine/screen.js";
import { setCloseEnd, viewFacing, wideViewNow } from "../render/camera.js";
import { figureJoints } from "../render/figures.js";
import { depthOf, groundUnder, pictured, pinhole, pixelsPerMetre, through } from "../render/poster/lens.js";
import { addFigure } from "../render/y2k/y2k-figure.js";
import { addBall, addBit, addStreak, addStumps, addUnder } from "../render/poster/poster-props.js";
import { addTracked } from "../render/poster/tracking-props.js";
import { tvPinhole } from "../render/venue/venue-cameras.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { STRIKER_X } from "./batter-pose.js";
import { ballPast, ballPosition } from "./close-cast.js";
import { stumpsFall } from "./stumps-fall.js";
import { addSpare, addStriker, bowling, outOfStroke, standing, STREAK } from "./poster-people.js";
import { pressFor, viewOf, watchPace } from "./poster-press.js";
import { wearing } from "../render/rig/cloth.js";
import { wideCast } from "./wide-cast.js";

/** The whole ground: the wide view, and the replays' free camera (scenes/replay-cameras.js). */

/** The TV camera sees from in front of the nearest stand to past the furthest tree (m), for fine depth. */
const TV_CAMERA = pinhole({ ...tvPinhole(), near: 850, far: 1600 });
/** Smaller on screen than this (px), a player's fingers and features are left out. */
const DETAILED = 45;
/** With the whole ground in view a player's only a few pixels tall: he's drawn this tall (px) if that's not over `most` times life. */
const SEEN = { tall: 10, most: 1.6 };
/** Anyone nearer a free camera than this (m) would fill the picture, so he's left out. */
const IN_THE_WAY = 4.5;
/** How far out from what the free camera's watching the players' shadows are drawn (m). */
const FREE_SHADE = { least: 16, most: 60 };

/** Returns the camera used. The whole ground from the wide camera's window, or from `scene.camera` in a replay (scenes/replay-cameras.js). */
export function drawPosterField(scene) {
  const poster = pressFor(scene.ground.venue);
  setCloseEnd(false);
  const camera = scene.camera ?? through(TV_CAMERA, wideViewNow());
  poster.people.clear();
  poster.casting = null;
  if (scene.phase !== "rain") addField(poster, scene, camera);
  const view = {
    ...viewOf(scene, false),
    way: scene.lightWay ?? 1,
    camera,
    above: !scene.camera,
    blurred: !!scene.camera?.blurred,
    near: scene.camera?.shot === "fans",
    ...(scene.tracked?.clean && { near: true }),
    marks: scene.underfoot ? drawUnderfoot(0, () => scene.underfoot(camera)) : null,
    shade: shadeFor(camera, !!scene.camera),
  };
  layUnder(poster.drawMoving(view));
  watchPace("moving", scene.phase);
  return camera;
}

/** Where the players' shadows are wanted: the ground the picture shows, or round about a free camera's subject. */
function shadeFor(camera, free) {
  if (free) {
    const { eye, forward } = camera;
    const centre = groundUnder(camera, 320, 200, 22);
    const half = Math.hypot(eye.x - centre.x, eye.z - centre.z) * 1.4 + forward.y * 4;
    return { centre, half: Math.min(FREE_SHADE.most, Math.max(FREE_SHADE.least, half)) };
  }
  const corners = [
    groundUnder(camera, -bleed, 0, 1500),
    groundUnder(camera, 640 + bleed, 0, 1500),
    groundUnder(camera, 320, 360, 1500),
  ];
  const zs = corners.map((c) => c.z);
  const centre = { x: (corners[0].x + corners[1].x) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  const half = Math.max(corners[1].x - corners[0].x, Math.max(...zs) - Math.min(...zs)) / 2;
  return { centre, half: Math.min(95, half + 4) };
}

/** Everyone, the stumps and the ball. */
function addField(poster, scene, camera) {
  const { people } = poster;
  const { tracked } = scene;
  // The ball tracking, once everyone's been scanned away (scenes/review-show.js).
  if (tracked?.clean) {
    addTracked(people, tracked, camera, scene.ballKind);
    return;
  }
  const w = viewFacing();
  const live = scene.cur?.play?.live;
  const held = live ? inHand(live) : -1;
  let hand = null;
  for (const [i, one] of wideCast(scene).entries()) {
    const from = people.count;
    const at = one.role === "striker" ? { x: STRIKER_X * w, z: CREASE } : one;
    const holding = one.idx !== undefined && one.idx === held;
    if (scene.camera && !holding && depthOf(camera, { ...at, y: 1 }) < IN_THE_WAY) continue;
    const tall = pixelsPerMetre(camera, { ...at, y: 0 }) * 1.8;
    const bigger = Math.min(SEEN.most, Math.max(1, SEEN.tall / tall));
    if (one.role === "striker") {
      addStriker(people, scene, !!people.models && tall < DETAILED);
      people.swell(from, at, bigger);
      continue;
    }
    const fromStroke = (joints) => (one.struck ? outOfStroke(joints, scene.now) : joints);
    const joints = one.rig
      ? bowling(one.rig, one.kit)
      : fromStroke(standing(figureJoints(one, (Math.atan2(-one.way.x, -one.way.z) * 180) / Math.PI), one.x, one.z));
    if (one.rig || holding) hand = joints.fingersR;
    addFigure(people, {
      joints,
      // (A fielder with the ball in play has his own: scenes/figure-life.js.)
      kit: one.kit.worn ? one.kit : wearing(one.kit, `cast${i}`, scene.now),
      umpire: one.umpire,
      keeper: one.keeper,
      batter: one.bat,
      bat: one.bat ? joints.bat : null,
      headwear: one.umpire ? "hat" : one.bat ? "helmet" : one.rig ? "bare" : "cap",
      plain: tall < DETAILED,
      mood: one.rig ? "bowling" : one.pose,
    });
    people.swell(from, at, bigger);
  }
  addSpare(people, scene, w);
  addStumps(people, 0, stumpsFall(scene, 0));
  addStumps(people, PITCH_LENGTH, stumpsFall(scene, 1));
  if (tracked) return addTracked(people, tracked, camera, scene.ballKind);
  for (const bit of scene.particles) addBit(people, { x: bit.x * w, y: Math.max(0.02, bit.y), z: bit.z });
  // The ball itself, its shadow and its streak throw no shadows: under it is where it's judged from.
  poster.casting = people.count;
  const p = ballInField(scene, w);
  if (!p) {
    if (hand) addBall(people, hand, camera, scene.ballKind, true);
    return;
  }
  addUnder(people, p, camera);
  addBall(people, p, camera, scene.ballKind);
  const past = scene.cur.contactDone
    ? tapedPath(scene, w)
    : ballPast(scene, STREAK.points, STREAK.step).map((q) => ({ ...q, x: q.x * w }));
  if (past.length) addStreak(people, p, past, camera, scene.spinner && !scene.cur.contactDone);
}

/** Who has the ball (-1: nobody): it's still in his hand until he lets go of a throw. */
const inHand = ({ t, ball }) => (ball.throwing && t < ball.throwing.t0 ? ball.throwing.fielder : ball.held);

/** The ball in the world, or null when somebody has it (or it isn't in play). */
function ballInField(scene, w) {
  const live = scene.cur?.play?.live;
  if (!["flight", "after", "return"].includes(scene.phase)) return null;
  if (live && scene.cur.contactDone && inHand(live) >= 0) return null;
  const throwing = live?.ball.throwing;
  if (throwing) {
    const k = Math.min(1, Math.max(0, (live.t - throwing.t0) / (throwing.t1 - throwing.t0)));
    const along = (a, b) => a + (b - a) * k;
    return { x: along(throwing.from.x, throwing.to.x) * w, y: live.ball.pos.y, z: along(throwing.from.z, throwing.to.z) };
  }
  const p = ballPosition(scene);
  return p && { x: p.x * w, y: p.y, z: p.z };
}

/** Where the ball's been this last moment, newest first, from the replays' tape (scenes/replay.js). */
const PATH = { back: 0.22, points: 8 };
function tapedPath(scene, w) {
  const frames = scene.replay?.frames ?? scene.tape?.frames ?? [];
  const path = [];
  for (let i = frames.length - 1; i >= 0 && path.length < PATH.points; i--) {
    const f = frames[i];
    if (f.now >= scene.now - 1e-6) continue;
    const ball = f.cur.play?.live?.ball;
    if (scene.now - f.now > PATH.back || !f.cur.contactDone || !ball || ball.held >= 0 || ball.throwing) break;
    path.push({ x: ball.pos.x * w, y: ball.pos.y, z: ball.pos.z });
  }
  return path;
}

/** A free camera as the wide view's words want it (render/camera.js borrowWideCamera): [camera, window]. */
export function labelCamera(camera) {
  const project = (x, y, z) => {
    const p = pictured(camera, { x, y, z });
    return p ? { x: p.x, y: p.y, s: (1.8 * camera.f) / p.depth / 11.6 } : { x: 320, y: -999, s: 0 };
  };
  return [{ project }, { zoom: 1, cx: 320, cy: 180 }];
}
