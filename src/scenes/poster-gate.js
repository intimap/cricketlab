import { clamp } from "../math.js";
import { layUnder } from "../engine/screen.js";
import { figureJoints } from "../render/figures.js";
import { lookFrom } from "../render/poster/lens.js";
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

/** The camera comes in on the new man from the wide picture of the gate, till it's this far (m) in front of him and this high. */
const CLOSE = { off: 6.2, aside: 1.7, high: 1.45, up: 1.5, f: 620 };
/** When it starts to and when it's there (shares of the shot). */
const COMING_IN = { from: 0.12, by: 0.82 };

/** The camera `k` (0..1) of the way through the shot: `lead`, whoever it's about, and `away`, the way out from the middle to him. */
function cameraFor(cam, lead, k) {
  const u = clamp((k - COMING_IN.from) / (COMING_IN.by - COMING_IN.from));
  const near = u * u * (3 - 2 * u);
  const mix = (a, b) => a + (b - a) * near;
  const eye = inWorld(cam.eye);
  const { forward } = cam;
  const r = Math.hypot(lead.x, lead.z) || 1;
  const away = { x: lead.x / r, z: lead.z / r };
  const him = inWorld(lead);
  const to = {
    x: him.x - away.x * CLOSE.off + away.z * CLOSE.aside,
    z: him.z - away.z * CLOSE.off - away.x * CLOSE.aside,
  };
  // What the wide picture's looking at, about as far off as the gate is.
  const far = 15;
  const seen = { x: eye.x + forward.x * far, y: eye.y + forward.y * far, z: eye.z + forward.z * far };
  return lookFrom(
    { x: mix(eye.x, to.x), y: mix(eye.y, CLOSE.high), z: mix(eye.z, to.z) },
    { x: mix(seen.x, him.x), y: mix(seen.y, CLOSE.up), z: mix(seen.z, him.z) },
    mix(cam.fx, CLOSE.f),
  );
}

/** `cam`: the gate camera; `walkers`: scenes/walk-out.js gateWalkers, `coming` of them on their way in, `k` (0..1) of the way through. */
export function drawPosterGate(scene, cam, walkers, coming, k) {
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
      mood: w.pose,
    });
  }
  const lead = walkers.slice(0, coming);
  const middle = lead.reduce((sum, w) => ({ x: sum.x + w.x / coming, z: sum.z + w.z / coming }), { x: 0, z: 0 });
  const camera = cameraFor(cam, middle, k);
  const view = {
    ...viewOf(scene, false),
    // The gate stays put whichever end is bowling; the sun's over whatever it looks at.
    turned: false,
    way: cam.forward.z < 0 ? -1 : 1,
    camera,
    above: false,
    near: true,
    rows: 360,
    shade: { centre: { ...inWorld(middle), y: 0 }, half: SHADE },
  };
  layUnder(poster.drawMoving(view));
  watchPace("moving");
}
