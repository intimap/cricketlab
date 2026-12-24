import { drawLengthZone } from "../render/length-zone.js";
import { drawMatchBroadcast } from "../render/match-broadcast.js";
import { WIDTH, HEIGHT, COLORS, ctx, fillRect, drawLine, underlaid } from "../engine/screen.js";
import { clamp } from "../math.js";
import { BALL_RADIUS, PITCH_LENGTH, MID_PITCH } from "../sim/geometry.js";
import { deliveryName, SPIN_EFFORT_NAMES } from "../sim/delivery.js";
import { keeperSpot } from "../sim/field.js";
import { walkInSpot } from "../sim/fielder-motion.js";
import {
  CLOSE_Y_OFFSET,
  projectClose,
  closePixelsPerMetre,
  closeDepth,
  setCloseEnd,
  setCloseLens,
  closeFromBowlerEnd,
  setFacing,
  viewFacing,
  borrowWideCamera,
} from "../render/camera.js";
import { drawFigure, drawBall, drawShadow, setShadowStretch, setShadowCast } from "../render/sprites.js";
import { drawBooth, boothShowing } from "../render/booth.js";
import { drawBallTrail, drawPitchReticle } from "../render/ball-trail.js";
import { shakeOffset, pulseScale } from "./match-feedback.js";
import { closeCast, nonStrikerAcross, ballPosition, ballPast, stumpsBroken } from "./close-cast.js";
import { drawPoster } from "./poster-view.js";
import { drawPosterField, labelCamera } from "./poster-field.js";
import { drawPosterBoards } from "./poster-board.js";
import { posterOn } from "./poster-press.js";
import { POSTER_LENS } from "../render/poster/lens.js";
import { HUD_Y, drawScoreBar, drawScoreBox, drawMiniMap, drawBanners } from "../render/hud.js";
import { drawCallLine } from "../render/call-line.js";
import { drawPracticeBar } from "../render/practice-bar.js";
import { practiceBarOf } from "./practice-session.js";
import { drawStriker } from "./match-striker.js";
import { NEAR_PIXELS_PER_METRE, walkInShare, runnerSpot } from "./match-positions.js";
import { drawWide, drawWideLabels, drawPlaceNames } from "./match-wide.js";
import { gradeFrame } from "../render/lighting.js";
import { castShadows, closeStreak, lightFigures } from "./match-shadows.js";
import { showingWide, SPEED_GUN_MAX_H, drawPanels, drawFeedback } from "./match-panels.js";
import { drawWeatherTile, ICON } from "../render/weather-icon.js";
import { drawWindTile, WIND_TILE } from "../render/wind-tile.js";
import { windInOver, windKmh, isCalm } from "../sim/wind.js";
import { statusLine } from "./match-test.js";
import { raining } from "./match-light.js";
import { drawRain, drawCovers } from "../render/rain.js";
import { drawBallRing } from "../render/ball-ring.js";
import { assistOf } from "./assists.js";
import { wearing } from "../render/rig/cloth.js";
import { bowlerSkeleton } from "../render/bowler/bowler-skeleton.js";
import { drawBowlerRig } from "../render/bowler/bowler-draw.js";
import { closeArt, drawCloseBoard } from "./venue-view.js";
import { tiltPx, fillTiltSky } from "./close-tilt.js";
import { runBarOf } from "./run-bar.js";
import { drawRunBar } from "../render/run-bar.js";
import { drawNearStumps, drawBrokenStumps, nearStumpsCast } from "../render/near-stumps.js";
import { replayScene, replayAngle } from "./replay.js";
import { drawWalkOutPicture, drawWalkOutOverlay } from "./walk-out.js";
import { SIDE_CAMERA } from "./replay-side.js";
import { drawReplayOverlay } from "../render/replay-overlay.js";

/** The score box's left edge (render/hud.js drawScoreBox: 132 wide, 4 from the right). */
const SCORE_BOX_LEFT = WIDTH - 4 - 132;
/** The close view's mini-map, on the right just above where the speed gun pops up. */
const MINI_MAP = { left: 552, top: HUD_Y - 3 - SPEED_GUN_MAX_H - 66 };
const miniMapShown = (scene) =>
  !showingWide(scene) &&
  scene.phase !== "setup" &&
  scene.phase !== "chooseBowler" &&
  scene.phase !== "rain" &&
  scene.phase !== "walkout";

