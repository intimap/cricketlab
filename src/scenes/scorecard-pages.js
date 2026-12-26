import { tapZone } from "../engine/taps.js";
import { drawChip } from "../render/chips.js";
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

/** The page showing, in the scorecard's box, with the button for the other under it. */
export function drawScorecardPages(pages, inn, x, y, w, h, title) {
  if (pages.page === "charts") {
    const filters = chartFilters(inn);
    drawChartsPage(inn, x, y, w, h, title, filters[pages.filter % filters.length]);
    drawText(hint(["LEFT / RIGHT", "WHOSE", null]), x + 8, y + 8, { ...TEXT.hint });
    // Whose balls: a tap either side of the name.
    tapZone(x + w / 2 - 110, y + 14, 110, 26, { key: "ArrowLeft" });
    tapZone(x + w / 2, y + 14, 110, 26, { key: "ArrowRight" });
  } else {
    drawScorecard(inn, x, y, w, h, title);
  }
  const other = pages.page === "card" ? "CHARTS" : "CARD";
  drawChip({ x: 10, y: y + h + 8, w: 90, h: 30, label: other, letter: "TAB", does: { key: "Tab" } });
}
