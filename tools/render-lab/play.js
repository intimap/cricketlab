// The one delivery every renderer draws: a quick's full ball driven through the covers. Everybody is the
// game's own skeleton (joints in world metres: x to the off side, z up the pitch), at any time `t` from release.
import { bowlerAction, actionTimes } from "../../src/render/bowler/bowler-action.js";
import { bowlerSkeleton } from "../../src/render/bowler/bowler-skeleton.js";
import { figureSkeleton } from "../../src/render/rig/figure-poses.js";
import { bodyFor } from "../../src/render/rig/body.js";
import { sampleGameBatterMotion } from "../../src/render/batter/batter-motion-all.js";
import { solveBatterSkeleton, UNITS_PER_METRE } from "../../src/render/batter/batter-skeleton.js";
import { batterFigure } from "../../src/render/batter/batter-figure.js";
import { batMesh } from "../../src/render/batter/bat-mesh.js";
import { bowlingGeometry } from "../../src/sim/bowling-side.js";
import { simulateFlight, releaseFor, crossingAtZ, sampleAtTime } from "../../src/sim/bowled-flight.js";
import { stepBall } from "../../src/sim/ball-roll.js";
import { teamKit } from "../../src/render/skins.js";
import { playerKit } from "../../src/render/kit.js";
import { australia, england } from "../../src/sim/teams.js";
import { clamp } from "../../src/math.js";

const lane = bowlingGeometry(false, "over", 1);
const RUNUP = 2.4;
export const START = -RUNUP - 0.3;
export const STRIKER = { x: -0.14, z: 1.22 };
const CLIP = "coverDrive";
const runTime = RUNUP + actionTimes("fast").takeoff;

const bat = australia();
const bowl = england();
export const kits = {
  striker: playerKit(teamKit(bat, true), bat.players[0]),
  nonStriker: playerKit(teamKit(bat, true), bat.players[1]),
  bowler: playerKit(
    teamKit(bowl, true),
    bowl.players.find((p) => p.bowl?.style === "fast"),
  ),
  field: playerKit(teamKit(bowl, true), bowl.players[2]),
};
for (const k of [kits.striker, kits.nonStriker]) k.hand = "right";

/** The striker's pose `s` seconds from contact, his solved skeleton, and its bat in the world. */
function strikerAt(s) {
  const pose = { ...sampleGameBatterMotion(CLIP, s), build: kits.striker.build };
  const sk = solveBatterSkeleton(pose);
  const mesh = batMesh(sk);
  // The rig's x is the off side as it is; the shared figure's is his right, so it's turned back in place().
  const out = (p) => ({ x: STRIKER.x + p.x / UNITS_PER_METRE, y: p.y / UNITS_PER_METRE, z: STRIKER.z + p.z / UNITS_PER_METRE });
  return {
    pose,
    joints: batterFigure(sk),
    bat: { faces: mesh.faces.map((f) => ({ kind: f.kind, points: f.points.map(out) })), grip: mesh.grip.map(out) },
    middle: out({
      x: sk.topHand.x + sk.batDir.x * 28,
      y: sk.topHand.y + sk.batDir.y * 28,
      z: sk.topHand.z + sk.batDir.z * 28,
    }),
  };
}

// The ball: bowled so it passes the middle of the bat, wherever the stroke's contact puts it.
const MOVE = { swing: 3.4, late: 0.3, bounce: 0.52, paceKept: 0.91 };
const SPEED = 38.6;
const meet = strikerAt(0).middle;
const hand = { x: lane.releaseX, y: 2.18, z: 18.7 };
let line = meet.x;
let length = 5.5;
let flight;
for (let i = 0; i < 14; i++) {
  flight = simulateFlight(releaseFor(hand, SPEED, line, length, MOVE), MOVE);
  const at = crossingAtZ(flight.samples, meet.z);
  line += (meet.x - at.x) * 0.8;
  // Pitched shorter, it's higher when it gets there.
  length = clamp(length + (meet.y - at.y) * 4, 2.4, 8);
}
export const CONTACT = crossingAtZ(flight.samples, meet.z).t;

const hit = [];
{
  const bearing = (47 * Math.PI) / 180;
  const v = 31;
  const b = {
    pos: { ...meet },
    vel: { x: Math.sin(bearing) * v, y: 2.6, z: Math.cos(bearing) * v },
    spin: -25,
    side: 14,
    bounced: false,
  };
  for (let i = 0; i < 480; i++) {
    hit.push({ ...b.pos });
    stepBall(b, 1 / 120, 0.95);
  }
}
export const END = CONTACT + 3;

/** Where the ball is: in his hand (null), in the air, off the bat. */
export function ballAt(t) {
  if (t < 0) return null;
  if (t < CONTACT) return sampleAtTime(flight.samples, t);
  const i = clamp((t - CONTACT) * 120, 0, hit.length - 1.01);
  const a = hit[Math.floor(i)];
  const b = hit[Math.floor(i) + 1];
  const k = i % 1;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
}

