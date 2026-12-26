import { walkOnWide } from "./walk-out.js";
import { bowlingChips } from "./bowling-controls.js";
import { fieldChips, fieldWords, FIELD_WORDS_AT } from "./field-editor.js";
import { hudPlan } from "./hud-plan.js";
import { drawAimWords } from "./ground-marks.js";
import { drawChip, drawChips, reach } from "../render/chips.js";
import { drawPitchMap } from "../render/pitch-map.js";
import { tapZone } from "../engine/taps.js";
import { drawBatterMeters, meterAnchors } from "../render/batter-meters.js";
import { WEAKNESS_NAMES } from "../sim/scouting.js";
import { drawChosen, WIDTH, COLORS, fillRect, drawPanel, drawBar } from "../engine/screen.js";
import { inkFor, skinned } from "../engine/print.js";
import { drawBust, playerBust } from "../render/y2k/y2k-busts.js";
import { drawY2kSpeed } from "../render/y2k/y2k-callouts.js";
import { drawY2kRelease } from "../render/y2k/y2k-meters.js";
import { drawText, textWidth } from "../engine/text.js";
import { clamp } from "../math.js";
import { CREASE } from "../sim/geometry.js";
import { movementParts, deliveryName } from "../sim/delivery.js";
import { styleName } from "../sim/teams.js";
import { PRESET_LABELS } from "../sim/field.js";
import { ringLine } from "./captain-notes.js";
import { hintLineOf } from "./new-player.js";
import { drawHintLine } from "../render/hint-line.js";
import { closeFromBowlerEnd, projectWide } from "../render/camera.js";
import { playerKit } from "../render/sprites.js";
import { drawTimingMeter, drawFloat } from "../render/feedback.js";
import { floatAge, timingFade, footworkFade } from "./match-feedback.js";
import { STRIKER_X, footworkOf } from "./batter-pose.js";
import { METER_TRACK_FROM, meterPos, noBallPos } from "../sim/runup.js";
import { HUD_Y, staminaColor } from "../render/hud.js";
import { drawScorecardPages } from "./scorecard-pages.js";
import { strikerPlace } from "./match-striker.js";
import { drawWeatherReport, drawRainReport } from "../render/weather-report.js";
import { declareAdvice } from "./match-test.js";
import { gradeTap } from "../sim/rhythm.js";
import { assistOf, ASSIST_NAMES } from "./assists.js";
import { overReview } from "../sim/over-review.js";
import { drawOverSummary } from "../render/over-summary.js";
import { stepGauge } from "./step-swing.js";
import { drawStepGauge } from "../render/step-gauge.js";
import { swingGauge } from "./bat-stick.js";
import { drawSwingGauge } from "../render/swing-gauge.js";
import { TEXT, hint } from "../render/text-styles.js";
import { drawPanelTitle } from "../render/panel-title.js";
import { drawNetsLine } from "../render/nets-line.js";
import { inLane, netsLineOf } from "./nets-flow.js";

/** Where the swing gauge sits: to the left of the striker, clear of his swing and the timing meter. */
const GAUGE_AT = { x: 232, y: 200 };

/**
 * The match's panels over the picture: the bowling setup and choice of bowler, the speed gun, the
 * batter's eye and pressure panel, the coach's card in the nets, the release meter and the arcade
 * feedback (timing meter, floating words). Drawing only; scenes/match-view.js calls drawPanels.
 */

/** The button that moves a page on, bottom right where the thumb is. */
const NEXT_AT = { x: WIDTH - 152, y: 292, w: 142, h: 32 };

const PANEL_TEXT = { align: "center", ...TEXT.overPlay };
/** Is the wide view on screen (rather than the close one)? DRS and appeals always use the close view. */
export function showingWide(scene) {
  // A walk-out draws its own picture, or the close view's walk-in, but the fielders jog out on the wide view
  // (scenes/walk-out.js).
  if (scene.phase === "walkout") return walkOnWide(scene);
  const tracking = scene.phase === "review" || scene.phase === "appeal" || scene.phase === "decision";
  return (scene.view === "wide" || scene.phase === "fieldEdit") && !tracking;
}

