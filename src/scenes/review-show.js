import { keys, mouse } from "../engine/input.js";
import { WIDTH, lastPicture } from "../engine/screen.js";
import { HUD_Y } from "../render/hud.js";
import { drawCallLine } from "../render/call-line.js";
import { pictured } from "../render/poster/lens.js";
import * as graphics from "../render/review/review-graphics.js";
import { PLAIN, SHOW, between, clamp01 } from "../render/review/review-times.js";
import { alongPath, reviewOutcome, trackedPath, trackingChecks } from "../sim/ball-tracking.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { activeWicketSide } from "./bowling-side.js";
import { posterOn } from "./poster-press.js";
import { tapedScene } from "./replay.js";
import { trackingCamera, umpireCamera } from "./review-cameras.js";

/**
 * An LBW review as television shows it, in the POSTER and Y2K looks (render/review/review-times.js has the order of it,
 * scenes/review-cameras.js the cameras). Looking only: scenes/match-decisions.js has already asked what the tracking
 * says and settles the review when this is over. The PIXEL look keeps its still picture (render/match-broadcast.js).
 */

/** A press can't skip it till it's been up this long (s). */
const SKIP_AFTER = 0.4;
/** The replay starts this long before he lets it go (the tape's time, s). */
const LEAD_IN = 0.12;

/** Set it up as the review's called for; none (the plain one's shown) without a ground to fly over or a tape of the ball. */
export function startShow(scene) {
  const { cur } = scene;
  cur.show = null;
  const frames = scene.tape?.cur === cur ? scene.tape.frames : [];
  const released = frames.find((f) => f.phase === "flight");
  const struck = frames.find((f) => f.cur.contactDone);
  if (!posterOn(scene) || !released || !struck) return;
  const path = trackedPath(cur.play, cur.tracking);
  const w = scene.facing;
  cur.show = {
    path,
    w,
    checks: trackingChecks(cur.play, cur.tracking),
    outcome: reviewOutcome({ onField: cur.onField, by: cur.reviewBy, verdict: cur.tracking.verdict }),
    frames: frames.slice(0, frames.indexOf(struck) + 1),
    from: released.now - LEAD_IN,
    // Round the side the ball's on, so no stump's in front of it.
    side: Math.sign(path.at.x * w) || 1,
    held: null,
  };
}

/** This review's times: the full show's, or the plain one's. */
export const timesOf = (scene) => (scene.cur?.show ? SHOW : PLAIN);

/** Which part's on, for the wipes between them (scenes/y2k-cuts.js). */
export function showPart(scene) {
  const t = scene.phaseT;
  return t < SHOW.replay ? "asked" : t < SHOW.umpire ? "tracking" : "verdict";
}

/** One frame of a review: a press goes on to the verdict, then past it. True once it's over. */
export function updateShow(scene) {
  const t = scene.phaseT;
  const { show } = scene.cur;
  const times = timesOf(scene);
  if (show && t >= SHOW.scan && !show.held) show.held = copyOf(lastPicture());
  const verdict = show ? SHOW.umpire : PLAIN.verdict;
  const since = t - (scene.cur.skippedAt ?? 0);
  if (since > SKIP_AFTER && (keys.pressed("Space") || keys.pressed("Enter") || mouse.pressed)) {
    if (t >= verdict) return true;
    scene.phaseT = scene.cur.skippedAt = verdict;
  }
  return scene.phaseT > times.end;
}

function copyOf(picture) {
  const held = document.createElement("canvas");
  held.width = picture.width;
  held.height = picture.height;
  held.getContext("2d").drawImage(picture, 0, 0);
  return held;
}

/** How far along its path the ball's drawn at `t` (its own time), or null before it is. */
function drawnTo({ path }, t) {
  if (t < SHOW.path) return null;
  if (t < SHOW.off) return path.points[0].t + (path.struck - path.points[0].t) * between(SHOW.path, SHOW.pathDone, t);
  if (t < SHOW.arrives)
    return path.struck + (path.at.t - path.struck) * clamp01((t - SHOW.off) / (SHOW.arrives - SHOW.off)) ** 1.25;
  // One that misses goes on through.
  return path.at.t + (path.ends - path.at.t) * clamp01((t - SHOW.arrives) / 0.5);
}

