import { keys, mouse } from "../engine/input.js";
import { setWideView, viewFacing, wideViewNow } from "../render/camera.js";
import { bowlingEnd } from "./venue-view.js";
import { sidePart, sideWindow, sideBroken } from "./replay-side.js";
import { toReturn } from "./walk-out.js";
import { posterOn } from "./poster-press.js";
import { replayHold } from "./y2k-cuts.js";
import { follow, orbitCamera, replayShot, shotKey, turnCamera } from "./replay-cameras.js";

/**
 * Replays. Every frame of a ball (the run-up's end, the flight, the moment after) is taped as what's drawn:
 * the time, phase, view and wide camera, and copies of the ball's state, the fielders and the runners. A wicket,
 * a six, a drop or a near run-out is then shown again from another angle: the close view from the other end in
 * slow motion, and the wide view pulled in on the ball; then, for a run-out, a stumping, an lbw or a bowled,
 * side on at half speed (scenes/replay-side.js). Looking only: the match isn't touched, and nothing
 * here uses the match's dice. Space, Enter or a tap skips it. In the POSTER look the camera is free
 * (scenes/replay-cameras.js), and the arrows or a drag turn it.
 */

/** Taping: which phases, and the most kept (s). */
const TAPED = new Set(["runup", "flight", "after"]);
const TAPE_MAX = 30;
/** The replay starts this long before the release and ends this long after the ball's dead (tape time, s). */
const LEAD_IN = 0.6;
const RUN_OUT = 0.7;
/** A long chase is cut: the delivery to this long after contact, then the last LAST seconds. */
const LONGEST = 6.5;
const AFTER_CONTACT = 1.2;
const LAST = 3.2;
/** Close-view and side-on frames play at half speed. */
const SLOW = 0.5;
/** How long it must have been up before a press skips it (s). */
const SKIP_AFTER = 0.3;

/** Things in `cur` shared, never changed after they're set: kept by reference. */
const SHARED = new Set(["delivery", "intent", "runup", "ring", "shot", "done"]);

const plain = (v) => v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

/** A copy one level down: arrays and plain objects inside copied too. */
function copyOne(o) {
  const c = { ...o };
  for (const [k, v] of Object.entries(c)) {
    if (Array.isArray(v)) c[k] = v.slice();
    else if (plain(v)) c[k] = { ...v };
  }
  return c;
}

/** The ball in play as it is now, keeping its methods (the renderers ask it where the runners are). */
function copyLive(live) {
  if (!live) return live;
  const c = Object.assign(Object.create(Object.getPrototypeOf(live)), live);
  c.ball = copyOne(live.ball);
  if (live.ball.throwing) c.ball.throwing = copyOne(live.ball.throwing);
  c.fielders = live.fielders.map(copyOne);
  c.runners = live.runners.map(copyOne);
  return c;
}

function copyCur(cur) {
  const c = { ...cur };
  for (const [k, v] of Object.entries(c)) {
    if (SHARED.has(k)) continue;
    if (Array.isArray(v)) c[k] = v.slice();
    else if (plain(v)) c[k] = { ...v };
  }
  if (cur.play) c.play = { ...cur.play, live: copyLive(cur.play.live) };
  return c;
}

/** Tape this frame (call once a frame, after the update). A new ball starts a new tape. */
export function tapeFrame(scene) {
  const cur = scene.cur;
  if (!cur || !TAPED.has(scene.phase) || scene.nets) return;
  if (scene.tape?.cur !== cur) scene.tape = { cur, frames: [] };
  const frames = scene.tape.frames;
  frames.push({
    now: scene.now,
    phase: scene.phase,
    phaseT: scene.phaseT,
    view: scene.view,
    wideView: { ...wideViewNow() },
    cur: copyCur(cur),
    particles: scene.particles.map((p) => ({ ...p })),
  });
  while (frames.length > 2 && frames[frames.length - 1].now - frames[0].now > TAPE_MAX) frames.shift();
}

/** Is this ball worth seeing again? (The one that won it always is.) */
export function replayWorthy(rec) {
  if (!rec) return false;
  return !!(rec.wicket || rec.boundary === 6 || rec.dropped || rec.nearRunout || rec.moment?.kind === "winningRuns");
}

/** The stretches of tape to show: [[from, to], ...] in tape time. */
function stretches(frames) {
  const released = frames.find((f) => f.phase === "flight");
  const dead = frames.find((f) => f.cur.play?.live?.dead);
  if (!released || !dead) return null;
  const from = released.now - LEAD_IN;
  const to = Math.min(dead.now + RUN_OUT, frames[frames.length - 1].now);
  if (to - from <= LONGEST) return [[from, to]];
  const contact = frames.find((f) => f.cur.contactDone)?.now ?? released.now + 0.8;
  return [
    [from, contact + AFTER_CONTACT],
    [to - LAST, to],
  ];
}

/** After the ball (its celebration over or skipped): the replay if it's worth one, else on (a walk-out, or back). */
export function replayOrReturn(scene) {
  const frames = scene.tape?.cur === scene.cur ? scene.tape.frames : null;
  const rec = scene.cur?.done?.rec;
  // (An LBW that's just been reviewed has been seen again already: scenes/review-show.js.)
  const parts = frames && !scene.cur.show && replayWorthy(rec) ? stretches(frames) : null;
  if (!parts) {
    toReturn(scene);
    return;
  }
  // The side-on look after the rest, once that picture's been drawn for this end.
  const side = posterOn(scene) || scene.groundArt?.sideFor?.(bowlingEnd(scene)) ? sidePart(frames, rec) : null;
  if (side) {
    const from = Math.max(side.from, frames[0].now);
    const to = Math.min(side.to, frames.at(-1).now);
    if (to - from > 0.4) parts.push([from, to, side]);
  }
  const last = frames.at(-1).cur;
  scene.replay = {
    frames,
    parts,
    facing: last.delivery?.facing ?? scene.facing,
    inn: innAsItWas(scene.inn, last),
    part: 0,
    at: parts[0][0],
    // The Y2K look's logo is over it first.
    hold: replayHold(),
    view: scene.view,
  };
  scene.setPhase("replay");
}