/** The picture of the field, close or wide, without the scoreboard and panels (a replay draws this too). */
export function drawPicture(scene) {
  setShadowStretch(scene.light.shadow.stretch);
  // The sim's positions are in the striker's frame; the camera mirrors them back for a left-hander.
  setFacing(scene.facing);
  setCloseLens(posterOn(scene) ? POSTER_LENS : null);
  lightFigures(scene, showingWide(scene));
  // A walk-out through the gate camera draws its own picture (scenes/walk-out.js).
  if (scene.phase === "walkout" && drawWalkOutPicture(scene)) return;
  if (posterOn(scene) && (scene.camera || showingWide(scene))) drawPosterWide(scene);
  else if (showingWide(scene)) drawWide(scene);
  else {
    // Without cast silhouettes (SIMPLE effects) the close figures' shadows streak away from the sun too.
    setShadowCast(closeStreak(scene));
    // Tilted up after a skied ball (scenes/close-tilt.js): the picture moved down, more sky over it.
    const tilt = tiltPx(scene);
    if (posterOn(scene)) return drawPosterClose(scene, tilt);
    if (tilt) {
      fillTiltSky(closeArt(scene), tilt);
      ctx.save();
      ctx.translate(0, tilt);
    }
    drawClose(scene);
    if (tilt) ctx.restore();
    setShadowCast(null);
  }
}

export function drawMatch(scene) {
  if (scene.phase === "replay") {
    drawReplay(scene);
    return;
  }
  // A big moment shakes the picture (not the scoreboard) and punches it in a touch.
  const shake = shakeOffset(scene.juice, scene.now);
  const zoom = pulseScale(scene.juice, scene.now);
  const moved = shake || zoom !== 1;
  if (moved) {
    ctx.save();
    if (shake) ctx.translate(shake.x, shake.y);
    if (zoom !== 1) {
      // About the batter in the close view, the middle of the frame in the wide.
      const fx = WIDTH / 2;
      const fy = showingWide(scene) ? HUD_Y / 2 : HUD_Y * 0.62;
      ctx.translate(fx, fy);
      ctx.scale(zoom, zoom);
      ctx.translate(-fx, -fy);
    }
  }
  drawPicture(scene);
  if (moved) ctx.restore();
  // The time of day's grade, over everything on the field (not the scoreboard and panels drawn after).
  if (!underlaid()) gradeFrame(ctx, scene.light);
  if (raining(scene) && !underlaid()) drawRain(scene.now);
  const effort = scene.cur?.intent.effort ?? scene.effort;
  // Batting, what's coming isn't given away: the delivery shows once he's played it (with the speed gun).
  const played = !!scene.cur && (scene.cur.contactDone || scene.cur.t > 1.2);
  const label =
    scene.inn.bowler && (scene.human === "bowl" || played)
      ? `${deliveryName(scene.cur?.intent.type ?? scene.deliveryType, scene.inn.bowler.p.bowl)} ${scene.spinner ? SPIN_EFFORT_NAMES[effort] : effort.toUpperCase()}`
      : "";
  // The caller's call for the ball on the bottom line (or, between times, the plain text), typing itself out.
  const booth = boothShowing(scene.booth, scene.now);
  const typed = scene.callLine ? "" : scene.commentary.slice(0, Math.floor(scene.commT * 70));
  // Practice has no score: its own strip (render/practice-bar.js).
  if (scene.nets) drawPracticeBar(practiceBarOf(scene, label, typed));
  else drawScoreBar(scene.inn, typed, label, statusLine(scene));
  if (scene.callLine) drawCallLine(scene.callLine, scene.now, HUD_Y + 31);
  // The score in the corner (and the weather beside it), except over the full scorecard and the pause menu.
  if (!scene.nets && scene.phase !== "pause" && scene.phase !== "inningsEnd") {
    drawScoreBox(scene.inn);
    if (scene.match.weather) {
      const left = SCORE_BOX_LEFT - ICON.w - 8;
      drawWeatherTile(scene.match.weather.id, left, 4);
      const wind = windInOver(scene.match.weather, scene.inn.overNo);
      if (wind && !isCalm(wind)) drawWindTile(wind, windKmh(wind), scene.view, left - WIND_TILE.w - 2, 4);
    }
  }
  // At the end of an innings (and over the weather report) the commentators sit on top, so they can be seen.
  const over = scene.phase === "inningsEnd" || scene.phase === "forecast" || scene.phase === "rain";
  if (booth && !over) drawBooth(scene.booth, scene.now, scene.commentary);
  drawBanners(scene.banners, scene.now);
  if (scene.phase === "walkout") drawWalkOutOverlay(scene);
  drawPanels(scene);
  // Where the batters are along the pitch while the ball's in play.
  const runBar = runBarOf(scene);
  if (runBar) drawRunBar(runBar, scene.now);
  if (booth && over) drawBooth(scene.booth, scene.now, scene.commentary);
  drawFeedback(scene);
  drawMatchBroadcast(scene);
}

