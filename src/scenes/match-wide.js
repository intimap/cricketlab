import { activeWicketSide } from "./bowling-side.js";
import { bowlingGeometry, armOf } from "../sim/bowling-side.js";
import { COLORS, fillRect } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { clamp } from "../math.js";
import { CREASE, PITCH_LENGTH, MID_PITCH } from "../sim/geometry.js";
import { keeperSpot } from "../sim/field.js";
import { walkInSpot, DIVE_TIME } from "../sim/fielder-motion.js";
import { projectWide, projectWideThrow, viewFacing } from "../render/camera.js";
import { drawTinyFigure, fielderPose, drawBall, drawShadow, drawFigure, playerKit } from "../render/sprites.js";
import { wideViewNow } from "../render/camera.js";
import { drawSpeechBubble } from "../render/hud.js";
import { nonStrikerDepth, bowlerState, walkInShare, runnerSpot } from "./match-positions.js";
import { setShadowCast } from "../render/sprites.js";
import { shadowSlope } from "../render/lighting.js";
import { drawWideArt, drawWideBoard } from "./venue-view.js";
import { drawSideStumps } from "../render/side-stumps.js";
import { TEXT } from "../render/text-styles.js";
import { celebrating, flowing, idling, keeping, stridesOf } from "./figure-life.js";
import { fieldJog } from "./team-walk-out.js";

/** The wide view: the whole ground from the stands, with everyone on it as small figures. */

const WALK_OFF_TIME = 8;

/** The jointed figures' poses (render/rig/figure-poses.js) for the small figures' (render/tiny-figures.js). */
const CLOSE_POSE = {
  idle: "stand",
  run: "run",
  keeper: "keeper",
  batter: "stand",
  celebrate: "celebrate",
  wicket: "wicket",
  appeal: "appeal",
  throw: "throw",
  dive: "fieldDive",
  down: "down",
};
/** How long (s) a throw takes, and how long the hands stay up after taking the ball (sim/fielder-motion.js states). */
const THROW_TIME = 0.4;
const GATHER_TIME = 0.35;
/** How tall (px) a player has to be on screen, zoomed in, to be drawn as the close view's jointed figure. */
const JOINTED_FROM = 14;

/**
 * A player in the wide view: the small block figure, or once the camera's in close enough to see him
 * properly (render/camera.js, scenes/wide-director.js), the jointed one in his own kit.
 * opts.close names the jointed pose instead of CLOSE_POSE's, at opts.closePhase (0..1 through a move);
 * opts.keeper gives him pads and gloves; opts.side -1 dives to his left.
 */
function wideFigure(x, y, s, pose, cap, phase, opts = {}, kit = null) {
  const height = s * 11.6;
  const named = opts.close ?? CLOSE_POSE[pose];
  if (!kit || height < JOINTED_FROM || !named)
    return drawTinyFigure(x, y, s, pose === "wicket" ? "celebrate" : pose, cap, phase, opts);
  // Running across the screen he's drawn side-on, facing the way he's going.
  const h = opts.heading;
  const across = pose === "run" && !opts.bat && h && Math.abs(h.x) >= Math.abs(h.y) * 0.7;
  const doing = {
    kit,
    pose: across ? "sprint" : named,
    phase: opts.closePhase ?? phase,
    rest: opts.rest,
    tweak: opts.tweak,
    side: opts.side,
  };
  drawFigure(x, y, height, {
    ...(opts.flow ? opts.flow(doing) : doing),
    bat: opts.bat,
    umpire: opts.umpire,
    keeper: opts.keeper,
    lookAt: opts.lookAt,
    flip: across && h.x < 0,
  });
}

/** A fielder's jointed pose where it says more than his small figure's: a set crouch, a throw, a dive, a take. */
function closeMove(scene, f, pose, t, ball) {
  const since = t - f.stateAt;
  const keeper = f.role === "keeper";
  if (pose === "throw") return { close: "throw", closePhase: since / THROW_TIME, keeper };
  if (pose === "dive" || pose === "down") {
    // Facing the camera, his right is the screen's left: he dives the side the ball is.
    const side = projectWide(ball.pos.x, 0, ball.pos.z).x < projectWide(f.pos.x, 0, f.pos.z).x ? 1 : -1;
    return { close: pose === "dive" ? "fieldDive" : "down", closePhase: since / DIVE_TIME, side, keeper };
  }
  // Hands up for the ball as he takes it (a catch, a stop or the keeper's take), before anything else.
  if ((f.state === "hold" || f.state === "celebrate") && since < GATHER_TIME)
    return { close: "catch", closePhase: since / GATHER_TIME, keeper };
  if (pose === "celebrate") return { ...moving(celebrating(scene, f, since)), keeper };
  if (pose === "keeper" && keeper) return { ...moving(keeping(scene)), keeper };
  if (pose === "run") return { keeper };
  return { ...moving({ ...idling(scene, f.idx), pose: pose === "keeper" ? "ready" : "stand" }), keeper };
}
/** A pose with its clock (scenes/figure-life.js) as wideFigure takes it. */
const moving = ({ pose, phase, ...rest }) => ({ close: pose, closePhase: phase, ...rest });
const SLEDGE_TIME = 2.4;