/** The innings with the batters at the ends they were at for the ball: by now they may have crossed, or one's out. */
function innAsItWas(inn, cur) {
  const pair = cur.play?.live?.runners?.map((r) => r.bat);
  if (!pair) return inn;
  const was = { striker: pair[0], nonStriker: pair[1] };
  return Object.create(inn, Object.fromEntries(Object.entries(was).map(([k, value]) => [k, { value }])));
}

/** One frame of the replay: the tape's clock moves on (slower close in), Space, Enter or a tap skips it. */
export function updateReplay(scene, dt) {
  const r = scene.replay;
  const frame = frameAt(r);
  const held = Math.min(dt, r.hold);
  r.hold -= held;
  r.at += (dt - held) * (frame?.view === "close" || r.parts[r.part][2] ? SLOW : 1);
  const free = posterOn(scene);
  const tapped = free ? turnCamera(r, dt) : mouse.pressed;
  const skip = scene.phaseT > SKIP_AFTER && (keys.pressed("Space") || keys.pressed("Enter") || tapped);
  if (r.at > r.parts[r.part][1]) {
    r.part++;
    if (r.part < r.parts.length) r.at = r.parts[r.part][0];
  }
  if (free && r.part < r.parts.length) flyCamera(scene, r);
  if (skip || r.part >= r.parts.length) endReplay(scene);
}

/** Move the free camera on to where the replay's clock is. */
function flyCamera(scene, r) {
  const f = frameAt(r);
  const key = shotKey(r.part, f);
  const want = replayShot(f, r.facing, r.parts[r.part][2]?.focus ?? null, scene.closeEnd);
  r.orbit = follow(r.shot === key ? r.orbit : null, want, Math.max(0, r.at - (r.flownAt ?? r.at)));
  r.shot = key;
  r.flownAt = r.at;
}

function endReplay(scene) {
  scene.view = scene.replay.view;
  scene.replay = null;
  toReturn(scene);
}

/** The taped frame at the replay's clock. */
function frameAt(r) {
  const frames = r.frames;
  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid].now <= r.at) lo = mid;
    else hi = mid - 1;
  }
  return frames[lo];
}

/**
 * The scene as the replay shows it this frame: the taped frame over the real scene, from the other end
 * close in, or on the wide camera pulled in on the ball. Sets the wide camera's window for the drawing.
 */
export function replayScene(scene) {
  const r = scene.replay;
  const f = frameAt(r);
  const shown = tapedScene(scene, f, r.facing, r.inn);
  const side = r.parts[r.part]?.[2];
  if (r.orbit && posterOn(scene)) {
    shown.camera = orbitCamera(r.orbit, r.turn);
    // The light stays where it was over the live view, except square on.
    shown.lightWay = 1;
    if (side) shown.side = { broken: sideBroken(side, f.now) };
    return shown;
  }
  if (side) {
    // Side on: drawn through the borrowed camera (scenes/match-view.js), with the stumps as they are then.
    shown.view = "wide";
    shown.side = { window: sideWindow(side, f, viewFacing()), broken: sideBroken(side, f.now) };
  } else if (f.view === "wide") setWideView(onTheBall(scene, f));
  return shown;
}

/** The taped frame `f` over the real scene, with the batter the way round he was (`facing`) and `inn` as it was. */
export function tapedScene(scene, f, facing, inn) {
  const shown = Object.create(scene);
  Object.assign(shown, {
    now: f.now,
    phase: f.phase,
    phaseT: f.phaseT,
    view: f.view,
    cur: f.cur,
    particles: f.particles,
    banners: [],
    sledges: [],
    chirp: null,
    walkOff: null,
    // The ball's ring is for reading it live: a replay goes without (scenes/match-view.js).
    replaying: true,
  });
  Object.defineProperty(shown, "closeEnd", { value: scene.closeEnd === "bat" ? "bowl" : "bat" });
  // The batter's hand is known before the ball's bowled: the next one in may be the other way round.
  Object.defineProperty(shown, "facing", { value: facing });
  Object.defineProperty(shown, "inn", { value: inn });
  return shown;
}

/** The angle's name for the corner. */
export function replayAngle(scene) {
  const r = scene.replay;
  if (r.parts[r.part]?.[2]) return "SIDE ON";
  const f = frameAt(r);
  if (f.view === "wide") return "ON THE BALL";
  return scene.closeEnd === "bat" ? "FROM BEHIND THE BOWLER" : "FROM BEHIND THE BATTER";
}

/** The wide camera's window pulled in towards the ball (render/camera.js). */
function onTheBall(scene, f) {
  const v = f.wideView;
  const cam = scene.ground.wide.camera;
  const ball = f.cur.play?.live?.ball;
  if (!ball) return v;
  const p = cam.project(ball.pos.x * viewFacing(), ball.pos.y, ball.pos.z);
  const zoom = Math.min(3, Math.max(1.6, v.zoom * 1.5));
  const cx = v.cx + (p.x - v.cx) * 0.7;
  const cy = v.cy + (p.y - v.cy) * 0.7;
  const hw = 320 / zoom;
  const hh = 180 / zoom;
  return { zoom, cx: Math.min(640 - hw, Math.max(hw, cx)), cy: Math.min(360 - hh, Math.max(hh, cy)) };
}