/** A replay (scenes/replay.js): the taped ball from another angle, with the box still talking over it. */
function drawReplay(scene) {
  const shown = replayScene(scene);
  const [camera, window] = shown.camera ? labelCamera(shown.camera) : [SIDE_CAMERA, shown.side?.window];
  const restore = shown.camera || shown.side ? borrowWideCamera(camera, window) : null;
  drawPicture(shown);
  restore?.();
  if (!underlaid()) gradeFrame(ctx, scene.light);
  if (raining(scene) && !underlaid()) drawRain(scene.now);
  const booth = boothShowing(scene.booth, scene.now);
  if (booth) drawBooth(scene.booth, scene.now, scene.commentary);
  drawReplayOverlay(scene.now, replayAngle(scene), !!shown.camera);
}

// --- Close view: the broadcast angle down the pitch. ---

function drawClose(scene) {
  setCloseEnd(scene.closeEnd === "bowl");
  const fromBowler = closeFromBowlerEnd();
  ctx.drawImage(closeArt(scene), 0, CLOSE_Y_OFFSET, WIDTH, HEIGHT);
  drawCloseBoard(scene);
  const { cur, inn } = scene;
  const w = viewFacing();
  drawRough(inn.pitch, w);
  // Everyone watching keeps his eyes on the ball once it's bowled.
  const watched = ballPosition(scene);
  const lookAt = watched ? projectClose(watched.x, watched.y, watched.z) : null;
  // Figures right by the camera are held to the striker's size; anyone behind it isn't drawn.
  const drawPerson = (one) => {
    if (one.role === "striker") return drawStriker(scene);
    if (one.rig) return drawBowler(scene, one.motion, one.kit, w);
    if (closeDepth(one.z) < -1) return;
    const p = projectClose(one.x, 0, one.z);
    const ppm = Math.min(closePixelsPerMetre(one.z), NEAR_PIXELS_PER_METRE);
    drawFigure(p.x, p.y, one.height * ppm, {
      lookAt,
      ...one,
      kit: wearing(one.kit, one.role, scene.now),
      back: fromBowler && one.z > MID_PITCH,
    });
  };
  const sprites = closeCast(scene).map((one) => ({
    z: one.z,
    cast: one.role === "striker" ? { striker: true } : { x: one.x, z: one.z, height: one.height },
    draw: () => drawPerson(one),
  }));
  // The near stumps: the striker's, or the bowler's end when the camera is there.
  const nearEnd = fromBowler ? 1 : 0;
  const nearZ = fromBowler ? PITCH_LENGTH - 0.02 : 0.02;
  // Drawn through the close camera (render/near-stumps.js), in the ground's own colours.
  const stumpsZ = fromBowler ? PITCH_LENGTH : 0;
  const stumpColours = scene.ground?.stumps;
  sprites.push({
    z: nearZ,
    cast: nearStumpsCast(nearZ),
    draw: () => {
      if (!stumpsBroken(scene, nearEnd)) drawNearStumps(stumpsZ, stumpColours);
      else drawBrokenStumps(stumpsZ, stumpColours);
    },
  });

  const ball = ballPosition(scene);
  // Once past the striker's stumps the ball is out of this shot (near the camera it would freeze
  // in the corner of the picture); the wide view picks it up.
  if (ball && ball.z >= 0 && closeDepth(ball.z) > -7.5) {
    sprites.push({
      z: ball.z,
      draw: () => {
        const ground = projectClose(ball.x, 0, ball.z);
        const { p, radius } = ballOnScreen(ball);
        if (p.y < HUD_Y + 6) {
          drawShadow(ground.x, ground.y, radius);
          const trail = ballTrail(scene);
          if (trail.length) drawBallTrail(trail, scene.spinner);
          drawBall(p.x, p.y, radius, inn.ball.shine, scene.ballKind);
          drawRing(scene, p, radius);
        }
      },
    });
  }
  for (const bit of scene.particles) {
    if (bit.wide) continue;
    sprites.push({
      z: bit.z,
      draw: () => {
        const p = projectClose(bit.x, bit.y, bit.z);
        fillRect(p.x - 2, p.y - 1, 4, 2, "#f4e1b0");
      },
    });
  }

  drawLandingMarks(scene);
  // Rain has stopped play: the covers are on and everyone is off.
  if (scene.phase === "rain") return drawCovers(projectClose);
  // Far to near.
  sprites.sort((a, b) => closeDepth(b.z) - closeDepth(a.z));
  drawAim(scene);
  castShadows(scene, sprites);
  for (const s of sprites) s.draw();
  if (miniMapShown(scene)) drawCloseMap(scene);
}

