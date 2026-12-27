import { closeDepth, projectClose, viewFacing } from "../render/camera.js";
import { bowlerSkeleton } from "../render/bowler/bowler-skeleton.js";
import { batterFigure } from "../render/batter/batter-figure.js";
import { solveBatterSkeleton, UNITS_PER_METRE } from "../render/batter/batter-skeleton.js";
import { batMesh } from "../render/batter/bat-mesh.js";
import { mixJoints } from "../render/rig/figure-blend.js";
import { unit3 } from "../render/rig/vec3.js";
import { closeLens } from "../render/poster/lens.js";
import { addFigure } from "../render/poster/poster-figure.js";
import { addBat, addSpareHelmet } from "../render/poster/poster-props.js";
import { colour } from "../render/poster/solids.js";
import { CREASE } from "../sim/geometry.js";
import { STRIKER_X, chargeOf } from "./batter-pose.js";
import { strikerNow } from "./match-striker.js";

/** The poster look's people, put into the world from the game's skeletons: used by all its views. */

/** Where the keeper leaves his spare helmet when he's up to the stumps (m, the striker's frame). */
const SPARE = { x: -1.6, z: -4.4 };

/** The keeper's helmet on the grass behind him while a spinner's on. */
export function addSpare(people, scene, w) {
  if (scene.spinner && !scene.nets) addSpareHelmet(people, SPARE.x * w, SPARE.z, colour(scene.kitBowl.cap));
}

/** How long the streak behind the ball is: points, and the time between them (s). */
export const STREAK = { points: 7, step: 1 / 75 };

/** Joints are points or directions: directions turn but don't move. */
const DIRECTIONS = new Set(["up", "chestUp", "neckUp", "headUp", "headFacing", "across", "facing", "hipFacing", "bat"]);

/** A skeleton's joints in the world: `at` a point, `way` a direction. */
export function placed(skeleton, at, way) {
  const out = {};
  for (const [name, p] of Object.entries(skeleton)) if (p && p.y !== undefined) out[name] = DIRECTIONS.has(name) ? way(p) : at(p);
  return out;
}

/** The shared skeleton stood at (x, z): its +x is his right, so the world's x runs the other way. */
export const standing = (skeleton, x, z) =>
  placed(
    skeleton,
    (p) => ({ x: x - p.x, y: p.y, z: z + p.z }),
    (p) => ({ x: -p.x, y: p.y, z: p.z }),
  );

/** The bowler's own skeleton is already where he is along the pitch; a left-armer is his mirror image. */
export const bowling = ({ action, line, arm }, kit) =>
  placed(
    bowlerSkeleton(action, kit.height, kit.build),
    (p) => ({ x: line - p.x * arm, y: p.y, z: p.z }),
    (p) => ({ x: -p.x * arm, y: p.y, z: p.z }),
  );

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
    scale: (closeLens().heightGain * size) / (closeDepth(z) + closeLens().cameraZ),
    blade(pose) {
      const { topHand, batDir } = solveBatterSkeleton(pose);
      return [9, 36].map((d) =>
        screen({ x: topHand.x + batDir.x * d, y: topHand.y + batDir.y * d, z: topHand.z + batDir.z * d }),
      );
    },
  };
}

/** `plain`: he's too far off for his features to show. */
export function addStriker(people, scene, plain = false) {
  const now = strikerNow(scene, strikerSpot);
  if (now) stroke = { now: scene.now, joints: addBatting(people, now, viewFacing(), plain) };
}

/** The striker as he was last seen batting, and how long (s) he takes to come out of that into anything else. */
let stroke = null;
const COME_OUT = 0.32;

/** The striker's `joints` in the world as he sets off for a run, or walks off, eased out of his stroke. */
export function outOfStroke(joints, now) {
  const since = stroke ? now - stroke.now : -1;
  if (since < 0 || since >= COME_OUT) return joints;
  const k = since / COME_OUT;
  const out = mixJoints(stroke.joints, joints, k * k * (3 - 2 * k));
  for (const name of DIRECTIONS) if (out[name]) out[name] = unit3(out[name], joints[name]);
  return out;
}

/** A batter in a pose from the strokes' own rig: place { x, z, size (m a rig unit) }, `w` -1 for a left-hander. */
export function addBatting(people, { pose, kit, place }, w, plain = false) {
  const sk = solveBatterSkeleton({ ...pose, build: kit.build });
  const k = place.size * UNITS_PER_METRE;
  // His rig's x is the off side: a left-hander is the mirror image.
  const joints = placed(
    batterFigure(sk),
    (p) => ({ x: (place.x - p.x * k) * w, y: p.y * k, z: place.z + p.z * k }),
    (p) => ({ x: -p.x * w, y: p.y, z: p.z }),
  );
  const { x, y, z } = sk.batDir;
  addFigure(people, { joints, kit, batter: true, headwear: "helmet", grip: { x: -x * w, y: -y, z: -z }, plain, mood: "batting" });
  const point = (p) => ({ x: (place.x + p.x * place.size) * w, y: p.y * place.size, z: place.z + p.z * place.size });
  const mesh = batMesh(sk);
  const faces = mesh.faces.map((f) => ({ kind: f.kind, points: f.points.map(point) }));
  addBat(people, { faces, grip: mesh.grip.map(point) }, kit.batGlow, colour(kit.cap), plain);
  return { ...joints, bat: { x: x * w, y, z } };
}
