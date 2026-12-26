import { COLORS, fillRect, fillPolygon, drawPanel, printed } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { drawTeamFlag, FLAG_SIZE } from "./team-flag.js";
import { styleName } from "../sim/teams.js";
import { bladeLabel } from "../sim/bats.js";
import { playerRating, teamRatings } from "../sim/ratings.js";
import { TEXT, touchScreen } from "./text-styles.js";
import { tapZone } from "../engine/taps.js";

/** A team sheet's size on the team-selection screen (scenes/menu-teams.js). */
export const SHEET = { w: 316, h: 216 };
/** Where each column starts, from the sheet's left edge. */
export const COLUMNS = { number: 10, name: 26, hand: 152, rating: 167, bat: 183, role: 219 };

/** The poster look's typeface runs wider in figures. */
const PRINTED_COLUMNS = { ...COLUMNS, name: 25, hand: 150, rating: 167, bat: 184, role: 222 };

const ROW = 14;

/** A player's job on the sheet: keeper, his bowling, or batter. */
/** A rating's colour: gold for the best, cream for the solid, dim below. */
const ratingColour = (r) => (r >= 85 ? COLORS.gold : r >= 70 ? COLORS.cream : COLORS.dim);

function roleOf(p) {
  if (p.keeper) return "KEEPER";
  if (p.bowl) return styleName(p.bowl);
  return "BATTER";
}

/**
 * One side's sheet: who it is (YOU, OPPONENTS), the flag and name, and the XI in batting order with each
 * player's hand, his rating out of 100 (sim/ratings.js), his bat (weight in kg, + big edges, L or S a long or
 * short handle: sim/bats.js) and job, and the side's BAT and BOWL ratings by the name. `active` is the side the arrows change, shown with its arrows and a bright edge.
 * `marks` ({ index: colour }) lights players' rows: practice's batter and bowler.
 */
export function drawTeamSheet(team, x, y, { label, active, now, marks = {}, side = null }) {
  const { w, h } = SHEET;
  drawPanel(x, y, w, h, active ? "#12321f" : "#0d2318", active ? COLORS.gold : COLORS.gold2);
  // A tap anywhere on it brings the next team, and on its left-hand arrow the one before.
  if (side !== null) {
    tapZone(x, y, w, h, { side, dir: 1 });
    tapZone(x, y - 6, w / 2, 40, { side, dir: -1 });
    if (touchScreen())
      for (const way of [-1, 1])
        fillPolygon(
          [
            { x: x + w / 2 + way * 74, y: y + 5 },
            { x: x + w / 2 + way * 74, y: y + 17 },
            { x: x + w / 2 + way * 84, y: y + 11 },
          ],
          COLORS.gold,
        );
  }
  drawText(label, x + w / 2, y + 7, { align: "center", color: active ? COLORS.gold : COLORS.dim });
  drawTeamFlag(team, x + 14, y + 20);
  drawText(team.name.toUpperCase(), x + 14 + FLAG_SIZE.w + 10, y + 24, { ...TEXT.bigValue });
  const r = teamRatings(team);
  drawText(`BAT ${r.bat}  BOWL ${r.bowl}`, x + w - 16, y + 28, { align: "right", ...TEXT.body });
  if (active && !touchScreen() && Math.floor(now * 2) % 2 === 0) {
    // Up and down change the team: a small arrow above and below, left of the flag.
    const ax = x + 7;
    fillPolygon(
      [
        { x: ax - 3, y: y + 25 },
        { x: ax + 3, y: y + 25 },
        { x: ax, y: y + 21 },
      ],
      TEXT.highlight.color,
    );
    fillPolygon(
      [
        { x: ax - 3, y: y + 30 },
        { x: ax + 3, y: y + 30 },
        { x: ax, y: y + 34 },
      ],
      TEXT.highlight.color,
    );
  }
  const at = printed() ? PRINTED_COLUMNS : COLUMNS;
  const top = y + 50;
  fillRect(x + 8, top - 5, w - 16, 1, "#2c6b45");
  team.players.forEach((p, i) => {
    const row = top + i * ROW;
    const left = p.hand === "left";
    if (marks[i]) fillRect(x + 6, row - 3, w - 12, ROW - 1, marks[i]);
    drawText(String(i + 1), x + at.number + 11, row, { align: "right", ...TEXT.secondary });
    drawText(p.name.toUpperCase(), x + at.name, row, { ...TEXT.body });
    if (p.captain) drawText("C", x + at.hand - 4, row, { align: "right", color: COLORS.gold });
    drawText(left ? "LH" : "RH", x + at.hand, row, { color: left ? COLORS.gold : COLORS.dim });
    const rating = playerRating(p);
    drawText(String(rating), x + at.rating, row, { color: ratingColour(rating) });
    if (p.blade) drawText(bladeLabel(p.blade), x + at.bat, row, { ...TEXT.body });
    drawText(roleOf(p), x + at.role, row, { color: p.keeper ? COLORS.gold : COLORS.dim });
  });
}