/** The poster's wide view, or a replay's free camera, under the words over the players. */
function drawPosterWide(scene) {
  const camera = drawPosterField(scene);
  if (!scene.camera) drawPosterBoards(scene, camera);
  if (scene.phase === "fieldEdit") drawPlaceNames(scene);
  drawWideLabels(scene);
}

/** The poster's close view (scenes/poster-view.js) under the same markers, ring and mini-map. */
function drawPosterClose(scene, tilt) {
  setCloseEnd(scene.closeEnd === "bowl");
  drawPoster(scene, tilt);
  if (tilt) {
    ctx.save();
    ctx.translate(0, tilt);
  }
  drawPosterBoards(scene);
  drawLandingMarks(scene);
  if (scene.phase !== "rain") {
    drawAim(scene);
    const ball = ballPosition(scene);
    if (ball && ball.z >= 0) {
      const { p, radius } = ballOnScreen(ball);
      if (p.y < HUD_Y + 6) drawRing(scene, p, radius);
    }
    if (miniMapShown(scene)) drawCloseMap(scene);
  }
  if (tilt) ctx.restore();
}

/** True to scale (a 36 mm radius), never under 1.5 px so it can always be seen. */
function ballOnScreen(ball) {
  const p = projectClose(ball.x, ball.y, ball.z);
  return { p, radius: Math.max(1.5, BALL_RADIUS * 880 * p.s) };
}

/** The ring round the ball: length and movement, as read or as it is (scenes/ball-ring.js). Not in a replay. */
function drawRing(scene, p, radius) {
  const cur = scene.cur;
  const ring = scene.replaying ? null : cur?.ring;
  if (ring && cur.t >= ring.showAt && cur.t < ring.hideAt + 0.15)
    drawBallRing(p.x, p.y, radius, ring, cur.t > ring.hideAt ? 1 - (cur.t - ring.hideAt) / 0.15 : 1);
}

function drawLandingMarks(scene) {
  // The length cue: the zone the ball's about to pitch in, flashing in its ring colour (scenes/match-ball.js).
  const cue = scene.cur?.lengthCue;
  if (cue && scene.now < cue.until)
    drawLengthZone(projectClose, cue.colour, scene.spinner, Math.floor((scene.now - cue.from) * 8) % 2 ? 0.3 : 0.55);
  // The pitch map's landing marker, on the ground under everyone.
  const landing = landingMarker(scene);
  if (landing) drawPitchReticle(landing.p, landing.k, landing.flash, landing.scale);
}

/** The aim: while setting up, and on into the run-up unless the assist is HARD; on EASY the landing spot too. */
function drawAim(scene) {
  const aim = scene.human === "bowl" ? assistOf(scene).aim : "none";
  if (scene.phase === "setup" || (scene.phase === "runup" && aim !== "none")) drawTarget(scene);
  if (scene.phase === "runup" && aim === "marker") {
    const p = projectClose(scene.target.line, 0, scene.target.length);
    drawPitchReticle(p, 1, 0.5 + 0.5 * Math.sin(scene.now * 8), p.s / projectClose(0, 0, PITCH_LENGTH / 2).s);
  }
}

function drawCloseMap(scene) {
  const { cur, inn } = scene;
  const live = cur?.play?.live;
  const nonStrikerX = nonStrikerAcross(scene);
  const fielders = live
    ? live.fielders.filter((f) => f.role === "field").map((f) => f.pos)
    : inn.placements.map((p) => walkInSpot(p.pos, walkInShare(scene)));
  const keeper = live ? live.fielders[0].pos : keeperSpot(scene.spinner);
  const runners = live
    ? live.runners.map((r) => runnerSpot(scene, live, r, nonStrikerX))
    : [
        { x: -0.3, z: 1.2 },
        { x: nonStrikerX, z: 19 },
      ];
  const ball = live && cur?.contactDone ? { x: live.ball.pos.x, z: live.ball.pos.z } : null;
  drawMiniMap(MINI_MAP.left, MINI_MAP.top, fielders, runners, ball, keeper);
}

