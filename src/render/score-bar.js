import { WIDTH, HEIGHT, COLORS, ctx } from "../engine/screen.js";
import { drawText, textWidth } from "../engine/text.js";
import { overBallLayout, drawOverBalls } from "./over-balls.js";
import { TEXT } from "./text-styles.js";
import { MOODS } from "../sim/mood.js";
import { drawY2kStrip, drawY2kStriker } from "./y2k/y2k-hud.js";

/** Nothing the play needs goes under this: practice's strip starts here, and a match's a little lower. */
export const HUD_Y = 320;
/** A match's strip: who's in, the over's balls and who's bowling, over the commentary. */
export const STRIP_TOP = 331;
export const staminaColor = (s) => (s > 0.6 ? COLORS.mint : s > 0.35 ? COLORS.gold : COLORS.red);
const LEFT = 14;
const RIGHT = WIDTH - 10;
const GAP = 12;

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
  const name = fit(player.short.toUpperCase(), width - textWidth(figures) - textWidth(" "));
  return name ? `${name} ${figures}` : figures;
}

/** The strip itself, for this bar or practice's. */
export function drawStrip(top = HUD_Y) {
  return drawY2kStrip(top);
}

/** Who's in, the over so far and who's bowling, in a line; `commentary` (or `sayCall`, drawing it at a height) under it. `up` (0..1): how far it has slid into view. */
export function drawScoreBar(inn, commentary, up = 1, sayCall = null) {
  if (up <= 0) return;
  ctx.save();
  ctx.translate(0, (1 - up) * (HEIGHT - STRIP_TOP + 2));
  drawStrip(STRIP_TOP);
  const y = STRIP_TOP + 5;
  const bowler = inn.bowl[inn.currentBowler];
  const balls = overBallLayout(inn.overBalls);
  // The balls keep the middle, and the two sides share what's left.
  const middle = WIDTH / 2 + 14;
  drawOverBalls(balls, middle + balls.width / 2, y);
  const side = middle - balls.width / 2 - GAP - LEFT;
  const striker = inn.bat[inn.striker];
  const other = inn.bat[inn.nonStriker];
  const onStrike = playerLabel(striker.p, `${striker.runs} (${striker.balls})`, (side - GAP) * 0.56);
  drawY2kStriker(LEFT, y, textWidth(onStrike));
  const x = LEFT + drawText(onStrike, LEFT, y, { ...TEXT.value }) + GAP;
  drawText(playerLabel(other.p, `${other.runs}`, LEFT + side - x), x, y, { ...TEXT.secondary });
  if (bowler) {
    const room = RIGHT - (middle + balls.width / 2) - GAP;
    drawText(playerLabel(bowler.p, inn.bowlerFigures(bowler), room), RIGHT, y, { align: "right", ...TEXT.body });
  }
  if (sayCall) sayCall(STRIP_TOP + 18);
  else drawText(fit(commentary, WIDTH - 8), WIDTH / 2, STRIP_TOP + 18, { align: "center", ...TEXT.body });
  ctx.restore();
}

/** What's wanted, under the score: the chase, or a Test's day and lead. */
export function drawChase(inn, status, right, y) {
  const words = status ?? (inn.target !== null ? `NEED ${inn.runsNeeded} OFF ${inn.ballsLeft}` : "");
  if (words) drawText(words, right, y, { align: "right", ...TEXT.highlight, ...TEXT.overPlay });
}

const MOOD_TONE = { digging: TEXT.body, counter: TEXT.bad, rattled: TEXT.good };

/** The mood they're batting in, under that: in the bowler's colours, red for trouble. */
export function drawMood(name, right, y) {
  drawText(MOODS[name], right, y, { align: "right", ...MOOD_TONE[name], ...TEXT.overPlay });
}
