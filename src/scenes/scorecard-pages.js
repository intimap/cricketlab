import { keys } from "../engine/input.js";
import { COLORS } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { drawScorecard } from "../render/hud.js";
import { drawChartsPage } from "../render/innings-charts.js";
import { chartFilters } from "../sim/innings-charts.js";
import { TEXT, hint } from "../render/text-styles.js";

/**
 * The scorecard's two pages, the card and the CHARTS (wagon wheel and pitch map): TAB or C flips them,
 * LEFT and RIGHT pick whose balls the charts show (everyone, a batter, a bowler). Used by the Esc menu's
 * SCORECARD and the end of an innings. Looking only: nothing here changes the match.
 */
export function scorecardPages() {
  return { page: "card", filter: 0 };
}

export function updateScorecardPages(pages, inn) {
  if (keys.pressed("Tab") || keys.pressed("KeyC")) pages.page = pages.page === "card" ? "charts" : "card";
  if (pages.page !== "charts") return;
  const n = chartFilters(inn).length;
  if (keys.pressed("ArrowRight")) pages.filter = (pages.filter + 1) % n;
  if (keys.pressed("ArrowLeft")) pages.filter = (pages.filter + n - 1) % n;
}

/** The page showing, in the scorecard's box, with the key for the other page in its corner. */
export function drawScorecardPages(pages, inn, x, y, w, h, title) {
  if (pages.page === "charts") {
    const filters = chartFilters(inn);
    drawChartsPage(inn, x, y, w, h, title, filters[pages.filter % filters.length]);
    drawText(hint(["TAB", "CARD", null]), x + w - 8, y + 8, { align: "right", ...TEXT.hint });
    drawText(hint(["LEFT / RIGHT", "WHOSE"]), x + 8, y + 8, { ...TEXT.hint });
  } else {
    drawScorecard(inn, x, y, w, h, title);
    drawText(hint(["TAB", "CHARTS", null]), x + w - 8, y + 8, { align: "right", ...TEXT.hint });
  }
}
