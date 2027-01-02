import { layUnder } from "../engine/screen.js";
import { closeFromBowlerEnd, closeDepth, viewFacing } from "../render/camera.js";
import { figureJoints } from "../render/figures.js";
import { closePinhole } from "../render/poster/lens.js";
import { addFigure } from "../render/y2k/y2k-figure.js";
import { addBall, addBit, addPitched, addStreak, addStumps, addUnder } from "../render/poster/poster-props.js";
import { addMarks, puffOf } from "../render/poster/pitch-print.js";
import { PAINT } from "../render/poster/solids.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { keeperSpot } from "../sim/field.js";
import { walkInSpot } from "../sim/fielder-motion.js";
import { fielderCast } from "./fielder-cast.js";
import { keeping } from "./figure-life.js";
import { ringman } from "./wide-cast.js";
import { wearing } from "../render/rig/cloth.js";
import { STRIKER_X } from "./batter-pose.js";
import { ballPast, ballPosition, closeCast } from "./close-cast.js";
import { bowlingEnd } from "./venue-view.js";
import { stumpsFall } from "./stumps-fall.js";
import { markSheet } from "./ground-marks.js";
import { walkInShare } from "./match-positions.js";
import { addSpare, addStriker, bowling, outOfStroke, standing, STREAK } from "./poster-people.js";
import { pressFor, viewOf, watchPace } from "./poster-press.js";
import { inLane, netShown } from "./nets-flow.js";

/** The match's close view (render/poster/): where everyone is, handed to the printer. */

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
    if (!inLane(scene)) addFielders(people, scene, w);
    for (const bit of scene.particles) if (!bit.wide) addBit(people, { x: bit.x * w, y: Math.max(0.02, bit.y), z: bit.z });
    addSpare(people, scene, w);
    addStumps(people, 0, stumpsFall(scene, 0));
    addStumps(people, PITCH_LENGTH, stumpsFall(scene, 1));
    addTheBall(poster, scene, eye, w);
    poster.casting ??= people.count;
    addMarks(people, scene.inn.pitch, bowlingEnd(scene));
  }
  layUnder(poster.draw({ ...viewOf(scene, fromBowler), net: netShown(scene, w) }, tilt, markSheet(scene, tilt)));
  watchPace("still", scene.phase);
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
    const turned = one.way && one.role === "bowler" ? (Math.atan2(-one.way.x, -one.way.z) * 180) / Math.PI : null;
    const facing =
      turned !== null ? turned : one.heading ? (one.heading > 0 ? 180 - down : down) : (one.facing ?? (far ? 180 : 0)) + away;
    joints = standing(figureJoints(one, facing), x, one.z);
    if (one.struck) joints = outOfStroke(joints, now);
  }
  addFigure(people, {
    joints,
    kit: wearing(one.kit, one.role, now),
    umpire: one.umpire,
    batter: one.bat,
    bat: one.bat ? joints.bat : null,
    headwear: one.role === "bowler" ? "bare" : usualHeadwear(one),
    mood: one.rig ? "bowling" : one.pose,
  });
}

/** The fielders who can be seen beyond the pitch, and the keeper from the bowler's end. */
function addFielders(people, scene, w) {
  const { cur, inn } = scene;
  const live = cur?.contactDone ? cur.play?.live : null;
  const own = { hair: "#3b2a1e", ...scene.kitBowl, height: 1.82 };
  const goal = { x: STRIKER_X, z: CREASE };
  const cast = live
    ? live.fielders.filter((f) => f.role !== "bowler").map((f) => ({ ...f.pos, ...fielderCast(scene, f, live, w) }))
    : [
        { ...keeperSpot(scene.spinner), kit: own, keeper: true, ...keeping(scene) },
        ...inn.placements.map((p, i) => ({ ...walkInSpot(p.pos, walkInShare(scene)), kit: own, ...ringman(scene, p, i, w) })),
      ];
  for (const f of cast) {
    if (closeDepth(f.z) < FIELDERS_FROM) continue;
    const way = f.way ?? { x: (goal.x - f.x) * w, z: goal.z - f.z };
    const x = f.x * w;
    addFigure(people, {
      joints: standing(figureJoints(f, (Math.atan2(-way.x, -way.z) * 180) / Math.PI), x, f.z),
      kit: f.kit,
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
  }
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
  // Past the near stumps it's out of this shot (but for the net behind them).
  const seen = (p.z >= 0 || inLane(scene)) && closeDepth(p.z) >= -4;
  if (seen) addBall(people, world(p), eye, scene.ballKind);
  // The rest is only ink: no shadows.
  poster.casting = people.count;
  // On its way to him, the spot it's over: how far off it is, whatever height it's at.
  if (seen && scene.phase === "flight" && !cur.contactDone && p.y > 0.12) addUnder(people, world(p), eye);
  const past = ballPast(scene, STREAK.points, STREAK.step).map(world);
  if (seen && past.length) addStreak(people, world(p), past, eye, scene.spinner);
  const d = cur.delivery;
  const since = d.pitchedAt && d.bounceIndex >= 0 ? cur.t - d.samples[d.bounceIndex].t : -1;
  if (since >= 0) addPitched(people, world(d.pitchedAt), since, puffOf(scene.inn.pitch));
}
