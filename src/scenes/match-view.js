import { drawMatchBroadcast } from "../render/match-broadcast.js";
import { tapZone } from "../engine/taps.js";
import { HEIGHT, WIDTH, ctx, fillRect } from "../engine/screen.js";
import { bleed } from "../engine/bleed.js";
import { pressFor } from "./poster-press.js";
import { BALL_RADIUS } from "../sim/geometry.js";
import { deliveryName } from "../sim/delivery.js";
import { keeperSpot } from "../sim/field.js";
import { walkInSpot } from "../sim/fielder-motion.js";
import { projectClose, setCloseEnd, setCloseLens, closeFromBowlerEnd, setFacing, borrowWideCamera } from "../render/camera.js";
import { drawBooth, boothShowing, onAir } from "../render/booth.js";
import { shakeOffset, pulseScale } from "./match-feedback.js";
import { nonStrikerAcross, ballPosition } from "./close-cast.js";
import { drawPoster } from "./poster-view.js";
import { drawPosterField, labelCamera } from "./poster-field.js";
import { drawPosterBoards } from "./poster-board.js";
import { drawFlashes } from "./y2k-flashes.js";
import { drawImpacts } from "./y2k-impacts.js";
import { closeLens, closePinhole } from "../render/poster/lens.js";
import { HUD_Y, drawChase, drawMood, drawScoreBar, drawScoreBox, drawScoreTag, drawMiniMap, drawBanners } from "../render/hud.js";
import { captionOf, drawCallLine } from "../render/call-line.js";
import { drawPracticeBar } from "../render/practice-bar.js";
import { practiceBarOf } from "./practice-session.js";
import { walkInShare, runnerSpot } from "./match-positions.js";
import { drawWideLabels, drawPlaceNames } from "./match-wide.js";
import { showingWide, drawPanels, drawFeedback } from "./match-panels.js";
import { drawWeatherTile, ICON } from "../render/weather-icon.js";
import { drawWindTile, WIND_TILE } from "../render/wind-tile.js";
import { windInOver, windKmh, isCalm } from "../sim/wind.js";
import { statusLine } from "./match-test.js";
import { drawBallRing } from "../render/ball-ring.js";
import { bowlingEnd } from "./venue-view.js";
import { tiltPx } from "./close-tilt.js";
import { runBarOf } from "./run-bar.js";
import { reach } from "../render/chips.js";
import { drawRunBar } from "../render/run-bar.js";
import { drawShow, showScene } from "./review-show.js";
import { replayScene, replayAngle } from "./replay.js";
import { drawWalkOutPicture, drawWalkOutOverlay } from "./walk-out.js";
import { inLane } from "./nets-flow.js";
import { drawStatCard } from "../render/y2k/y2k-stat-card.js";
import { inningsCard } from "../sim/player-card.js";
import { hudPlan } from "./hud-plan.js";
import { drawReplayOverlay } from "../render/replay-overlay.js";

/** The card comes once the camera's on him (s after the ball). */
const CARD_AT = 1;
/** The score box's left edge (render/hud.js drawScoreBox: 132 wide, 4 from the right). */
const SCORE_BOX_LEFT = WIDTH - 4 - 132;
/** The close view's map of the field, top left under the pressure: clear of both thumbs. */
const MINI_MAP = { left: 6, top: 54, w: 80, h: 60 };
const miniMapShown = (scene) => !inLane(scene) && !showingWide(scene) && !scene.replaying && hudPlan(scene).field;

/** The picture of the field, close or wide, without the scoreboard and panels (a replay draws this too). */
export function drawPicture(scene) {
  // The sim's positions are in the striker's frame; the camera mirrors them back for a left-hander.
  setFacing(scene.facing);
  setCloseLens(closeLens());
  // (The graphics card's been taken away: it comes back in a moment.)
  if (!pressFor(scene.ground.venue)) return fillRect(-bleed, 0, WIDTH + 2 * bleed, HEIGHT, "#01030c");
  // A walk-out through the gate camera draws its own picture (scenes/walk-out.js).
  if (scene.phase === "walkout" && drawWalkOutPicture(scene)) return;
  if (scene.camera || showingWide(scene)) drawPosterWide(scene);
  // Tilted up after a skied ball (scenes/close-tilt.js): the picture moved down, more sky over it.
  else drawPosterClose(scene, tiltPx(scene));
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
  const plan = hudPlan(scene);
  drawWords(scene, plan);
  // The score in the corner (and the weather beside it), except over a page of its own.
  if (plan.score) {
    ctx.save();
    ctx.translate(reach(), 0);
    // Up out of the way with the strip, a small tag in its place, while the ball's live.
    const up = scene.stripUp ?? 1;
    if (up < 1) drawScoreTag(scene.inn, up);
    ctx.save();
    ctx.translate(0, -62 * (1 - up));
    if (up > 0) {
      drawScoreBox(scene.inn);
      drawChase(scene.inn, statusLine(scene), WIDTH - 8, 43);
    }
    ctx.restore();
    if (plan.mood) drawMood(scene.inn.mood.name, WIDTH - 8, 55);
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
  drawInningsCard(scene);
}

/** His figures beside a batter who's raising his bat (scenes/hero-camera.js). */
function drawInningsCard(scene) {
  if (scene.camera?.shot !== "raising") return;
  const batter = scene.inn.bat[scene.cur.play.striker];
  drawStatCard({ name: batter.p.short, ...inningsCard(batter) }, scene.phaseT - CARD_AT);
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
  const restore = shown.camera ? borrowWideCamera(...labelCamera(shown.camera)) : null;
  drawPicture(shown);
  restore?.();
  const booth = boothShowing(scene.booth, scene.now);
  if (booth) drawBooth(scene.booth, scene.now, scene.commentary);
  drawReplayOverlay(scene.now, replayAngle(scene), !!shown.camera);
}

// --- Close view: the broadcast angle down the pitch. ---

/** The wide view, or a replay's free camera, under the words over the players. */
function drawPosterWide(scene) {
  const camera = drawPosterField(scene);
  if (!scene.camera) drawPosterBoards(scene, camera);
  drawFlashes(scene, camera, bowlingEnd(scene) === 1);
  if (scene.phase === "fieldEdit") drawPlaceNames(scene);
  // Through a camera of its own, the names go where that shows the players (a replay has seen to it already).
  const restore = scene.camera && !scene.replaying ? borrowWideCamera(...labelCamera(scene.camera)) : null;
  drawWideLabels(scene);
  restore?.();
}

/** The close view (scenes/poster-view.js) (the markers on its ground) under the same ring and mini-map. */
function drawPosterClose(scene, tilt) {
  setCloseEnd(scene.closeEnd === "bowl");
  drawPoster(scene, tilt);
  if (tilt) {
    ctx.save();
    ctx.translate(0, tilt);
  }
  drawPosterBoards(scene);
  if (!inLane(scene)) drawFlashes(scene, closePinhole(closeFromBowlerEnd()), bowlingEnd(scene) === 1);
  if (scene.phase !== "rain") {
    drawImpacts(scene, ballOnScreen);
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

// --- Wide view: the whole ground. ---
