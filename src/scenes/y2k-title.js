import { bleed, span } from "../engine/bleed.js";
import { WIDTH, HEIGHT, ctx, fillRect, layUnder } from "../engine/screen.js";
import { BATTER_CLIPS, sampleGameBatterMotion } from "../render/batter/batter-motion-all.js";
import { UNITS_PER_METRE } from "../render/batter/batter-skeleton.js";
import { groundFor } from "../render/grounds.js";
import { figureJoints } from "../render/figures.js";
import { playerKit } from "../render/kit.js";
import { kitsFor } from "../render/match-kits.js";
import { lookFrom } from "../render/poster/lens.js";
import { addFigure } from "../render/poster/poster-figure.js";
import { addBall, addStumps } from "../render/poster/poster-props.js";
import { eased } from "../render/rig/figure-blend.js";
import { teamKit } from "../render/skins.js";
import { striding } from "../render/walk-out-poses.js";
import { playerRating } from "../sim/ratings.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { RIG_BLEND_OUT, strokeTimeline } from "./batter-blend.js";
import { STRIKER_X, waitingPose } from "./batter-pose.js";
import { squad } from "./menu-teams.js";
import { addBatting, standing } from "./poster-people.js";
import { pressFor, viewFor } from "./poster-press.js";

/**
 * What's behind the menus in the Y2K look: your side's opener on the chosen ground, playing his strokes over and
 * over while the camera swings round him, drawn afresh every frame as a console's title screen was, with the
 * rings and ticks of its menus over the top.
 */

/** The strokes he goes through, where the ball comes to him and which way it goes off the bat (m/s: right, up, forward). */
const STROKES = [
  { clip: "loftedStraightDrive", off: [-1, 13, 20] },
  { clip: "coverDrive", off: [12, 1.5, 20] },
  { clip: "pull", off: [-24, 6, 4] },
  { clip: "squareDrive", off: [22, 1.5, 7] },
];
/** One every so often (s), met this long after he takes guard for it, the swing begun this long before that. */
const EACH = 3.5;
const MET = 1.4;
const SWING = 0.55;
/** The ball on its way to him (m/s), and its seconds in the air after he's hit it. */
const PACE = 26;
const GONE = 1.1;
/** The camera: how far off (m), how high, how far it swings either side of the bowler's end (rad) and how fast. */
const ORBIT = { away: 4.6, high: 1.25, swing: 0.75, rate: 0.28 };
/** He stands this far right of the middle (px), clear of the choices. */
const TO_THE_RIGHT = 160;

export function drawY2kBackdrop(game, wash) {
  const { cfg } = game.menu;
  const map = groundFor(cfg).venue;
  const poster = map && pressFor(map);
  if (!poster) return false;
  const now = performance.now() / 1000;
  const { people } = poster;
  people.clear();
  poster.casting = null;
  addStumps(people, 0, false);
  addStumps(people, PITCH_LENGTH, false);
  const team = squad(cfg.team, cfg);
  const kit = playerKit(teamKit(team, true), team.players[0]);
  const stroke = STROKES[Math.floor(now / EACH) % STROKES.length];
  const t = (now % EACH) - MET;
  const pose = strokeAt(stroke.clip, t, now);
  addBatting(people, { pose, kit, place: { x: STRIKER_X, z: CREASE, size: kit.height / 1.82 / UNITS_PER_METRE } }, 1);
  const a = Math.sin(now * ORBIT.rate) * ORBIT.swing;
  const eye = { x: STRIKER_X + Math.sin(a) * ORBIT.away, y: ORBIT.high, z: CREASE + Math.cos(a) * ORBIT.away };
  const camera = { ...lookFrom(eye, { x: STRIKER_X, y: 1.05, z: CREASE }), cx: WIDTH / 2 + TO_THE_RIGHT, cy: 205 };
  const view = {
    ...viewFor(map, { time: cfg.light, pitch: cfg.pitch }),
    way: -1,
    turned: true,
    camera,
    above: false,
    near: true,
  };
  const ball = ballAt(stroke.off, t);
  if (ball) addBall(people, ball, camera);
  layUnder(poster.drawMoving({ ...view, rows: HEIGHT, shade: { centre: { x: 0, z: CREASE }, half: 9 } }));
  if (wash) fillRect(0, 0, WIDTH, HEIGHT, `rgba(4,10,36,${wash})`);
  else drawRings(now, camera.cx, camera.cy);
  drawTicks(now);
  return true;
}

/** Him `t` s from the ball: waiting in his stance, through the stroke and its finish, and back to wait for the next. */
function strokeAt(clip, t, now) {
  const { end } = BATTER_CLIPS[clip];
  const calm = Math.min(1, Math.max(0, (-SWING - t) / 0.3, (t - end - RIG_BLEND_OUT) / 0.3));
  if (t < -SWING || t > end + RIG_BLEND_OUT) return waitingPose(now, calm);
  return strokeTimeline(clip, t, SWING, waitingPose(now, 0), (rel) =>
    sampleGameBatterMotion(clip, rel, { windowBeforeContact: SWING }),
  );
}

