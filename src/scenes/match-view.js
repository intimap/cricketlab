import { drawAim, drawLandingMarks } from "./ground-marks.js";
import { drawMatchBroadcast } from "../render/match-broadcast.js";
import { tapZone } from "../engine/taps.js";
import { WIDTH, HEIGHT, ctx, fillRect, underlaid } from "../engine/screen.js";
import { skinned } from "../engine/print.js";
import { BALL_RADIUS, PITCH_LENGTH, MID_PITCH } from "../sim/geometry.js";
import { deliveryName } from "../sim/delivery.js";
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
import { drawBooth, boothShowing, onAir } from "../render/booth.js";
import { drawBallTrail } from "../render/ball-trail.js";
import { shakeOffset, pulseScale } from "./match-feedback.js";
import { closeCast, nonStrikerAcross, ballPosition, ballPast, stumpsBroken } from "./close-cast.js";
import { drawPoster } from "./poster-view.js";
import { drawPosterField, labelCamera } from "./poster-field.js";
import { drawPosterBoards } from "./poster-board.js";
import { drawFlashes } from "./y2k-flashes.js";
import { drawImpacts } from "./y2k-impacts.js";
import { posterOn } from "./poster-press.js";
import { POSTER_LENS, closePinhole } from "../render/poster/lens.js";
import { HUD_Y, drawChase, drawScoreBar, drawScoreBox, drawMiniMap, drawBanners } from "../render/hud.js";
import { captionOf, drawCallLine } from "../render/call-line.js";
import { drawPracticeBar } from "../render/practice-bar.js";
import { practiceBarOf } from "./practice-session.js";
import { drawStriker } from "./match-striker.js";
import { NEAR_PIXELS_PER_METRE, walkInShare, runnerSpot } from "./match-positions.js";
import { drawWide, drawWideLabels, drawPlaceNames } from "./match-wide.js";
import { gradeFrame } from "../render/lighting.js";
import { castShadows, closeStreak, lightFigures } from "./match-shadows.js";
import { showingWide, drawPanels, drawFeedback } from "./match-panels.js";
import { drawWeatherTile, ICON } from "../render/weather-icon.js";
import { drawWindTile, WIND_TILE } from "../render/wind-tile.js";
import { windInOver, windKmh, isCalm } from "../sim/wind.js";
import { statusLine } from "./match-test.js";
import { raining } from "./match-light.js";
import { drawRain, drawCovers } from "../render/rain.js";
import { drawBallRing } from "../render/ball-ring.js";
import { wearing } from "../render/rig/cloth.js";
import { bowlerSkeleton } from "../render/bowler/bowler-skeleton.js";
import { drawBowlerRig } from "../render/bowler/bowler-draw.js";
import { bowlingEnd, closeArt, drawCloseBoard } from "./venue-view.js";
import { tiltPx, fillTiltSky } from "./close-tilt.js";
import { runBarOf } from "./run-bar.js";
import { reach } from "../render/chips.js";
import { drawRunBar } from "../render/run-bar.js";
import { drawNearStumps, drawBrokenStumps, nearStumpsCast } from "../render/near-stumps.js";
import { drawShow, showScene } from "./review-show.js";
import { replayScene, replayAngle } from "./replay.js";
import { drawWalkOutPicture, drawWalkOutOverlay } from "./walk-out.js";
import { SIDE_CAMERA } from "./replay-side.js";
import { inLane } from "./nets-flow.js";
import { hudPlan } from "./hud-plan.js";
import { drawReplayOverlay } from "../render/replay-overlay.js";