/** The middle of the scorecard's right-hand side (render/hud.js drawScorecard). */
const CARD_SIDE = 514;

// --- Prompts and panels over either view. ---

export function drawPanels(scene) {
  const inn = scene.inn;
  drawAimWords(scene);
  drawChips(bowlingChips(scene));
  if (scene.phase === "setup" && scene.fanOpen) {
    // With his balls open: where the last ones to this batter pitched.
    const pitches = inn.bat[inn.striker].pitches ?? [];
    if (pitches.length) drawPitchMap(6, 124, 84, 88, pitches, { title: "TO HIM", facing: scene.screenTurn });
  }

  if (scene.phase === "ready" && scene.human === "bat") {
    if (declareAdvice(scene)) {
      drawText(`TIME TO DECLARE  ${hint(["C TWICE", "DECLARE", null])}`, WIDTH / 2, 36, {
        ...PANEL_TEXT,
        ...TEXT.cta,
      });
    }
  }
  if (scene.phase === "forecast" && scene.report) drawWeatherReport(scene.report, scene.now);
  if (scene.phase === "rain" && scene.rainReport) drawRainReport(scene.rainReport, scene.now);
  if (scene.phase === "overEnd" && scene.human === "bowl" && inn.lastOverPitches.length) {
    const dots = inn.lastOverPitches;
    const review = overReview(dots);
    const wkts = review.wickets ? `, ${review.wickets} WICKET${review.wickets > 1 ? "S" : ""}` : "";
    const title = `OVER ${inn.overNo}`;
    const tally = `${review.runs} RUN${review.runs === 1 ? "" : "S"}${wkts}`;
    drawOverSummary({ title, tally, dots, line: review.line, facing: scene.screenTurn }, scene.now);
  }

  const newcomer = hintLineOf(scene);
  if (newcomer) drawHintLine(newcomer);
  // Batting on the stick: the swing gauge beside him (EASY and NORMAL).
  const gauge = swingGauge(scene);
  if (gauge) drawSwingGauge(GAUGE_AT.x, GAUGE_AT.y, gauge);
  const step = stepGauge(scene);
  if (step) drawStepGauge(GAUGE_AT.x, GAUGE_AT.y + 30, step);
  // Release meter: the marker runs towards the delivery stride; hit the gold zone.
  if (
    scene.human === "bowl" &&
    !scene.fed &&
    scene.cur &&
    (scene.phase === "runup" || (scene.phase === "flight" && scene.phaseT < 0.9))
  ) {
    drawReleaseMeter(scene);
  }

  if (scene.phase === "chooseBowler") {
    drawPanel(150, 60, 340, 30 + inn.bowl.length * 22);
    const title = inn.midOver ? `FINISH OVER ${inn.overNo + 1}` : `WHO BOWLS OVER ${inn.overNo + 1}?`;
    drawPanelTitle(title, WIDTH / 2, 65);
    if (skinned()) drawBowlerCard(scene, inn.bowl[scene.selBowler]?.p);
    inn.bowl.forEach((b, i) => {
      const y = 84 + i * 22;
      const available = inn.canBowl(i);
      if (i === scene.selBowler) drawChosen(156, y - 3, 328, 20);
      tapZone(156, y - 4, 328, 22, { bowler: i });
      drawText(`${i + 1}. ${b.p.name.toUpperCase()}`, 162, y, { color: available ? COLORS.cream : COLORS.grey });
      drawText(`${styleName(b.p.bowl)}  ${inn.bowlerOvers(b)}-${b.maidens}-${b.runs}-${b.wkts}`, 162, y + 9, {
        ...TEXT.secondary,
      });
      drawBar(400, y + 2, 60, 5, b.stamina, staminaColor(b.stamina));
      if (b.suspended) drawText("TAKEN OFF", 400, y + 10, { ...TEXT.bad });
      else if (!available) drawText("BOWLED LAST OVER", 400, y + 10, { ...TEXT.unavailable });
      else if (b.bouncerWarnings) drawText("WARNED: BOUNCERS", 400, y + 10, { ...TEXT.highlight });
      else if (b.spell >= 5) drawText(`SPELL ${b.spell} OV`, 400, y + 10, { ...TEXT.secondary });
    });
    drawChip({ ...NEXT_AT, label: "GIVE HIM THE BALL", letter: "ENTER", does: { key: "Enter" } });
  }

  if (scene.phase === "simSummary") {
    drawPanel(70, 40, 500, 250);
    drawPanelTitle("SIMULATION", WIDTH / 2, 48);
    const lines = scene.simLines.slice(-18);
    if (!lines.length) drawText("QUIET PASSAGE OF PLAY. NOTHING TO REPORT.", 82, 74, { ...TEXT.body });
    lines.forEach((line, i) =>
      drawText(line.length > 80 ? line.slice(0, 80) : line, 82, 70 + i * 11, {
        color: line.includes("OUT") ? COLORS.red : line.includes("!") ? COLORS.gold : COLORS.cream,
      }),
    );
    drawText(`${inn.batTeam.abbr} ${inn.runs}/${inn.wkts} (${inn.oversText} OV)  BALL: ${inn.ball.label}`, WIDTH / 2, 272, {
      align: "center",
      ...TEXT.value,
    });
    drawChip({ ...NEXT_AT, label: "CARRY ON", letter: "SPACE", does: { key: "Space" } });
    if (scene.hasScoreTable)
      drawText("SIMULATED MATCHES RANK BELOW PLAYED ONES", WIDTH / 2, 294, { align: "center", ...TEXT.hint });
  }

  if (scene.phase === "fieldEdit") {
    drawChips(fieldChips(scene));
    drawText(fieldWords(scene), FIELD_WORDS_AT.x, FIELD_WORDS_AT.y, { align: "center", ...TEXT.value, ...TEXT.overPlay });
  }

  const said = netsLineOf(scene);
  if (said) drawNetsLine(said);
  if (SPEED_GUN_PHASES.has(scene.phase)) drawSpeedGun(scene);
  if (hudPlan(scene).pressure) drawBatterPanel(scene);
  if (scene.phase === "pause") scene.pauseMenu.draw(inn, scene.closeEnd, ASSIST_NAMES[scene.assist], scene);

  if (scene.phase === "inningsEnd") {
    const ending = scene.ending;
    drawScorecardPages(scene.cardPages, inn, 20, 18, 600, 290, ending.title);
    // On the card, under the bowling: the fall of wickets has the width below the batting.
    const card = scene.cardPages.page === "card" && !ending.followOn;
    const [endX, endY] = card ? [CARD_SIDE, 274] : [WIDTH / 2, 290];
    drawText(ending.sub, endX, endY, { align: "center", ...TEXT.body });
    if (ending.followOn) drawFollowOnChoice(scene.followOn.enforce);
    else {
      const next = scene.cfg.format === "season" ? "BACK TO THE SEASON" : scene.hasScoreboard ? "HIGH SCORES" : "MENU";
      drawChip({ ...NEXT_AT, y: NEXT_AT.y + 24, h: 30, label: ending.prompt ?? next, letter: "ENTER", does: { key: "Enter" } });
    }
  }
}

