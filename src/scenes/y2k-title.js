import { WIDTH, HEIGHT, ctx, fillRect, layUnder } from "../engine/screen.js";
import { sampleGameBatterMotion } from "../render/batter/batter-motion-all.js";
import { UNITS_PER_METRE } from "../render/batter/batter-skeleton.js";
import { GROUNDS } from "../render/grounds.js";
import { figureJoints } from "../render/figures.js";
import { playerKit } from "../render/kit.js";
import { kitsFor } from "../render/match-kits.js";
import { lookFrom } from "../render/poster/lens.js";
import { addFigure } from "../render/poster/poster-figure.js";
import { addStumps } from "../render/poster/poster-props.js";
import { teamKit } from "../render/skins.js";
import { playerRating } from "../sim/ratings.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { STRIKER_X } from "./batter-pose.js";
import { squad } from "./menu-teams.js";
import { addBatting, standing } from "./poster-people.js";
import { pressFor, viewFor } from "./poster-press.js";

/**
 * What's behind the menus in the Y2K look: your side's opener on the chosen ground, playing his strokes over and
 * over while the camera swings round him, drawn afresh every frame as a console's title screen was, with the
 * rings and ticks of its menus over the top.
 */

/** The strokes he goes through: each from `from` to `to` s round contact, held a moment at the end. */
const STROKES = [
  { clip: "loftedStraightDrive", from: -0.7, to: 0.5 },
  { clip: "pull", from: -0.7, to: 0.5 },
  { clip: "coverDrive", from: -0.7, to: 0.5 },
];
const EACH = 3.4;
/** The camera: how far off (m), how high, how far it swings either side of the bowler's end (rad) and how fast. */
const ORBIT = { away: 4.6, high: 1.25, swing: 0.75, rate: 0.28 };
/** He stands this far right of the middle (px), clear of the choices. */
const TO_THE_RIGHT = 160;

export function drawY2kBackdrop(game, wash) {
  const { cfg } = game.menu;
  const map = (GROUNDS[cfg.ground] ?? GROUNDS.parklands).venue;
  const poster = map && pressFor(map);
  if (!poster) return false;
  const now = performance.now() / 1000;
  const { people } = poster;
  people.clear();
  poster.casting = null;
  addStumps(people, 0, false);
  addStumps(people, PITCH_LENGTH, false);
  const team = squad(cfg.team);
  const kit = playerKit(teamKit(team, true), team.players[0]);
  const { clip, from, to } = STROKES[Math.floor(now / EACH) % STROKES.length];
  const pose = sampleGameBatterMotion(clip, Math.min(to, from + (now % EACH) * 0.8));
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
  layUnder(poster.drawMoving({ ...view, rows: HEIGHT, shade: { centre: { x: 0, z: CREASE }, half: 9 } }));
  if (wash) fillRect(0, 0, WIDTH, HEIGHT, `rgba(4,10,36,${wash})`);
  else drawRings(now, camera.cx, camera.cy);
  drawTicks(now);
  return true;
}

/** A side's best player: who stands for it on the teams page. */
export const starOf = (team) => team.players.reduce((best, p) => (playerRating(p) > playerRating(best) ? p : best));

/** How far each stands from the middle (m), and the way he's turned towards the other (degrees). */
const APART = 0.33;
const TURNED = 24;

/** Behind the teams page: the two sides' best players side by side on the pitch, in the kits they'd wear. */
export function drawY2kFaceOff(game, sides) {
  const { cfg } = game.menu;
  const map = (GROUNDS[cfg.ground] ?? GROUNDS.parklands).venue;
  const poster = map && pressFor(map);
  if (!poster) return;
  const now = performance.now() / 1000;
  const { people } = poster;
  people.clear();
  poster.casting = null;
  const kits = kitsFor(cfg, ...sides);
  sides.forEach((team, i) => {
    const way = i ? 1 : -1;
    const kit = playerKit(kits[team.abbr], starOf(team));
    // From the bowler's end the world's x runs the other way: the player's own side is on the left.
    const joints = standing(
      figureJoints({ kit, pose: "stand", rest: i ? "hips" : "sides", phase: now + i * 1.7 }, 180 + way * TURNED),
      -way * APART,
      CREASE,
    );
    addFigure(people, { joints, kit, headwear: "cap", face: true });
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
    for (let x = 4; x < WIDTH; x += 8) fillRect(x, edge - up * (x % 40 === 4 ? 4 : 2), 1, x % 40 === 4 ? 4 : 2, "#56669a");
    fillRect(((now * 90 * up + 9000) % (WIDTH + 60)) - 60, edge, 60, 1, "#ff7a10");
  }
}