/** A fielder's heading (sim/fielder-motion.js) as a direction on screen, from a metre ahead of him. */
function screenHeading(f) {
  if (f.heading == null) return null;
  const a = projectWide(f.pos.x, 0, f.pos.z);
  const b = projectWide(f.pos.x + Math.sin(f.heading), 0, f.pos.z + Math.cos(f.heading));
  return { x: b.x - a.x, y: b.y - a.y };
}

export function drawWide(scene) {
  drawWideArt(scene);
  // Under one sun the small figures' shadows lean its way (a streak each is cheap, so at any effects level);
  // under floodlights all round they stay round.
  const casts = scene.light.casts?.length ? scene.light.casts : (scene.baseLight?.hd?.casts ?? []);
  // The non-striker, umpire and bowler (and the sun) are where they are in the world, whoever is batting.
  const w = viewFacing();
  setShadowCast(casts.length === 1 ? shadowSlope(projectWide, 0, MID_PITCH, 1.8, 13, { ...casts[0], x: casts[0].x * w }) : null);
  const inn = scene.inn;
  drawWideBoard(scene);
  const cur = scene.cur;
  const live = cur?.play?.live;
  const cap = scene.kitBowl.cap;
  // Eyes on the ball in play, or on the striker waiting for it.
  const watched = live ? live.ball.pos : { x: -0.6, y: 1.2, z: CREASE };
  const lookAt = projectWide(watched.x, watched.y, watched.z);
  // Each side in its own kit (whites, or coloured for limited overs: render/skins.js).
  const field = { shirt: scene.kitBowl.shirt, pants: scene.kitBowl.pants, lookAt };
  const batting = { bat: true, shirt: scene.kitBat.shirt, pants: scene.kitBat.pants, lookAt };
  const nonStrikerX = bowlingGeometry(scene.spinner, activeWicketSide(scene), armOf(scene.inn.bowler?.p.bowl)).nonStrikerX * w;
  const sprites = [];
  const add = (x, y, z, draw) => {
    const p = projectWide(x, y, z);
    sprites.push({ y: p.y, draw: () => draw(p.x, p.y, p.s) });
  };

  // Umpires.
  const umpire = { ...scene.kitBowl, cap: "#f4f4f0" };
  add((activeWicketSide(scene) === "around" ? 1.2 : -1.2) * w, 0, PITCH_LENGTH + 2.4, (x, y, s) =>
    wideFigure(x, y, s, "idle", "#f4f4f0", scene.now, { umpire: true, rest: "front", lookAt }, umpire),
  );
  add(-26, 0, 1, (x, y, s) => wideFigure(x, y, s, "idle", "#f4f4f0", scene.now, { umpire: true, rest: "front", lookAt }, umpire));

  if (live && (scene.phase === "flight" || scene.phase === "after" || scene.phase === "return")) {
    for (const f of live.fielders) {
      const pose = fielderPose(f, live.t, scene.phase);
      const kit = playerKit(scene.kitBowl, f.player);
      // Which way he's running on screen, and his strides: about two a second, a touch quicker flat out.
      const heading = pose === "run" ? screenHeading(f) : null;
      const strides = stridesOf(scene, f, kit);
      const move = { ...closeMove(scene, f, pose, live.t, live.ball), flow: (one) => flowing(scene, f, one) };
      add(f.pos.x, 0, f.pos.z, (x, y, s) => wideFigure(x, y, s, pose, cap, strides, { ...field, heading, ...move }, kit));
    }
    for (const r of live.runners) {
      const out = cur?.done?.rec.wicket?.batter === r.bat;
      let pos = runnerSpot(scene, live, r, nonStrikerX);
      if (out && scene.walkOff) {
        // Off towards the pavilion.
        const k = clamp((scene.now - scene.walkOff.t0) / WALK_OFF_TIME);
        pos = { x: scene.walkOff.x + (-30 - scene.walkOff.x) * k, z: scene.walkOff.z + (75 - scene.walkOff.z) * k };
      }
      const moving = r.target !== null || (out && scene.walkOff !== null);
      const down = !out && (r.diving || live.t < (r.downUntil ?? 0));
      const phase = out && scene.walkOff ? scene.now * 1.4 : scene.now * 3.5;
      const kit = playerKit(scene.kitBat, inn.bat[r.bat]?.p);
      // Diving (or down after it), flat out along the pitch towards the crease he's making for.
      const dir = down ? diveDirection(pos, r.target ?? r.from) : null;
      add(pos.x, 0, pos.z, (x, y, s) =>
        down
          ? drawTinyFigure(x, y, s, "diveAlong", scene.kitBat.cap, 0, { ...batting, dir })
          : wideFigure(x, y, s, moving ? "run" : "batter", scene.kitBat.cap, phase + r.bat, batting, kit),
      );
    }
    const ball = live.ball;
    // Half the size it was (a 2 px square), growing a little zoomed in so it can still be followed.
    const ballR = 0.75 * Math.max(1, wideViewNow().zoom * 0.6);
    if (ball.throwing) {
      const th = ball.throwing;
      const { ground, ball: p } = projectWideThrow(th.from, th.to, clamp((live.t - th.t0) / (th.t1 - th.t0)), ball.pos.y);
      sprites.push({ y: ground.y, draw: () => drawShadow(ground.x, ground.y, ballR * 0.8) });
      sprites.push({ y: ground.y + 0.5, draw: () => drawBall(p.x, p.y - 1, ballR, 1, scene.ballKind) });
    } else if (!(ball.held >= 0)) {
      add(ball.pos.x, 0, ball.pos.z, (x, y) => drawShadow(x, y, ballR * 0.8));
      const p = projectWide(ball.pos.x, ball.pos.y, ball.pos.z);
      sprites.push({ y: p.y + ball.pos.y * 3 + 0.5, draw: () => drawBall(p.x, p.y - 1, ballR, 1, scene.ballKind) });
    }
  } else {
    // The fielding side jogging out at the start of an innings (scenes/team-walk-out.js), the batters not out yet.
    const jog = fieldJog(scene);
    const jogging = (spot, i, set) => {
      const at = jog(spot, i);
      add(at.x, 0, at.z, (x, y, s) =>
        at.running
          ? wideFigure(
              x,
              y,
              s,
              "run",
              cap,
              scene.now * 2.2 + i * 0.37,
              { ...field, heading: screenHeading({ pos: at, heading: at.heading }) },
              scene.kitBowl,
            )
          : set(x, y, s),
      );
    };
    const keeper = keeperSpot(scene.spinner);
    const keeperSet = (x, y, s) =>
      wideFigure(x, y, s, "keeper", cap, 0, { ...field, ...moving(keeping(scene)), keeper: true }, scene.kitBowl);
    if (jog) jogging(keeper, 0, keeperSet);
    else add(keeper.x, 0, keeper.z, keeperSet);
    const bowler = bowlerState(scene);
    const bowlerKit = playerKit(scene.kitBowl, inn.bowler?.p);
    const bowlerSet = (x, y, s) => wideFigure(x, y, s, bowler.pose, cap, bowler.phase, field, bowlerKit);
    if (jog) jogging({ x: bowler.x * w, z: bowler.z }, 1, bowlerSet);
    else add(bowler.x * w, 0, bowler.z, bowlerSet);
    const walk = walkInShare(scene);
    inn.placements.forEach((place, i) => {
      const at = walkInSpot(place.pos, walk);
      if (jog) {
        jogging(at, i + 2, (x, y, s) => wideFigure(x, y, s, "idle", cap, 0, field, scene.kitBowl));
        return;
      }
      add(at.x, 0, at.z, (x, y, s) => {
        const still = walk <= 0 || walk >= 1;
        const set = still && moving({ ...idling(scene, i), pose: walk >= 1 ? "ready" : "stand" });
        wideFigure(
          x,
          y,
          s,
          walk <= 0 ? "idle" : walk < 1 ? "run" : "keeper",
          cap,
          scene.now * 1.5 + i,
          { ...field, ...set },
          scene.kitBowl,
        );
        if (scene.phase === "fieldEdit") drawPlaceName(place, i === scene.dragIdx, x, y);
      });
    });
    if (!jog) {
      const striker = playerKit(scene.kitBat, inn.bat[inn.striker]?.p);
      const nonStriker = playerKit(scene.kitBat, inn.bat[inn.nonStriker]?.p);
      add(-0.6, 0, CREASE, (x, y, s) => wideFigure(x, y, s, "batter", scene.kitBat.cap, scene.now, batting, striker));
      add(nonStrikerX, 0, nonStrikerDepth(scene), (x, y, s) =>
        wideFigure(x, y, s, "batter", scene.kitBat.cap, scene.now, batting, nonStriker),
      );
    }
  }

  for (const bit of scene.particles) {
    if (bit.wide) add(bit.x, bit.y, bit.z, (x, y) => fillRect(x, y - bit.y * 3, 2, 1, "#f4e1b0"));
  }
  // Side on (a replay), the stumps are drawn live, so they can be seen broken.
  if (scene.side)
    for (const [i, z] of [0, PITCH_LENGTH].entries())
      add(0, 0, z, () => drawSideStumps(z, scene.side.broken[i], scene.ground?.stumps));
  // Back to front.
  sprites.sort((a, b) => a.y - b.y);
  for (const s of sprites) s.draw();
  drawWideLabels(scene);
  setShadowCast(null);
}