/** The taped frame for the replay: down to a crawl as it gets to the pad. */
function frameFor(show, t) {
  const k = 1 - (1 - clamp01((t - SHOW.replay) / (SHOW.stopped - SHOW.replay))) ** 1.5;
  const at = show.from + (show.frames.at(-1).now - show.from) * k;
  const i = Math.max(
    0,
    show.frames.findLastIndex((f) => f.now <= at),
  );
  const [f, next] = [show.frames[i], show.frames[i + 1]];
  if (!next || next.phase !== f.phase) return f;
  // Between two frames of the tape, as it's slower than it was taped.
  const on = Math.min(1, Math.max(0, (at - f.now) / (next.now - f.now)));
  return { ...f, now: at, cur: { ...f.cur, t: f.cur.t + (next.cur.t - f.cur.t) * on } };
}

/** What the umpire's doing: { pose, phase }. */
function umpireSays({ outcome }, t) {
  if (t < SHOW.replay) return { pose: "tvBox", phase: t - 0.1 };
  const since = t - SHOW.signal;
  if (since < 0) return { pose: "stand", phase: t, rest: "front" };
  const pose = outcome.out ? (outcome.changed ? "overturned" : "outFinger") : outcome.changed ? "crossArms" : null;
  return pose ? { pose, phase: since } : { pose: "stand", phase: t, rest: "front" };
}

/** The scene to draw its picture from, through its own camera. */
export function showScene(scene) {
  const { show } = scene.cur;
  const t = scene.phaseT;
  const part = showPart(scene);
  const shown = tapedScene(scene, part === "tracking" ? frameFor(show, t) : show.frames.at(-1), scene.facing, scene.inn);
  shown.lightWay = 1;
  if (part !== "tracking") {
    const { umpireX } = bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(scene.inn.bowler?.p.bowl));
    shown.now = scene.now;
    shown.umpireSays = umpireSays(show, t);
    shown.camera = part === "asked" ? umpireCamera(umpireX, t, SHOW.replay) : umpireCamera(umpireX, t - SHOW.umpire, 2.6);
    return shown;
  }
  shown.camera = trackingCamera(t, show.side);
  shown.underfoot = (camera) => graphics.drawPitchStrip(camera, between(SHOW.replay + 0.3, SHOW.replay + 1.1, t));
  const upTo = drawnTo(show, t);
  if (upTo !== null)
    shown.tracked = {
      path: show.path,
      upTo,
      w: show.w,
      clean: t >= SHOW.scan,
      since: t >= SHOW.arrives ? t - SHOW.arrives : null,
    };
  return shown;
}

/** The graphics over that picture. `camera`: the one it was drawn through. */
export function drawShow(scene, camera) {
  const { cur, inn } = scene;
  const { show } = cur;
  const t = scene.phaseT;
  const part = showPart(scene);
  if (part === "tracking") {
    const { path, w } = show;
    const world = (p) => ({ x: p.x * w, y: p.y, z: p.z });
    graphics.drawStudio(between(SHOW.scan, SHOW.scanned, t));
    const pitched = cur.delivery.pitchedAt;
    if (pitched)
      graphics.drawPing(camera, world({ x: pitched.x, y: 0.02, z: pitched.z }), t - SHOW.checks[0], graphics.PINGS.pitched);
    graphics.drawPing(camera, world(alongPath(path, path.struck)), t - SHOW.checks[1], graphics.PINGS.struck);
    graphics.drawMeeting(camera, path, w, t - SHOW.arrives);
    if (t >= SHOW.scan) graphics.drawScan(show.held, clamp01((t - SHOW.scan) / (SHOW.scanned - SHOW.scan)));
    graphics.drawChecks(t, show.checks, cur.onField);
    graphics.drawTag(t);
  }
  const by = cur.reviewBy;
  const side = (who, team) => {
    const lost = show.outcome.lost && by === who && t >= SHOW.words;
    return { name: team.abbr, left: inn.reviews[who] - (lost ? 1 : 0), lost };
  };
  const asking = `${(by === "bat" ? inn.batTeam : inn.bowlTeam).name.toUpperCase()} REVIEW`;
  graphics.drawReviewsLeft([side("bat", inn.batTeam), side("bowl", inn.bowlTeam)], asking, t, HUD_Y);
  if (scene.callLine) drawCallLine(scene.callLine, scene.now, HUD_Y + 24);
  if (t > SKIP_AFTER + 0.6 && t < SHOW.umpire) graphics.drawSkip();
}

/** Is the ball in the picture just now? (For the tests: the flight should never lose it.) */
export function inPicture(show, t) {
  const upTo = drawnTo(show, t);
  if (upTo === null) return true;
  const p = alongPath(show.path, upTo);
  const at = pictured(trackingCamera(t, show.side), { x: p.x * show.w, y: p.y, z: p.z });
  return !!at && at.x > 0 && at.x < WIDTH && at.y > 0 && at.y < HUD_Y;
}