/** The shared figure's joints put in the world at (x, z): its +x is his own right, the world's off side reversed. */
function place(s, x, z) {
  const out = {};
  for (const [name, p] of Object.entries(s)) {
    if (!p || typeof p !== "object" || !("y" in p)) continue;
    out[name] = DIRECTIONS.has(name) ? { x: -p.x, y: p.y, z: p.z } : { x: x - p.x, y: p.y, z: z + p.z };
  }
  return out;
}
const DIRECTIONS = new Set(["up", "chestUp", "neckUp", "headUp", "headFacing", "across", "facing", "hipFacing", "bat"]);

/** The rest of the field (only the free cameras see most of them): where each stands. */
const FIELD = [
  { x: 0.35, z: -13, pose: "keeper", role: "keeper" },
  { x: 2.3, z: -14, pose: "ready" },
  { x: 4.2, z: -13.4, pose: "ready" },
  { x: 23, z: 1, pose: "ready" },
  { x: 24.5, z: 17, pose: "ready", chases: true },
  { x: 9, z: 36, pose: "ready" },
  { x: -10, z: 35, pose: "ready" },
  { x: -25, z: 13, pose: "ready" },
  { x: -22, z: -22, pose: "ready" },
];
const faceTo = (x, z, tx, tz) => (Math.atan2(-(tx - x), -(tz - z)) * 180) / Math.PI;

function fielder(f, t) {
  const kit = kits.field;
  const body = bodyFor(kit.height, kit.build);
  let { x, z, pose } = f;
  let phase = 0;
  let facing = faceTo(x, z, STRIKER.x, STRIKER.z);
  const since = t - CONTACT - 0.25;
  if (f.chases && since > 0) {
    // Cover goes to his left and it beats him, then he chases it.
    const b = ballAt(t);
    const to = since < 0.55 ? { x: 21.6, z: 21.4 } : { x: b.x, z: b.z };
    const at = f.at ?? { x, z };
    const step = (since - (f.last ?? 0)) * 6.6;
    if (step < 0 || f.last === undefined) {
      f.at = { x, z };
    } else {
      const d = Math.hypot(to.x - at.x, to.z - at.z) || 1;
      f.at = { x: at.x + ((to.x - at.x) / d) * Math.min(step, d), z: at.z + ((to.z - at.z) / d) * Math.min(step, d) };
    }
    f.last = since;
    x = f.at.x;
    z = f.at.z;
    pose = "sprint";
    phase = since * 2.4;
    facing = faceTo(x, z, to.x, to.z);
  } else {
    f.at = undefined;
    f.last = undefined;
  }
  return {
    role: f.role ?? "fielder",
    x,
    z,
    kit,
    joints: place(figureSkeleton(pose, phase, body, facing), x, z),
    headwear: "cap",
  };
}

/** Everything at time t: { figures, ball, bat, close (what the game's close view is drawn from) }. */
export function stateAt(t) {
  const strikerNow = strikerAt(t - CONTACT);
  const tr = t;
  const k = clamp((tr + RUNUP) / RUNUP);
  const runLine = tr >= actionTimes("fast").takeoff ? lane.bodyX : lane.startX + (lane.bodyX - lane.startX) * k * k * (3 - 2 * k);
  const action = bowlerAction("fast", tr, runTime);
  const bowler = bowlerSkeleton(action, kits.bowler.height, kits.bowler.build);
  const stand = (kit, x, z, opts) => ({
    ...opts,
    x,
    z,
    kit,
    joints: place(figureSkeleton("stand", 0, bodyFor(kit.height, kit.build), 0), x, z),
  });
  const umpireKit = { ...kits.field, shirt: "#f4f4f0", pants: "#2a2d36", cap: "#f4f4f0", cap2: "#f4f4f0" };
  const ball = ballAt(t);
  const figures = [
    {
      role: "striker",
      x: STRIKER.x,
      z: STRIKER.z,
      kit: kits.striker,
      joints: place(strikerNow.joints, STRIKER.x, STRIKER.z),
      headwear: "helmet",
      batter: true,
    },
    {
      role: "bowler",
      x: runLine - action.pelvis.x,
      z: action.pelvis.z,
      kit: kits.bowler,
      joints: place(bowler, runLine, 0),
      headwear: "bare",
    },
    stand(umpireKit, lane.umpireX, 22.6, { role: "umpire", headwear: "hat" }),
    stand(kits.nonStriker, lane.nonStrikerX, 19.1, { role: "nonStriker", headwear: "helmet", batter: true, carries: true }),
    ...FIELD.map((f) => fielder(f, t)),
  ];
  return {
    t,
    figures,
    ball: ball ?? { ...figures[1].joints.fingersR },
    inHand: !ball,
    bat: strikerNow.bat,
    close: { pose: strikerNow.pose, bowler, runLine, action },
  };
}
