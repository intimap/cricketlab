import { dropStory } from "../../sim/drops.js";
import { pitchLook } from "../../sim/pitch-traits.js";
import { COLORS, ctx } from "../../engine/screen.js";
import { drawText, wrapText } from "../../engine/text.js";
import { drawTeamFlag } from "../team-flag.js";
import { TEXT } from "../text-styles.js";
import { comingIn, glide, opened } from "./y2k-motion.js";
import { drawBox, drawCells, drawMetal, drawStripe } from "./y2k-parts.js";

/** The scorecard: everything render/hud.js's has, with room to breathe and the total in big metal. */

const ROW = 16;
const LEFT = 392;

export function drawY2kCard(inn, x, y, w, h, title) {
  const t = opened(`card ${inn.batTeam.abbr}`);
  drawBox(x, y, w, h);
  drawTeamFlag(inn.batTeam, x + 12, y + 20);
  drawMetal(`${inn.runs}/${inn.wkts}${inn.declared ? " DEC" : ""}`, x + 60, y + 38, 16, { palette: "gold" });
  drawText(`${inn.batTeam.name.toUpperCase()}: ${title}`, x + w / 2, y + 7, { align: "center", ...TEXT.value });
  drawText(`${inn.oversText} OV   RR ${inn.runRate.toFixed(2)}`, x + LEFT - 6, y + 29, { align: "right", ...TEXT.body });
  drawBatting(inn, x, y + 46, t);
  drawBowling(inn, x + LEFT + 6, y + 24, w - LEFT - 14, t);
}

function drawBatting(inn, x, top, t) {
  const cols = { r: x + 296, b: x + 328, fours: x + 354, sixes: x + 380 };
  for (const [k, label] of Object.entries({ r: "R", b: "B", fours: "4S", sixes: "6S" }))
    drawText(label, cols[k], top, { align: "right", ...TEXT.header });
  const batted = inn.bat.filter((b) => b.batted);
  const batter = (b, i) => {
    const row = top + 11 + i * ROW;
    const notOut = !b.out && (b === inn.bat[inn.striker] || b === inn.bat[inn.nonStriker]);
    drawStripe(x + 4, row, LEFT - 6, ROW - 1, i, notOut);
    const color = notOut ? COLORS.white : COLORS.cream;
    const more = { color: notOut ? COLORS.white : COLORS.dim };
    drawText(`${b.p.name.toUpperCase()}${notOut ? "*" : ""}`, x + 12, row + 4, { color });
    // The dismissal has to fit before the runs column.
    const how = b.out ? b.how.toUpperCase() : notOut ? "NOT OUT" : "";
    drawText(how.length > 19 ? how.slice(0, 18) + "." : how, x + 158, row + 4, more);
    drawText(String(b.runs), cols.r, row + 4, { color, align: "right" });
    for (const [k, value] of Object.entries({ b: b.balls, fours: b.fours, sixes: b.sixes }))
      drawText(String(value), cols[k], row + 4, { ...more, align: "right" });
  };
  batted.forEach((b, i) => comingIn(ctx, t, i, () => batter(b, i)));
  const row = top + 11 + batted.length * ROW;
  const e = inn.extras;
  drawText(`EXTRAS ${e.b + e.lb + e.w + e.nb} (B ${e.b}, LB ${e.lb}, W ${e.w}, NB ${e.nb})`, x + 12, row + 4, {
    ...TEXT.secondary,
  });
  const said = letOffs(batted).slice(0, 2);
  said.forEach((line, n) => drawText(line, x + 12, row + 17 + n * 10, { ...TEXT.highlight }));
  if (!inn.fow.length) return;
  const fow = wrapText("FOW: " + inn.fow.map((f) => `${f.score}-${f.wkt} (${f.name})`).join(", "), 62);
  fow
    .slice(0, 3 - said.length)
    .forEach((line, n) => drawText(line, x + 12, row + 17 + (n + said.length) * 10, { ...TEXT.secondary }));
}

/** Who was dropped, on what, and what it cost: as many to a line as fit whole. */
function letOffs(batted) {
  const lines = [];
  for (const b of batted.filter((one) => one.drops?.length)) {
    const words = `${b.p.short.toUpperCase()} ${dropStory(b)}`;
    const together = `${lines.at(-1)}   ${words}`;
    if (lines.length && together.length <= 62) lines[lines.length - 1] = together;
    else lines.push(words);
  }
  return lines;
}

function drawBowling(inn, x, y, w, t) {
  ctx.fillStyle = "rgba(170,196,240,0.35)";
  ctx.fillRect(x - 7, y, 1, 250);
  const cols = { o: x + 119, m: x + 139, r: x + 160, w: x + w - 6 };
  drawText("BOWLER", x + 4, y, { ...TEXT.header });
  for (const [k, label] of Object.entries({ o: "O", m: "M", r: "R", w: "W" }))
    drawText(label, cols[k], y, { align: "right", ...TEXT.header });
  // A long innings uses a lot of bowlers: their rows close up to leave the conditions their room.
  const bowled = inn.bowl.filter((b) => b.balls);
  const step = bowled.length > 7 ? 13 : ROW;
  const bowler = (b, i) => {
    const row = y + 11 + i * step;
    drawStripe(x, row, w, step - 1, i);
    drawText(b.p.short.toUpperCase(), x + 4, row + 4, { ...TEXT.body });
    drawText(inn.bowlerOvers(b), cols.o, row + 4, { ...TEXT.body, align: "right" });
    drawText(String(b.maidens), cols.m, row + 4, { ...TEXT.secondary, align: "right" });
    drawText(String(b.runs), cols.r, row + 4, { ...TEXT.body, align: "right" });
    drawText(String(b.wkts), cols.w, row + 4, { ...TEXT.highlight, align: "right" });
  };
  bowled.forEach((b, i) => comingIn(ctx, t, i, () => bowler(b, i), 18));
  const row = y + 11 + bowled.length * step;
  const { ball, pitch } = inn;
  drawText("CONDITIONS", x + 4, row + 10, { ...TEXT.section });
  drawText(`${pitch.type.name}: ${pitchLook(pitch)}`, x + 4, row + 22, { ...TEXT.body });
  drawText(`BALL ${ball.number}: ${ball.overs.toFixed(1)} OV, ${ball.label}`, x + 4, row + 33, { ...TEXT.body });
  const parts = { WEAR: pitch.wear, HARD: ball.hardness, SHINE: ball.shine, ROUGH: ball.rough, REVERSE: ball.reverse };
  Object.entries(parts).forEach(([name, value], n) => {
    const at = row + 47 + n * 12;
    drawText(name, x + 4, at, { ...TEXT.secondary });
    drawCells(x + 58, at, 92, 7, glide(`card ${name}`, value, { rate: 6, from: 0 }), {
      cells: 14,
      color: n ? "#5fe0ff" : "#ffb020",
    });
    drawText((value * 100).toFixed(0), cols.w, at, { ...TEXT.body, align: "right" });
  });
}
