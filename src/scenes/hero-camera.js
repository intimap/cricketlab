import { clamp } from "../math.js";
import { bowlerState } from "./match-positions.js";
import { viewFacing } from "../render/camera.js";
import { lookFrom } from "../render/poster/lens.js";
import { putDown } from "../sim/drops.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { MID_PITCH, PITCH_LENGTH } from "../sim/geometry.js";
import { activeWicketSide } from "./bowling-side.js";
import { cutaway } from "./cutaways.js";
import { fansNear } from "./poster-press.js";
import { BOWLER_WAY, RUE_AT } from "./fielder-cast.js";
import { heroOf, turnedTo } from "./huddle.js";
import { raising, strolling, walkingOff } from "./reactions.js";

/**
 * The camera down on the grass once a big ball is over, as television has it: in on whoever got the wicket as the side
 * runs to him, then the batter trudging off; the umpire's answer to an LBW shout, the bowler in front of him; the umpire's arms going up for a six, or the batter wandering out to
 * watch it land; now and then the bowler or the crowd (scenes/cutaways.js); a batter raising his bat; whoever's just put down a catch. Only with
 * the camera on AUTO.
 */

/** When each cut comes (s after the ball's dead). */
const CUT = { celebrating: 0.9, leaving: 3.3, umpire: 0.8, raising: 0.7 };
/** How quickly it keeps up with whoever it's on (1/s). */
const FOLLOW = 7;
/**
 * How each shot's framed: the camera this far off (m) and high, looking this far up him (they're kept low in the frame,
 * clear of the banner), through this lens (px), drifting round him (radians a second).
 */
const FRAMED = {
  celebrating: { dist: 8, high: 1.7, up: 1.42, f: 740, drift: 0.16 },
  leaving: { dist: 7.4, high: 1.4, up: 1.62, f: 640, drift: 0.05 },
  fans: { dist: 19, f: 640, drift: 0.03 },
  raising: { dist: 8.4, high: 1.25, up: 1.82, f: 640, drift: 0.14 },
  strolling: { dist: 7.6, high: 1.2, up: 1.75, f: 640, drift: 0.08 },
  rueing: { dist: 6.6, high: 1.5, up: 1.6, f: 700, drift: 0.07 },
  bowler: { dist: 5.4, high: 1.62, up: 1.5, f: 1000, drift: 0.05 },
  asking: { dist: 9.4, high: 1.6, up: 1.9, f: 660, drift: 0.03 },
  umpire: { dist: 9, high: 1.4, up: 1.92, f: 640, drift: 0.06 },
};

/** The shot wanted now: { name (as FRAMED), at: { x, z } (the world), way (radians: where the camera is from him) }, or null. */
function shotNow(scene) {
  const { cur, phase, phaseT } = scene;
  const rec = cur?.done?.rec;
  const asked = askingShot(scene);
  if (asked) return asked;
  const live = cur?.play?.live;
  if (!rec || !live || scene.nets) return null;
  const w = viewFacing();
  const world = (p) => ({ x: p.x * w, z: p.z });
  const away = cutaway(scene);
  if (away === "bowler") {
    const at = world(live.fielders.find((f) => f.role === "bowler").pos);
    return { name: "bowler", at, way: BOWLER_WAY };
  }
  if (away === "fans") return fansShot(scene, world(live.ball.pos));
  if (phase !== "after") return null;
  if (rec.wicket) {
    const off = phaseT > CUT.leaving && walkingOff(scene, w);
    // In front of him as he goes, backing away.
    if (off) return { name: "leaving", at: off.at, way: Math.atan2(off.way.x, off.way.z) + 0.45 };
    const at = world(heroOf(live, rec.wicket.how).pos);
    return phaseT > CUT.celebrating ? { name: "celebrating", at, way: turnedTo(at) + 0.5 } : null;
  }
  const r = live.runners.find((one) => raising(scene, one.bat));
  if (r)
    return phaseT > CUT.raising ? { name: "raising", at: world(live.runnerPos(r)), way: Math.atan2(-30 * w, 75) + 0.3 } : null;
  const spilt = putDown(rec) && live.events.findLast((e) => e.type === "drop")?.fielder;
  const butter = live.fielders.find((f) => f.idx === spilt);
  if (butter) {
    const at = world(butter.pos);
    return phaseT > RUE_AT ? { name: "rueing", at, way: turnedTo(at) + 0.35 } : null;
  }
  if (rec.boundary !== 6 || phaseT < CUT.umpire) return null;
  // Every other one of his, it's him rather than the umpire.
  const hit = scene.inn.bat[cur.play.striker]?.sixes % 2 === 1 && strolling(scene, w);
  if (hit) return { name: "strolling", at: hit.at, way: 0.5 * w };
  const { umpireX } = bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(scene.inn.bowler?.p.bowl));
  // From his own side of the stumps, so the bowler's not in the way.
  return { name: "umpire", at: { x: umpireX, z: PITCH_LENGTH + 2.4 }, way: Math.PI - 0.55 * Math.sign(umpireX) };
}

/** The umpire giving his answer, the bowler in front of him: till the next ball if it's no, or the celebrations if it's yes. */
function askingShot(scene) {
  const { cur, phase, phaseT } = scene;
  if (!cur?.appealed || cur.onField === null || cur.onField === undefined || scene.nets) return null;
  const after = phase === "after" || phase === "return";
  if (phase !== "decision" && !(after && (!cur.done?.rec.wicket || (phase === "after" && phaseT <= CUT.celebrating))))
    return null;
  const { umpireX } = bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(scene.inn.bowler?.p.bowl));
  const bowler = bowlerState(scene);
  // From the bowler's side, a little down the pitch: over his shoulder to the umpire's face.
  const side = Math.sign(bowler.x - umpireX) || 1;
  return { name: "asking", at: { x: (umpireX + bowler.x) / 2, z: (PITCH_LENGTH + 2.4 + bowler.z) / 2 }, way: 2.2 * side };
}

/** The crowd on the side the ball went, from out in front of them, all low in the frame under the banner (null where there's nobody to see close up). */
function fansShot(scene, ball) {
  if (scene.cur.fans === undefined) scene.cur.fans = fansNear(scene, ball);
  const { fans: fan } = scene.cur;
  return fan && { name: "fans", at: fan, way: Math.atan2(-fan.x, MID_PITCH - fan.z), up: fan.y + 2.6, high: fan.y + 2.4 };
}

let on = null;

/** The camera for this frame (render/poster/lens.js) with the name of its `shot`, or null to leave it to the usual ones. */
export function heroCamera(scene) {
  const shot = scene.cam === "auto" ? shotNow(scene) : null;
  if (!shot) return (on = null);
  // A new shot is a cut: the camera's set where that begins, and only drifts from there.
  if (on?.name !== shot.name || on.cur !== scene.cur)
    on = { ...FRAMED[shot.name], ...shot, cur: scene.cur, from: scene.now, last: scene.now };
  const k = 1 - Math.exp(-FOLLOW * clamp(scene.now - on.last, 0, 0.1));
  on.last = scene.now;
  on.at = { x: on.at.x + (shot.at.x - on.at.x) * k, z: on.at.z + (shot.at.z - on.at.z) * k };
  const t = scene.now - on.from;
  const way = on.way + on.drift * t;
  const dist = on.dist * (1 - 0.05 * Math.min(4, t));
  const eye = { x: on.at.x + Math.sin(way) * dist, y: on.high, z: on.at.z + Math.cos(way) * dist };
  return { ...lookFrom(eye, { x: on.at.x, y: on.up, z: on.at.z }, on.f), shot: on.name, blurred: on.name === "bowler" };
}
