import { COLORS, ctx, fillPolygon } from "../../engine/screen.js";
import { drawText, textWidth } from "../../engine/text.js";
import { bladeLabel } from "../../sim/bats.js";
import { playerRating, teamRatings } from "../../sim/ratings.js";
import { styleName } from "../../sim/teams.js";
import { drawTeamFlag } from "../team-flag.js";
import { TEXT, touchScreen } from "../text-styles.js";
import { tapZone } from "../../engine/taps.js";
import { changed, comingIn, glide, opened } from "./y2k-motion.js";
import { drawCells, drawBox, drawMetal, drawStripe } from "./y2k-parts.js";

/**
 * The Y2K look's team sheet: narrow enough for two with their best players standing between them. Everything the
 * other looks' sheet has (render/team-sheet.js), with the side's ratings and each player's as meters.
 */

export const Y2K_SHEET = { w: 226, h: 256 };
const ROW = 16;
const TOP = 74;

const ratingColour = (r) => (r >= 85 ? COLORS.gold : r >= 70 ? COLORS.cream : COLORS.dim);
/** "S. SMOTH", or only the surname if that's all there's room for. */
const initialled = (name, room = 94) => {
  const [first, ...rest] = name.toUpperCase().split(" ");
  const last = rest.join(" ");
  if (!last) return first;
  const short = `${first[0]}. ${last}`;
  return textWidth(short) > room ? last : short;
};
const jobOf = (p) =>
  p.keeper ? "KEEPER" : p.bowl ? styleName(p.bowl).replace("LEFT-ARM", "LA").replace("LA MEDIUM", "LA MED") : "BATTER";

/** `active`: the side the arrows change. `marks` ({ index: colour }) lights players' rows, as practice does. */
export function drawY2kSheet(team, x, y, { label, active = false, now = 0, marks = {}, side = null }) {
  const { w, h } = Y2K_SHEET;
  drawBox(x, y, w, h, label);
  // A tap anywhere on it brings the next team, and on the first of its two arrows the one before.
  if (side !== null) drawSideTaps(x, y, w, h, side, active);
  if (active) {
    ctx.strokeStyle = "#ff7a10";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
    if (!touchScreen()) drawPicker(x + w - 14, y + 8, now);
  }
  // A new team's players come in one after another.
  const t = Math.min(opened(`sheet ${label}`), changed(`team ${label}`, team.name).t);
  drawTeamFlag(team, x + 10, y + 22);
  // As big as fits: a club's name is longer than a country's.
  const name = team.name.toUpperCase();
  const caps = Math.min(13, (13 * 152) / (textWidth(name, 2) * 1.12));
  drawMetal(name, x + 54, y + 38, caps);
  const { bat, bowl } = teamRatings(team);
  for (const [i, [what, value]] of [
    ["BAT", bat],
    ["BOWL", bowl],
  ].entries()) {
    const left = x + 10 + i * 106;
    drawText(what, left, y + 51, { ...TEXT.secondary });
    drawCells(left + (i ? 32 : 28), y + 51, 48, 7, glide(`${label} ${what}`, value / 100, { rate: 9, from: 0 }), {
      cells: 7,
      color: i ? "#b6ff3a" : "#5fe0ff",
    });
    drawText(String(value), left + 98, y + 51, { align: "right", ...TEXT.value });
  }
  const player = (p, i) => {
    const row = y + TOP + i * ROW;
    drawStripe(x + 2, row - 5, w - 4, ROW, i);
    if (marks[i]) {
      ctx.fillStyle = marks[i];
      ctx.fillRect(x + 2, row - 5, w - 4, ROW);
    }
    const left = p.hand === "left";
    drawText(String(i + 1), x + 17, row, { align: "right", ...TEXT.secondary });
    drawText(initialled(p.name, p.captain ? 84 : 94), x + 21, row, { ...TEXT.body });
    if (p.captain) drawText("C", x + 116, row, { align: "right", color: COLORS.gold });
    const rating = playerRating(p);
    drawText(left ? "L" : "R", x + 121, row, { color: left ? COLORS.gold : COLORS.dim });
    drawText(String(rating), x + 129, row, { color: ratingColour(rating) });
    drawCells(x + 129, row + 8.5, 13, 1.6, rating / 100, { cells: 1, color: rating >= 85 ? "#ffb020" : "#5fe0ff" });
    if (p.blade) drawText(bladeLabel(p.blade), x + 145, row, { ...TEXT.secondary });
    drawText(jobOf(p), x + w - 6, row, { align: "right", color: p.keeper ? COLORS.gold : COLORS.dim });
  };
  team.players.forEach((p, i) => comingIn(ctx, t, i, () => player(p, i), x < 320 ? -18 : 18));
}

function drawSideTaps(x, y, w, h, side, active) {
  tapZone(x, y, w, h, { side, dir: 1 });
  tapZone(x + w - 74, y - 6, 38, 52, { side, dir: -1 });
  if (!touchScreen()) return;
  for (const way of [-1, 1]) {
    const at = x + w - (way < 0 ? 52 : 18);
    fillPolygon(
      [
        { x: at - way * 5, y: y + 2 },
        { x: at - way * 5, y: y + 14 },
        { x: at + way * 6, y: y + 8 },
      ],
      active ? COLORS.gold : COLORS.white,
    );
  }
}

/** Up and down change the team. */
function drawPicker(x, y, now) {
  const nudge = 1 + Math.sin(now * 7);
  for (const way of [-1, 1])
    fillPolygon(
      [
        { x: x - 4, y: y + way * (1.5 + nudge / 2) },
        { x: x + 4, y: y + way * (1.5 + nudge / 2) },
        { x, y: y + way * (5.5 + nudge / 2) },
      ],
      COLORS.gold,
    );
}

/** All but the first name: DE ZORZ. */
const surname = (name) => name.toUpperCase().split(" ").slice(1).join(" ") || name.toUpperCase();

/** Between the two: who's standing there, and that they're against each other. */
export function drawVersus(names) {
  drawMetal("VS", 320, 84, 22, { palette: "gold", align: "center" });
  names.forEach((name, i) =>
    drawText(surname(name), 281 + i * 78, 298, {
      align: "center",
      ...TEXT.value,
      outline: COLORS.shade,
    }),
  );
}