/** The score box's left edge (render/hud.js drawScoreBox: 132 wide, 4 from the right). */
const SCORE_BOX_LEFT = WIDTH - 4 - 132;
/** The close view's map of the field, top left under the pressure: clear of both thumbs. */
const MINI_MAP = { left: 6, top: 54, w: 80, h: 60 };
const miniMapShown = (scene) => !inLane(scene) && !showingWide(scene) && !scene.replaying && hudPlan(scene).field;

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
  if (scene.phase === "review" && scene.cur.show) return drawReviewShow(scene);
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
  const plan = hudPlan(scene);
  drawWords(scene, plan);
  // The score in the corner (and the weather beside it), except over a page of its own.
  if (plan.score) {
    ctx.save();
    ctx.translate(reach(), 0);
    drawScoreBox(scene.inn);
    drawChase(scene.inn, statusLine(scene), WIDTH - 8, 43);
    if (scene.match.weather && plan.weather) {
      const left = SCORE_BOX_LEFT - ICON.w - 8;
      drawWeatherTile(scene.match.weather.id, left, 4);
      const wind = windInOver(scene.match.weather, scene.inn.overNo);
      if (wind && !isCalm(wind)) drawWindTile(wind, windKmh(wind), scene.view, left - WIND_TILE.w - 2, 4);
    }
    ctx.restore();
  }
  // At the end of an innings (and over the weather report) the commentators sit on top, so they can be seen.
  const over = scene.phase === "inningsEnd" || scene.phase === "forecast" || scene.phase === "rain";
  const booth = plan.face && boothShowing(scene.booth, scene.now);
  if (booth && !over) drawBooth(scene.booth, scene.now, scene.commentary);
  drawBanners(scene.banners, scene.now);
  if (scene.phase === "walkout") drawWalkOutOverlay(scene);
  drawPanels(scene);
  // Where the batters are along the pitch while the ball's in play.
  const runBar = runBarOf(scene);
  if (runBar && (scene.stripUp ?? 1) < 0.5) drawRunBar(runBar, scene.now);
  if (booth && over) drawBooth(scene.booth, scene.now, scene.commentary);
  drawFeedback(scene);
  // (The nets aren't on television: a wicket there is only called, scenes/nets-flow.js.)
  if (!inLane(scene)) drawMatchBroadcast(scene);
}

/** The strip along the foot (practice's never leaves), with one voice on its bottom line. */
function drawWords(scene, plan) {
  // Once the ball's been called, the box's chat has the line; where there's a face to it, that has its own box.
  const chat = plan.face || scene.phase === "pause" ? null : onAir(scene.booth, scene.now, scene.commentary);
  const called = scene.callLine && (!chat || scene.callLine.t0 > chat.call.t0) ? scene.callLine : null;
  const line = called ?? (chat && captionOf(chat.call, chat.spoken, scene.now)) ?? scene.callLine;
  const typed = line ? "" : scene.commentary.slice(0, Math.floor(scene.commT * 70));
  const say = line && ((y) => drawCallLine(line, scene.now, y));
  if (!scene.nets) return drawScoreBar(scene.inn, typed, scene.stripUp ?? 1, say);
  if (scene.lesson) scene.drawStrip();
  else {
    // Batting, what's coming isn't given away: the delivery shows once he's played it.
    const played = !!scene.cur && (scene.cur.contactDone || scene.cur.t > 1.2);
    const label = played && scene.inn.bowler ? deliveryName(scene.cur.intent.type, scene.inn.bowler.p.bowl) : "";
    drawPracticeBar(practiceBarOf(scene, label, typed));
  }
  say?.(HUD_Y + 31);
}

/** An LBW review (scenes/review-show.js): its own picture and graphics, with the box and the verdict over them. */
function drawReviewShow(scene) {
  const shown = showScene(scene);
  const restore = borrowWideCamera(...labelCamera(shown.camera));
  drawPicture(shown);
  restore();
  drawShow(scene, shown.camera);
  const booth = boothShowing(scene.booth, scene.now);
  if (booth) drawBooth(scene.booth, scene.now, scene.commentary);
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
  if (skinned()) drawFlashes(scene, camera, bowlingEnd(scene) === 1);
  if (scene.phase === "fieldEdit") drawPlaceNames(scene);
  // Through a camera of its own, the names go where that shows the players (a replay has seen to it already).
  const restore = scene.camera && !scene.replaying ? borrowWideCamera(...labelCamera(scene.camera)) : null;
  drawWideLabels(scene);
  restore?.();
}

/** The poster's close view (scenes/poster-view.js) (the markers on its ground) under the same ring and mini-map. */
function drawPosterClose(scene, tilt) {
  setCloseEnd(scene.closeEnd === "bowl");
  drawPoster(scene, tilt);
  if (tilt) {
    ctx.save();
    ctx.translate(0, tilt);
  }
  drawPosterBoards(scene);
  if (skinned() && !inLane(scene)) drawFlashes(scene, closePinhole(closeFromBowlerEnd()), bowlingEnd(scene) === 1);
  if (scene.phase !== "rain") {
    if (skinned()) drawImpacts(scene, ballOnScreen);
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
  const left = MINI_MAP.left - reach();
  drawMiniMap(left, MINI_MAP.top, fielders, runners, ball, keeper);
  // A tap on it opens the field.
  tapZone(left, MINI_MAP.top, MINI_MAP.w, MINI_MAP.h, { key: "KeyV" });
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

// --- Wide view: the whole ground. ---