/** The bowler picked out in the list, beside it in the Y2K look: his portrait over his name. */
function drawBowlerCard(scene, p) {
  if (!p) return;
  const [x, y, size] = [498, 60, 100];
  if (!drawBust(playerBust(p.name, playerKit(scene.kitBowl, p)), x, y, size)) return;
  drawPanel(x, y + size, size, 16);
  drawText(p.short.toUpperCase(), x + size / 2, y + size + 5, { align: "center", ...TEXT.value });
}

/** The player's follow-on call (a Test): the chosen one lit; a tap on the other picks it, and on that one goes. */
function drawFollowOnChoice(enforce) {
  [
    ["ENFORCE FOLLOW-ON", enforce],
    ["BAT AGAIN", !enforce],
  ].forEach(([label, on], i) =>
    drawChip({ x: WIDTH - 316 + i * 156, y: 316, w: 150, h: 30, label, on, does: { key: on ? "Enter" : "ArrowRight" } }),
  );
}

const SPEED_GUN_PHASES = new Set(["flight", "after"]);

/** The speed gun, under the score: how fast, and what it was, once it's been played and till the next. */
function drawSpeedGun(scene) {
  const d = scene.cur?.delivery;
  if (!d) return;
  if (!scene.cur.contactDone && scene.cur.t <= 1.2) return;
  const said = scene.human === "bat" ? deliveryName(scene.cur.intent.type, scene.inn.bowler?.p.bowl) : movementParts(d)[0];
  const shown = said ? [said] : [];
  const w = Math.max(108, textWidth(said ?? "") + 16);
  const h = (skinned() ? 26 : 24) + shown.length * 9;
  const x = WIDTH + reach() - w - 4;
  const y = 58;
  if (skinned()) return drawY2kSpeed(Math.round(d.speed * 3.6), shown, x, y, w, h);
  drawPanel(x, y, w, h, "rgba(10,28,18,0.88)", COLORS.gold2);
  drawText(`${Math.round(d.speed * 3.6)} KM/H`, x + w / 2, y + 5, { align: "center", ...TEXT.highlight, scale: 2 });
  shown.forEach((line, i) => drawText(line, x + w / 2, y + 21 + i * 9, { align: "center", ...TEXT.body }));
}

