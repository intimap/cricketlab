import { layUnder } from "../engine/screen.js";
import { closeFromBowlerEnd, closeDepth, viewFacing } from "../render/camera.js";
import { figureJoints } from "../render/figures.js";
import { fielderPose } from "../render/tiny-figures.js";
import { closePinhole } from "../render/poster/lens.js";
import { addFigure } from "../render/poster/poster-figure.js";
import { addBall, addBit, addPitched, addStreak, addStumps } from "../render/poster/poster-props.js";
import { PAINT } from "../render/poster/solids.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { keeperSpot } from "../sim/field.js";
import { walkInSpot } from "../sim/fielder-motion.js";
import { celebrating, flowing, idling, keeping, stridesOf } from "./figure-life.js";
import { wearing } from "../render/rig/cloth.js";
import { STRIKER_X } from "./batter-pose.js";
import { ballPast, ballPosition, closeCast, stumpsBroken } from "./close-cast.js";
import { markSheet } from "./ground-marks.js";
import { walkInShare } from "./match-positions.js";
import { addStriker, bowling, standing, STREAK } from "./poster-people.js";
import { pressFor, viewOf, watchPace } from "./poster-press.js";

/** The match's close view in the poster look (render/poster/): where everyone is, handed to the printer. */

/** Nearer the camera than this (m from its stumps) a player would fill the frame, so he's left out. */
const NEAREST = -2.2;
/** A fielder closer than this to the camera's stumps would block the view of the ball: left to the mini-map. */
const FIELDERS_FROM = 6;

const usualHeadwear = (one) => one.headwear ?? (one.umpire ? "hat" : one.bat ? "helmet" : "cap");

export function drawPoster(scene, tilt) {
  const poster = pressFor(scene.ground.venue);
  const { people } = poster;
  const fromBowler = closeFromBowlerEnd();
  const eye = closePinhole(fromBowler);
  const w = viewFacing();
  people.clear();
  poster.casting = null;
  if (scene.phase !== "rain") {
    for (const one of closeCast(scene))
      if (one.role === "striker") addStriker(people, scene);
      else if (closeDepth(one.z) > NEAREST) addPerson(people, one, w, fromBowler, scene.now);
    addFielders(people, scene, w);
    for (const bit of scene.particles) if (!bit.wide) addBit(people, { x: bit.x * w, y: Math.max(0.02, bit.y), z: bit.z });
    addStumps(people, 0, stumpsBroken(scene, 0));
    addStumps(people, PITCH_LENGTH, stumpsBroken(scene, 1));
    addTheBall(poster, scene, eye, w);
  }
  layUnder(poster.draw(viewOf(scene, fromBowler), tilt, markSheet(scene, tilt)));
  watchPace("still");
}

function addPerson(people, one, w, fromBowler, now) {
  const x = one.x * w;
  let joints;
  if (one.rig) {
    joints = bowling(one.rig, one.kit);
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
    kit: wearing(one.kit, one.role, now),
    umpire: one.umpire,
    batter: one.bat,
    bat: one.bat ? joints.bat : null,
    headwear: one.role === "bowler" ? "bare" : usualHeadwear(one),
  });
}

/** The fielders who can be seen beyond the pitch, and the keeper from the bowler's end. */
function addFielders(people, scene, w) {
  const { cur, inn } = scene;
  const live = cur?.contactDone ? cur.play?.live : null;
  const kit = scene.kitBowl;
  const spots = live
    ? live.fielders.filter((f) => f.role === "field").map((f) => ({ f, ...f.pos, pose: fielderPose(f, live.t, scene.phase) }))
    : inn.placements.map((p) => ({
        ...walkInSpot(p.pos, walkInShare(scene)),
        pose: scene.phase === "flight" ? "ready" : "stand",
      }));
  const behind = live ? live.fielders[0].pos : keeperSpot(scene.spinner);
  const gathering = live && fielderPose(live.fielders[0], live.t, scene.phase);
  spots.push({ f: live?.fielders[0], ...behind, pose: gathering || "keeper", keeper: true });
  const goal = live ? live.ball.pos : { x: STRIKER_X, z: CREASE };
  spots.forEach((f, i) => {
    if (closeDepth(f.z) < FIELDERS_FROM) return;
    const facing = (Math.atan2((f.x - goal.x) * w, f.z - goal.z) * 180) / Math.PI;
    const own = { kit: { hair: "#3b2a1e", ...kit, height: 1.82 } };
    const doing =
      f.pose === "keeper" && f.keeper
        ? keeping(scene)
        : f.pose === "celebrate"
          ? celebrating(scene, f.f, live.t - f.f.stateAt)
          : { ...idling(scene, i), pose: f.pose === "idle" ? "stand" : f.pose === "keeper" ? "ready" : f.pose };
    if (f.pose === "run") doing.phase = stridesOf(scene, f.f, own.kit);
    const one = f.f ? flowing(scene, f.f, { ...own, ...doing }) : { ...own, ...doing };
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
    return addBall(people, bowling(bowler.rig, bowler.kit).fingersR, eye, scene.ballKind, true);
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