/** The ball `t` s from meeting the bat, coming down the pitch or on its way off it as `off`; null when it's out of sight. */
function ballAt([across, up, forward], t) {
  if (t > GONE || t < -0.6) return null;
  const from = { x: 0.12, y: 0.55, z: CREASE + 0.75 };
  // (On a good length: it pitches a few metres in front of him.)
  if (t < 0) return { x: from.x, y: 0.04 + Math.abs(0.51 + t * 3.2) * (t < -0.16 ? 1.6 : 1), z: from.z - PACE * t };
  return { x: from.x + across * t, y: from.y + up * t - 4.9 * t * t * 0.8, z: from.z + forward * t };
}

/** A side's best player: who stands for it on the teams page. */
export const starOf = (team) => team.players.reduce((best, p) => (playerRating(p) > playerRating(best) ? p : best));

/** How far each stands from the middle (m), and the way he's turned towards the other (degrees). */
const APART = 0.33;
const TURNED = 24;
/** A new side's player walks in from this far out (m) over this long (s). */
const WALK_ON = { from: 1.5, time: 0.75 };
/** How they stand about, a few seconds each. */
const RESTS = ["sides", "hips", "front"];
const REST = 5;
/** Who's up on each side and since when. */
const up = [null, null];

/** Which way he's facing, where he is and what he's doing, for side `i`'s player. */
function posing(i, name, kit, now) {
  if (up[i]?.name !== name || now - up[i].seen > 1) up[i] = { name, since: now, seen: now };
  up[i].seen = now;
  const t = now - up[i].since;
  const left = 1 - Math.min(1, t / WALK_ON.time);
  if (left > 0) {
    const out = WALK_ON.from * left * (0.35 + 0.65 * left);
    return { out, turned: 90 - (90 - TURNED) * (1 - left) ** 3, look: { ...striding(kit, 2, t), kit } };
  }
  const rest = RESTS[(Math.floor((now + i * 2.5) / REST) + i) % RESTS.length];
  return { out: 0, turned: TURNED, look: { kit, pose: "stand", rest, phase: now + i * 1.7 } };
}

/** Behind the teams page: the two sides' best players side by side on the pitch, in the kits they'd wear. */
export function drawY2kFaceOff(game, sides) {
  const { cfg } = game.menu;
  const map = groundFor(cfg).venue;
  const poster = map && pressFor(map);
  if (!poster) return;
  const now = performance.now() / 1000;
  const { people } = poster;
  people.clear();
  poster.casting = null;
  const kits = kitsFor(cfg, ...sides);
  sides.forEach((team, i) => {
    const way = i ? 1 : -1;
    const star = starOf(team);
    const kit = playerKit(kits[team.abbr], star);
    const { out, turned, look } = posing(i, star.name, kit, now);
    // From the bowler's end the world's x runs the other way: the player's own side is on the left.
    const joints = standing(
      figureJoints({ ...look, ...eased(`faceoff${i}`, now, look) }, 180 + way * turned),
      -way * (APART + out),
      CREASE,
    );
    addFigure(people, { joints, kit, headwear: "cap", face: true, mood: "proud" });
  });
  const drift = Math.sin(now * 0.4) * 0.3;
  const eye = { x: drift, y: 1.15, z: CREASE + 5.6 };
  const camera = { ...lookFrom(eye, { x: 0, y: 0.92, z: CREASE }), cx: WIDTH / 2, cy: 208 };
  const view = {
    ...viewFor(map, { time: cfg.light, pitch: cfg.pitch }),
    way: -1,
    turned: true,
    camera,
    above: false,
    near: true,
  };
  layUnder(poster.drawMoving({ ...view, rows: HEIGHT, shade: { centre: { x: 0, z: CREASE }, half: 9 } }));
  drawTicks(now);
}

/** Broken rings turning round him, as if he were being scanned. */
function drawRings(now, x, y) {
  ctx.save();
  ctx.lineWidth = 2;
  for (const [r, parts, speed, color] of [
    [128, 3, 0.3, "rgba(230,238,255,0.55)"],
    [136, 24, -0.12, "rgba(95,224,255,0.6)"],
    [146, 2, -0.5, "rgba(255,122,16,0.85)"],
  ]) {
    ctx.strokeStyle = color;
    for (let i = 0; i < parts; i++) {
      const a = now * speed + (i / parts) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x, y, r, a, a + (Math.PI * (parts > 3 ? 0.9 : 0.5)) / parts);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A strip along the top and foot of the page, with a ruler's ticks and a light running along it. */
function drawTicks(now) {
  for (const [y, up] of [
    [0, 1],
    [HEIGHT - 20, -1],
  ]) {
    fillRect(0, y, WIDTH, up > 0 ? 8 : 20, "rgba(4,10,36,0.8)");
    const edge = up > 0 ? 8 : HEIGHT - 21;
    fillRect(0, edge, WIDTH, 1, "#9fb4d8");
    for (let x = 4 - Math.ceil(bleed / 40) * 40; x < WIDTH + bleed; x += 8)
      fillRect(x, edge - up * (Math.abs(x - 4) % 40 === 0 ? 4 : 2), 1, Math.abs(x - 4) % 40 === 0 ? 4 : 2, "#56669a");
    fillRect(((now * 90 * up + 9000) % (span().w + 60)) - 60 - bleed, edge, 60, 1, "#ff7a10");
  }
}