/** The battle between bat and ball, while it's news (scenes/hud-plan.js). */
function drawBatterPanel(scene) {
  const striker = scene.inn.bat[scene.inn.striker];
  const eye = striker.eye;
  // Bowling at him: the weakness he's given away (sim/scouting.js), as a reminder where to bowl.
  const tag = scene.human === "bowl" && striker.weaknessShown ? (WEAKNESS_NAMES[striker.p.weakness]?.tag ?? "") : "";
  drawBatterMeters({
    tag,
    eye,
    // Practice has no pressure: the eye alone moves it, between the middle and BAT.
    pressure: scene.nets ? 0 : scene.inn.pressure,
    eyeShown: scene.juice.shown.eye ?? eye,
    pressureShown: scene.nets ? 0 : (scene.juice.shown.pressure ?? scene.inn.pressure),
    now: scene.now,
    top: 4,
  });
}

/** Bar showing the run-up against the release window, and where the last release landed. */
const RELEASE_GOLD = COLORS.yellow;
const TIMING_METER = { x: 440, y: 268 };

/**
 * The arcade feedback (scenes/match-feedback.js): words floating off the striker and the HUD's eye and
 * pressure bars, and the player's timing meter beside the striker.
 */
export function drawFeedback(scene) {
  const fb = scene.juice;
  const anchors = hudPlan(scene).pressure ? meterAnchors() : {};
  if (fb.floats.some((f) => f.anchor === "striker")) {
    if (showingWide(scene)) {
      const p = projectWide(STRIKER_X, 2, CREASE);
      anchors.striker = { x: p.x, y: p.y - 6 };
    } else {
      const kit = playerKit(scene.kitBat, scene.inn.bat[scene.inn.striker].p);
      const place = strikerPlace(scene, kit, closeFromBowlerEnd(), footworkOf(scene, scene.cur, scene.cur ? scene.clock() : 0));
      anchors.striker = { x: place.x, y: place.y - 112 * place.scale };
    }
  }
  for (const f of fb.floats) {
    const at = anchors[f.anchor];
    if (at) drawFloat(f.text, at.x, at.y, f.color, floatAge(f, scene.now));
  }
  // On the open grass to the off side of the striker, clear of the stumps and the panels.
  if (fb.timing) drawTimingMeter(TIMING_METER.x, TIMING_METER.y, fb.timing.timing, timingFade(fb, scene.now));
  // What his feet did, under the meter (or alone, when he missed it altogether).
  if (fb.footwork)
    drawFloat(fb.footwork.text, TIMING_METER.x, TIMING_METER.y + 16, fb.footwork.color, 1 - footworkFade(fb, scene.now), 0);
}

