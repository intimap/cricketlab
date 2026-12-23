// Today's look: the game's own drawing of the close view (its ground picture, figures, stumps and ball), and
// its layers handed over separately for the lit renderer: each figure's sprite with how far away he is.
import { initScreen, ctx, WIDTH } from "../../src/engine/screen.js";
import { GROUNDS } from "../../src/render/grounds.js";
import { venueGround, venuePicture } from "../../src/render/venue/venue-build.js";
import { lookFor, gradeFrame, shadowSlope } from "../../src/render/lighting.js";
import { LIGHTS } from "../../src/render/light.js";
import { Pitch, PITCH_TYPES } from "../../src/sim/conditions.js";
import { projectClose, closePixelsPerMetre, closeGroundY, CLOSE_Y_OFFSET } from "../../src/render/camera.js";
import { drawBatter, drawFigure, drawBall, drawShadow, setFigureLight } from "../../src/render/sprites.js";
import { drawBowlerRig } from "../../src/render/bowler/bowler-draw.js";
import { drawNearStumps } from "../../src/render/near-stumps.js";
import { drawBallTrail } from "../../src/render/ball-trail.js";
import { beginShadows, takeSilhouette, castSilhouette, endShadows } from "../../src/engine/silhouette.js";
import { ballAt, CONTACT } from "./play.js";

export const W = WIDTH;
/** The rows above the scoreboard: all the lab shows. */
export const H = 320;

let ground, pitch, images;
export async function initToday() {
  initScreen(Object.assign(document.createElement("div"), { hidden: true }));
  const img = new Image();
  img.src = new URL("../../assets/close/clouds.png", import.meta.url).href;
  await img.decode();
  images = { "close/clouds": img };
  ground = GROUNDS.parklands.venue ? GROUNDS.parklands : GROUNDS.parklandsNew;
  pitch = new Pitch(PITCH_TYPES[Object.keys(PITCH_TYPES).find((k) => k !== "green")]);
}

/** The game's four times, picked by the slider. */
const NAMES = ["midday", "afternoon", "evening", "night"];
export const timeName = (time) => NAMES[time < 0.2 ? 0 : time < 0.5 ? 1 : time < 0.85 ? 2 : 3];
const looks = new Map();
function lookOf(name) {
  if (!looks.has(name)) looks.set(name, lookFor(LIGHTS[name], "full"));
  return looks.get(name);
}

/** The ground's picture as the renderer keeps it: colour, depth, which way each pixel faces, layer, flags. */
export const groundLayers = () => venuePicture(ground.venue, ground, pitch, "close", 0, "white");

/** What stands in the close view, far to near: { z, x, height, draw }. */
function sprites(state, { shadows = true } = {}) {
  const [striker, bowler, umpire, non] = state.figures;
  const watched = state.inHand ? null : state.ball;
  const lookAt = watched ? projectClose(watched.x, watched.y, watched.z) : null;
  const list = [];
  const standing = (f, opts) => {
    const p = projectClose(f.x, 0, f.z);
    const ppm = closePixelsPerMetre(f.z);
    list.push({
      z: f.z,
      x: f.x,
      feet: p,
      height: f.kit.height,
      tall: f.kit.height * ppm,
      draw: () => drawFigure(p.x, p.y, f.kit.height * ppm, { kit: f.kit, pose: "stand", phase: 0, lookAt, ...opts }),
    });
  };
  standing(umpire, { umpire: true });
  standing(non, { bat: true });
  const root = projectClose(bowler.x, 0, bowler.z);
  const ppm = Math.min(closePixelsPerMetre(bowler.z), 52);
  list.push({
    z: bowler.z,
    x: bowler.x,
    feet: root,
    height: bowler.kit.height,
    tall: bowler.kit.height * ppm,
    draw: () =>
      drawBowlerRig(
        state.close.bowler,
        bowler.kit,
        { root, ppm, line: state.close.runLine, sx: 1, away: 1, mirror: 1 },
        { ball: state.inHand ? "#f4f4ee" : null },
      ),
  });
  const y = closeGroundY(striker.z) + 2;
  const scale = striker.kit.height / 1.82;
  list.push({
    z: striker.z,
    x: striker.x,
    feet: { x: 300, y },
    height: striker.kit.height,
    tall: 92 * scale,
    striker: true,
    draw: () => drawBatter(300, y, scale, state.close.pose, striker.kit, 0, false, shadows ? "all" : "body"),
  });
  list.push({ z: 0.02, x: 0, feet: projectClose(0, 0, 0), height: 0.71, tall: 60, draw: () => drawNearStumps(0, ground.stumps) });
  return list.sort((a, b) => b.z - a.z);
}

