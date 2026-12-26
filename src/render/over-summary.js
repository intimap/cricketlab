import { WIDTH, COLORS, drawPanel } from "../engine/screen.js";
import { drawText, wrapText } from "../engine/text.js";
import { drawPitchMap, pitchDotColour } from "./pitch-map.js";
import { TEXT, hint } from "./text-styles.js";
import { drawPanelTitle } from "./panel-title.js";

/** As many balls as there's room for beside the map. */
const MAX_SHOWN = 12;

/**
 * The end-of-over summary while the player bowls: the over ball by ball, where each pitched, and one line on
 * how it went (sim/over-review.js). Clear of the commentators' box in the bottom left.
 * summary: { title, tally (runs and wickets), dots, line, facing }.
 */
export function drawOverSummary(summary, now) {
  const w = 300;
  const h = 132;
  const x = (WIDTH - w) / 2 + 40;
  const y = 40;
  drawPanel(x, y, w, h, "rgba(10,28,18,0.94)", COLORS.gold2);
  drawPanelTitle(summary.title, x + 12, y + 6, { align: "left" });
  drawText(summary.tally, x + 12, y + 24, { ...TEXT.body });
  // The balls in order, coloured as on the map (the last of them, in an over that went on and on).
  summary.dots.slice(-MAX_SHOWN).forEach((d, i) => {
    const label = d.wicket ? "W" : d.extra ? "X" : String(d.runs);
    drawText(label, x + 14 + i * 14, y + 36, { color: pitchDotColour(d) });
  });
  wrapText(summary.line, 30).forEach((line, i) => drawText(line, x + 12, y + 52 + i * 11, { ...TEXT.body }));
  drawPitchMap(x + w - 92, y + 6, 84, h - 12, summary.dots, { title: "THE OVER", facing: summary.facing });
  if (Math.floor(now * 2) % 2 === 0) drawText(hint(["SPACE", "NEXT OVER"]), x + 12, y + h - 14, { ...TEXT.cta });
}