function drawReleaseMeter(scene) {
  const cur = scene.cur;
  const r = cur.runup;
  const from = METER_TRACK_FROM;
  const to = 1 + 0.3 / r.dur;
  const x0 = 200;
  const w = 240;
  const y = 78;
  const toX = (pos) => x0 + ((pos - from) / (to - from)) * w;
  const at = toX(clamp(cur.delivery ? cur.releaseMark : meterPos(r, cur.tRun), from, to));
  const half = r.zone / r.dur;
  const beats = beatsOn(scene, (b) => Math.round(toX(meterPos(r, b.at))));
  if (skinned()) {
    drawY2kRelease({
      x: x0,
      y,
      w,
      at,
      zone: [toX(1 - half), Math.max(toX(1 - half) + 3, toX(1 + half))],
      over: [toX(noBallPos(r)), toX(to)],
      beats: beats.map((b) => ({ x: b.x, color: inkFor(b.colour), soon: b.soon })),
    });
    return drawAftertouch(scene, x0 + w / 2, y + 17);
  }
  fillRect(x0 - 1, y - 1, w + 2, 8, COLORS.black);
  fillRect(x0, y, w, 6, "#203a2a");
  // Too late: no-ball territory.
  fillRect(toX(noBallPos(r)), y, toX(to) - toX(noBallPos(r)), 6, COLORS.red);
  // The gold zone, bright with a crisp dark edge either side so it reads against the bar.
  const zoneL = Math.round(toX(1 - half));
  const zoneW = Math.max(3, Math.round(toX(1 + half)) - zoneL);
  fillRect(zoneL - 1, y - 1, zoneW + 2, 8, COLORS.black);
  fillRect(zoneL, y, zoneW, 6, RELEASE_GOLD);
  // The two beats before the release: a notch each, lit by how well it was tapped.
  for (const { x, colour, soon } of beats) {
    if (soon > 0.5) fillRect(x - 3, y - 4, 7, 14, COLORS.white);
    fillRect(x - 2, y - 2, 5, 10, COLORS.black);
    fillRect(x - 1, y - 1, 3, 8, colour);
  }
  fillRect(at - 1, y - 3, 3, 12, COLORS.white);
  drawAftertouch(scene, x0 + w / 2, y + 10);
}

/** How long (s) before a beat it starts to light up. */
const COMING = 0.3;

/** The beats to tap before the release, lit by how well each was: { x (`place` of it), colour, soon (0..1, about to be due) }. */
function beatsOn(scene, place) {
  const { cur } = scene;
  const help = assistOf(scene);
  return (cur.beats ?? [])
    .filter((b) => !b.given)
    .map((b) => {
      const q = b.error === null ? null : gradeTap(b.error, cur.intent.effort, help.beatWiden, help.missedBeat);
      const untapped = b.missed ? COLORS.red : COLORS.cream;
      const soon = q === null && !b.missed ? clamp(1 - Math.abs(b.at - cur.tRun) / COMING, 0, 1) : 0;
      return { x: place(b), soon, colour: q === null ? untapped : q > 0.95 ? RELEASE_GOLD : q > 0 ? COLORS.cream : COLORS.red };
    });
}

/** Aftertouch, shown the way it was pushed on screen. */
function drawAftertouch(scene, mid, y) {
  const touch = (scene.cur.aftertouch ?? 0) * scene.screenTurn;
  if (!touch) return;
  fillRect(touch > 0 ? mid : mid + touch * 60, y, Math.abs(touch) * 60, 3, COLORS.gold);
  drawText(scene.spinner ? "EXTRA SPIN" : "EXTRA SWING", mid, y + 5, { ...PANEL_TEXT, ...TEXT.highlight });
}