/** The words over the players with the ball in play: what's said, and who's in the thick of it. */
export function drawWideLabels(scene) {
  const live = scene.cur?.play?.live;
  if (!live) return;
  drawSledges(scene, live);
  drawChirp(scene, live);
  drawInvolved(live);
}

/** Placing the field: each place's name under its fielder, the one picked up in gold. */
export function drawPlaceNames(scene) {
  /** Where names already are: { x, y, half (its width) }. */
  const taken = [];
  const places = scene.inn.placements.map((place, i) => ({ place, i, p: projectWide(place.pos.x, 0, place.pos.z) }));
  // The one being dragged is always told.
  places.sort((a, b) => (b.i === scene.dragIdx) - (a.i === scene.dragIdx));
  for (const { place, i, p } of places) {
    const words = place.name.toUpperCase();
    const half = textWidth(words, 1, "field") / 2 + 2;
    // Clear of the others': under him, over him, or a line further off (a row of slips).
    const spot = [3, -20, 13, -30, 23].map((dy) => ({ x: p.x, y: p.y + dy, half }));
    const at = spot.find((s) => !taken.some((t) => Math.abs(t.y - s.y) < 9 && Math.abs(t.x - s.x) < t.half + s.half));
    if (!at) continue;
    taken.push(at);
    drawPlaceName(words, i === scene.dragIdx, at.x, at.y);
  }
}