const trail = (state) => {
  const out = [];
  for (let i = 8; i >= 0; i--) {
    const at = ballAt(state.t - i * 0.012);
    if (at) out.push(at);
  }
  return out;
};

/** The ball's place on screen, or null when it's in his hand or out of this shot. */
function ballOnScreen(state) {
  const b = state.ball;
  if (state.inHand || b.z < 0) return null;
  const p = projectClose(b.x, b.y, b.z);
  return { p, g: projectClose(b.x, 0, b.z), r: Math.max(1.5, 0.036 * 880 * p.s), z: b.z };
}

export function drawToday(state, time, out) {
  const look = lookOf(timeName(time));
  const art = venueGround(ground, images, pitch, look, { ballKind: "white" });
  ctx.clearRect(0, 0, WIDTH, 360);
  ctx.drawImage(art.closeFor(0), 0, CLOSE_Y_OFFSET, WIDTH, 360);
  const list = sprites(state);
  const casts = look.casts ?? look.hd?.casts ?? [];
  setFigureLight(casts.length === 1 && casts[0].x < 0 ? 1 : -1);
  if (casts.length) {
    beginShadows();
    list.forEach((s, slot) => {
      const h = s.tall;
      const box = takeSilhouette(s.draw, { x: s.feet.x - h * 0.8, y: s.feet.y - h * 1.12, w: h * 1.6, h: h * 1.2 }, slot);
      for (const cast of casts) {
        const { gx, gy } = shadowSlope(projectClose, s.x, s.z, s.height, h, cast);
        castSilhouette(box, s.feet.x, s.feet.y, gx, gy);
      }
    });
    endShadows(Math.max(...casts.map((c) => c.alpha)));
  }
  const ball = ballOnScreen(state);
  const drawTheBall = () => {
    drawShadow(ball.g.x, ball.g.y, ball.r);
    if (state.t < CONTACT)
      drawBallTrail(
        trail(state).map((b) => ({ ...projectClose(b.x, b.y, b.z), r: ball.r })),
        false,
      );
    drawBall(ball.p.x, ball.p.y, ball.r, 1, "white");
  };
  let done = !ball;
  for (const s of list) {
    if (!done && ball.z > s.z) {
      drawTheBall();
      done = true;
    }
    s.draw();
  }
  if (!done) drawTheBall();
  gradeFrame(ctx, look);
  out.drawImage(ctx.canvas, 0, 0, WIDTH, H, 0, 0, WIDTH, H);
}

const layer = () => Object.assign(document.createElement("canvas"), { width: W, height: H });
let colour, away, one;
/**
 * The players, stumps and ball alone on clear canvases: their colours, and which of `owners` each pixel
 * belongs to (red, 24 a step; green, the ball), with where each stands and how he's scaled on screen.
 */
export function figureLayers(state) {
  colour ??= layer().getContext("2d");
  away ??= layer().getContext("2d");
  one ??= layer().getContext("2d");
  colour.clearRect(0, 0, W, H);
  away.clearRect(0, 0, W, H);
  const owners = [];
  const stamp = (s, isBall = false) => {
    const { draw } = s;
    owners.push({ x: s.x, z: s.z, feetX: s.feet.x, feetY: s.feet.y, ppm: s.tall / s.height, tall: s.height, isBall });
    ctx.clearRect(0, 0, WIDTH, 360);
    draw();
    colour.drawImage(ctx.canvas, 0, 0);
    one.globalCompositeOperation = "copy";
    one.drawImage(ctx.canvas, 0, 0);
    one.globalCompositeOperation = "source-in";
    one.fillStyle = `rgb(${owners.length * 24},${isBall ? 255 : 0},0)`;
    one.fillRect(0, 0, W, H);
    away.drawImage(one.canvas, 0, 0);
  };
  const ball = ballOnScreen(state);
  const drawIt = () => {
    const ppm = ball.r / 0.036;
    const draw = () => drawBall(ball.p.x, ball.p.y, ball.r, 1, "white");
    stamp(
      { draw, x: state.ball.x, z: ball.z, feet: { x: ball.p.x, y: ball.p.y + state.ball.y * ppm }, tall: ppm, height: 1 },
      true,
    );
  };
  let done = !ball;
  for (const s of sprites(state, { shadows: false })) {
    if (!done && ball.z > s.z) {
      drawIt();
      done = true;
    }
    stamp(s);
  }
  if (!done) drawIt();
  return { colour: colour.canvas, away: away.canvas, owners };
}
