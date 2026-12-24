import { WIDTH, HEIGHT, COLORS, fillRect, drawBar } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { drawTeamFlag, FLAG_SIZE } from "./team-flag.js";
import { overBallLayout, drawOverBalls } from "./over-balls.js";
import { TEXT } from "./text-styles.js";
import { inkFor, skinned } from "../engine/print.js";
import { drawY2kStrip, drawY2kStriker } from "./y2k/y2k-hud.js";
import { drawCells } from "./y2k/y2k-parts.js";

export const HUD_Y = 320;
export const staminaColor = (s) => (s > 0.6 ? COLORS.mint : s > 0.35 ? COLORS.gold : COLORS.red);
const LEFT = 4 + FLAG_SIZE.w + 6;
const RIGHT = WIDTH - LEFT;
const GAP = 10;

/** Fit names and delivery descriptions, keeping scores and figures intact. */
function fit(text, width) {
  // (A hair over is only the sums being rounded.)
  if (textWidth(text) <= width + 0.01) return text;
  let short = text;
  while (short.length && textWidth(short + "..") > width) short = short.slice(0, -1);
  return short ? short + ".." : "";
}

function playerLabel(player, figures, width) {
  // Tried whole first: set as one line it's a hair narrower than its parts.
  const whole = `${player.short.toUpperCase()} ${figures}`;
  if (textWidth(whole) <= width + 0.01) return whole;
  const nameWidth = width - textWidth(figures) - textWidth(" ");
  const name = fit(player.short.toUpperCase(), nameWidth);
  return name ? `${name} ${figures}` : figures;
}

/** The strip itself, for this bar or practice's. */
export function drawStrip() {
  if (skinned()) return drawY2kStrip(HUD_Y);
  fillRect(0, HUD_Y, WIDTH, HEIGHT - HUD_Y, COLORS.green);
  fillRect(0, HUD_Y, WIDTH, 1, COLORS.gold2);
  fillRect(0, HUD_Y + 1, WIDTH, 1, "#2c6b45");
}

/**
 * Two information lines framed by the batting and bowling flags; commentary below. `status` replaces the
 * chase on the lower line (a Test's day and lead).
 */
export function drawScoreBar(inn, commentary, deliveryLabel, status = null) {
  drawStrip();
  const y1 = HUD_Y + 4;
  const y2 = HUD_Y + 18;
  drawTeamFlag(inn.batTeam, 4, y1);
  drawTeamFlag(inn.bowlTeam, WIDTH - 4 - FLAG_SIZE.w, y1);

  // Keep all bowling details together on the upper right, without losing batting scores.
  const bowler = inn.bowl[inn.currentBowler];
  const striker = inn.bat[inn.striker];
  const other = inn.bat[inn.nonStriker];
  const strikerScore = `${striker.runs}(${striker.balls})`;
  const otherScore = `${other.runs}(${other.balls})`;
  // The partnership, labelled: an unlabelled third score read as a mystery.
  const partnership = `STAND ${inn.partnership.runs}(${inn.partnership.balls})`;
  const chase = status ?? (inn.target !== null ? `NEED ${inn.runsNeeded} OFF ${inn.ballsLeft}` : "");
  const figures = bowler ? `${inn.bowlerFigures(bowler)} (${inn.bowlerOvers(bowler)})` : "";
  const staminaWidth = textWidth("STA") + 3 + 28;
  const fullBowlerWidth = bowler ? textWidth(`${bowler.p.short.toUpperCase()} ${figures}`) : 0;
  const battingMinimum =
    7 +
    2 * GAP +
    textWidth(partnership) +
    textWidth(strikerScore) +
    textWidth(otherScore) +
    12 +
    Math.min(29, textWidth(striker.p.short)) +
    Math.min(29, textWidth(other.p.short));
  const preferredBowling = fullBowlerWidth + staminaWidth + GAP + (deliveryLabel ? textWidth(deliveryLabel) + GAP : 0);
  const bowlingWidth = bowler ? Math.min(preferredBowling, RIGHT - LEFT - battingMinimum - GAP) : 0;
  const bowlingContent = bowlingWidth - staminaWidth - GAP - (deliveryLabel ? GAP : 0);
  const minimumBowler = bowler ? Math.min(29, textWidth(bowler.p.short)) + 6 + textWidth(figures) : 0;
  const bowlerWidth = deliveryLabel
    ? Math.min(fullBowlerWidth, Math.max(minimumBowler, Math.floor(bowlingContent * 0.65)))
    : bowlingContent;
  const battingRight = bowler ? RIGHT - bowlingWidth - GAP : RIGHT;
  const playerSpace = battingRight - LEFT - textWidth(partnership) - 2 * GAP - 7;
  const strikerWidth = Math.floor((playerSpace + textWidth(strikerScore) - textWidth(otherScore)) / 2);
  const otherWidth = playerSpace - strikerWidth;
  let x = LEFT + 7;
  const onStrike = playerLabel(striker.p, strikerScore, strikerWidth);
  if (skinned()) drawY2kStriker(x, y1, textWidth(onStrike));
  else drawText("•", LEFT, y1, { ...TEXT.highlight });
  x += drawText(onStrike, x, y1, { ...TEXT.body }) + GAP;
  x += drawText(playerLabel(other.p, otherScore, otherWidth), x, y1, { ...TEXT.secondary }) + GAP;
  drawText(partnership, x, y1, { ...TEXT.highlight });
  if (bowler) {
    const staminaX = RIGHT - staminaWidth;
    const bowlerRight = staminaX - GAP;
    const deliveryRight = bowlerRight - bowlerWidth - GAP;
    if (deliveryLabel) {
      drawText(fit(deliveryLabel, bowlingContent - bowlerWidth), deliveryRight, y1, { align: "right", ...TEXT.highlight });
    }
    drawText(playerLabel(bowler.p, figures, bowlerWidth), bowlerRight, y1, { align: "right", ...TEXT.body });
    drawText("STA", staminaX, y1, { ...TEXT.secondary });
    const bar = [staminaX + textWidth("STA") + 3, y1 + 1, 28, 5, bowler.stamina];
    const color = staminaColor(bowler.stamina);
    if (skinned()) drawCells(...bar, { cells: 8, color: inkFor(color) });
    else drawBar(...bar, color);
  }

  // The lower line is reserved for the chase and the over's individual deliveries.
  drawOverBalls(overBallLayout(inn.overBalls), RIGHT, y2);
  if (chase) drawText(chase, LEFT, y2, { ...TEXT.highlight });
  // (There's room on the Y2K look's for how fast they're going.)
  else if (skinned() && inn.balls) drawText(`RUN RATE ${inn.runRate.toFixed(2)}`, LEFT + 7, y2, { ...TEXT.secondary });

  drawText(fit(commentary, WIDTH - 8), WIDTH / 2, HUD_Y + 31, { align: "center", ...TEXT.body });
}
