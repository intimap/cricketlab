import { layUnder } from "../engine/screen.js";
import { figureJoints } from "../render/figures.js";
import { pinhole } from "../render/poster/lens.js";
import { addFigure } from "../render/poster/poster-figure.js";
import { wearing } from "../render/rig/cloth.js";
import { MID_PITCH } from "../sim/geometry.js";
import { standing } from "./poster-people.js";
import { pressFor, viewOf, watchPace } from "./poster-press.js";

/** The walk-outs in the poster look: the batters coming through the fence's gate, printed through the gate camera. */

/** How far round the walkers their shadows are drawn (m). */
const SHADE = 13;

/** A point or camera of the map's own frame (render/venue/venue-map.js), in the world. */
const inWorld = (p) => ({ ...p, z: p.z + MID_PITCH });

/** `cam`: the gate camera; `walkers`: scenes/walk-out.js gateWalkers. */
export function drawPosterGate(scene, cam, walkers) {
  const poster = pressFor(scene.ground.venue);
  const { people } = poster;
  people.clear();
  poster.casting = null;
  for (const [i, w] of walkers.entries()) {
    const at = inWorld(w);
    // The figures count facing from the camera of the striker's end (render/figures.js).
    const joints = standing(figureJoints(w, (w.heading + 180) % 360), at.x, at.z);
    addFigure(people, {
      joints,
      kit: wearing(w.kit, `gate${i}`, scene.now),
      batter: true,
      bat: joints.bat,
      headwear: w.headwear ?? "helmet",
    });
  }
  const { forward, right, fx, cx, cy } = cam;
  const middle = walkers.reduce((sum, w) => ({ x: sum.x + w.x / walkers.length, z: sum.z + w.z / walkers.length }), {
    x: 0,
    z: 0,
  });
  const view = {
    ...viewOf(scene, false),
    // The gate stays put whichever end is bowling; the sun's over whatever it looks at.
    turned: false,
    way: forward.z < 0 ? -1 : 1,
    camera: pinhole({ eye: inWorld(cam.eye), forward, right, f: fx, cx, cy }),
    above: false,
    near: true,
    rows: 360,
    shade: { centre: { ...inWorld(middle), y: 0 }, half: SHADE },
  };
  layUnder(poster.drawMoving(view));
  watchPace("moving");
}