function drawPlaceName(words, picked, x, y) {
  const color = picked ? COLORS.gold : COLORS.cream;
  drawText(words, x, y, { align: "center", color, shadow: COLORS.shade, font: "field" });
}

/** The way along the pitch, on screen, towards `end` from a batter at `pos`: a unit vector. */
function diveDirection(pos, end) {
  const a = projectWide(pos.x, 0, pos.z);
  const b = projectWide(pos.x, 0, pos.z + (end === 1 ? 2 : -2));
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
}

/** The fielder in the thick of it (going for it, holding it, throwing it) gets his name over his head. */
function drawInvolved(live) {
  const ball = live.ball;
  const idx = ball.throwing ? ball.throwing.fielder : ball.held >= 0 ? ball.held : live.plan?.fielder;
  const f = idx === undefined ? null : live.fielders[idx];
  if (!f || f.role === "bowler" || f.role === "keeper") return;
  const p = projectWide(f.pos.x, 0, f.pos.z);
  const name = f.player.name.split(" ").at(-1).toUpperCase();
  drawText(name, p.x, p.y - 16 * p.s - 10, { align: "center", ...TEXT.body, ...TEXT.overPlay, font: "field" });
}

/** How long the keeper's chirp at a beaten batter stays up (s). */
const CHIRP_TIME = 2.2;

/** Beaten the bat (scene.chirp): the keeper lets him know. Only on the wide view, where the fielders are. */
function drawChirp(scene, live) {
  const chirp = scene.chirp;
  if (!chirp || scene.now < chirp.t0 || scene.now - chirp.t0 > CHIRP_TIME) return;
  const keeper = live.fielders.find((f) => f.role === "keeper");
  if (!keeper) return;
  const p = projectWide(keeper.pos.x, 0, keeper.pos.z);
  drawSpeechBubble(chirp.text, p.x, p.y - 16 * p.s - 4);
}

/** Where a wicket's banner ends, with room for a bubble under it (px). */
const UNDER_BANNER = 172;

function drawSledges(scene, live) {
  // (In on the celebrations, their words would be over their faces.)
  if (scene.camera?.shot === "celebrating") return;
  for (const sl of scene.sledges) {
    const age = scene.now - sl.t0;
    if (age < 0 || age > SLEDGE_TIME) continue;
    const f = live.fielders[sl.fielder];
    if (!f) continue;
    const p = projectWide(f.pos.x, 0, f.pos.z);
    // Down on the field with them, only what's in the picture, and under the wicket's banner.
    const close = scene.camera && !scene.replaying;
    if (close && (p.s <= 0 || p.x < 20 || p.x > 620)) continue;
    drawSpeechBubble(sl.text, p.x, Math.max(p.y - 16 * p.s - 4, close ? UNDER_BANNER : 0));
  }
}