/** The bowler from his rig (render/bowler/): projected at his pelvis, held to the striker's size near the camera. */
function drawBowler(scene, bowler, kit, w) {
  const z = bowler.z;
  if (closeDepth(z) < -1) return;
  const root = projectClose(bowler.x * w, 0, z);
  const ppm = Math.min(closePixelsPerMetre(z), NEAR_PIXELS_PER_METRE);
  const sx = projectClose((bowler.x + 0.1) * w, 0, z).x > root.x ? 1 : -1;
  const skeleton = bowlerSkeleton(bowler.rig.action, kit.height, kit.build);
  // The ball is in his hand until it's bowled.
  const ball = scene.cur?.delivery ? null : BALL_IN_HAND[scene.ballKind];
  const view = { root, ppm, line: bowler.rig.line, sx, away: closeFromBowlerEnd() ? -1 : 1, mirror: bowler.rig.arm };
  drawBowlerRig(skeleton, wearing(kit, "bowler", scene.now), view, { ball });
}

const BALL_IN_HAND = { red: "#b3262b", pink: "#e86aa0", white: "#f4f2ea" };

/** Footmarks: speckled, worn patches that grow as the pitch breaks up. */
function drawRough(pitch, w) {
  for (const r of pitch.roughPatches) {
    for (let z = r.z0; z < r.z1; z += 0.12) {
      for (let x = r.x0; x < r.x1; x += 0.04) {
        // Deterministic speckle, denser as the rough deepens.
        const h = Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1;
        if (h > r.strength * 0.55) continue;
        const p = projectClose(x * w, 0, z);
        fillRect(p.x, p.y, 1, 1, h < r.strength * 0.25 ? "#7d5f36" : "#a8865a");
      }
    }
  }
}

/** Seconds between trail dots, and how many: the ball's last few positions in flight. */
const TRAIL_STEP = 1 / 60;
const TRAIL_DOTS = 5;

/** The trail behind the delivery (screen points, newest first). */
const ballTrail = (scene) =>
  ballPast(scene, TRAIL_DOTS, TRAIL_STEP).map((s) => {
    const p = projectClose(s.x, s.y, s.z);
    return { x: p.x, y: p.y, r: Math.max(1.5, 0.036 * 880 * p.s * 1.25) };
  });

/** How long (s) the landing marker flashes on the bounce. */
const LANDING_FLASH = 0.2;

/** Where the delivery will pitch, while it's in the air and just after it lands. */
function landingMarker(scene) {
  const cur = scene.cur;
  const d = cur?.delivery;
  if (!d?.pitchedAt || d.bounceIndex < 0 || scene.phase !== "flight") return null;
  const bounceT = d.samples[d.bounceIndex].t;
  const since = cur.t - bounceT;
  if (since > LANDING_FLASH) return null;
  // Batting, the mark is EASY's help: otherwise it only shows where the ball pitched, as it pitches.
  if (scene.human === "bat" && since < 0 && !assistOf(scene).landing) return null;
  const p = projectClose(d.pitchedAt.x, 0, d.pitchedAt.z);
  return {
    p,
    k: clamp(cur.t / bounceT),
    flash: since >= 0 ? 1 - since / LANDING_FLASH : 0,
    scale: p.s / projectClose(0, 0, PITCH_LENGTH / 2).s,
  };
}

/** Blinking crosshair where the player is aiming to pitch the ball. */
function drawTarget(scene) {
  const p = projectClose(scene.target.line, 0, scene.target.length);
  const color = Math.floor(scene.now * 4) % 2 ? COLORS.gold : COLORS.cream;
  const size = Math.max(4, 7 * (p.s * 10));
  drawLine(p.x - size - 3, p.y, p.x - 2, p.y, 1, color);
  drawLine(p.x + 2, p.y, p.x + size + 3, p.y, 1, color);
  drawLine(p.x, p.y - size * 0.5 - 2, p.x, p.y - 1, 1, color);
  drawLine(p.x, p.y + 1, p.x, p.y + size * 0.5 + 2, 1, color);
  fillRect(p.x - 1, p.y - 1, 2, 2, COLORS.red);
}

// --- Wide view: the whole ground. ---
