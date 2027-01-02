import { batVsBall } from "../render/batter-meters.js";

/**
 * What's on the screen at each moment, so there's never more than the moment needs: the score always; between balls who's
 * in, who's bowling and where the field is; while the ball's live only the play. Reading only.
 */

/** Nobody's reading: he's running in, or it's on its way or being chased. */
const LIVE = new Set(["runup", "flight"]);
/** The next ball's being thought about. */
const BETWEEN = new Set(["ready", "setup"]);
/** Pages of their own, over the whole picture. */
const PAGE = new Set(["inningsEnd", "simSummary", "fieldEdit", "forecast"]);
/** The commentator's face has the screen to itself. */
const FACE = new Set(["overEnd", "inningsEnd", "forecast", "rain", "walkout", "simSummary", "replay"]);
/** How far from level the battle has to be before it's news. */
const ON_TOP = 0.4;

export function hudPlan(scene) {
  const { phase } = scene;
  const striker = scene.inn.bat[scene.inn.striker];
  const between = BETWEEN.has(phase);
  const swung = striker && Math.abs(batVsBall(striker.eye, scene.nets ? 0 : scene.inn.pressure)) >= ON_TOP;
  const told = scene.human === "bowl" && !!striker?.weaknessShown;
  return {
    // (Practice comes round too quickly for a strip that comes and goes.)
    strip: scene.nets || !(LIVE.has(phase) || PAGE.has(phase)),
    field: between,
    weather: between || phase === "chooseBowler",
    pressure: (between && (swung || told)) || (phase === "after" && swung),
    // Bowling at a side whose mood has turned (sim/mood.js).
    mood: between && scene.human === "bowl" && !scene.nets && scene.inn.mood.name !== "steady",
    face: FACE.has(phase) || (phase === "after" && !!scene.cur?.done?.rec.wicket),
    score: !scene.nets && phase !== "pause" && phase !== "inningsEnd" && phase !== "fieldEdit" && phase !== "simSummary",
  };
}

/** The strip slides away and back rather than blinking: how much of it's up (0..1), a frame on. */
export const slideStrip = (up, plan, dt) => Math.max(0, Math.min(1, (up ?? 1) + (plan.strip ? dt : -dt) * 5));
