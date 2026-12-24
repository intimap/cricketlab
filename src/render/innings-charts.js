import { COLORS, fillRect, fillCircle, drawLine, drawPanel, strokeEllipse } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { BOUNDARY, MID_PITCH, PITCH_LENGTH } from "../sim/geometry.js";
import { chartBalls, wagonShots, sideSplit, insideRope } from "../sim/innings-charts.js";
import { drawPitchMap } from "./pitch-map.js";
import { TEXT } from "./text-styles.js";
import { drawPanelTitle } from "./panel-title.js";

/**
 * The scorecard's CHARTS page: the wagon wheel (where the runs went) and the pitch map (where the balls
 * landed) for the whole innings, one batter or one bowler (sim/innings-charts.js keeps the balls).
 */

/** A shot's line colour: singles quiet, twos and threes brighter, fours gold, sixes pink, a wicket red. */
export function shotColour(b) {
  if (b.wicket) return COLORS.red;
  if (b.boundary === 6) return "#ff7ad9";
  if (b.boundary === 4) return COLORS.gold;
  return b.runs >= 2 ? COLORS.white : "#a9c7a0";
}

/** The wagon wheel: the ground from above, the bowler's end up, each scoring shot a line from the striker. */
export function drawWagonWheel(cx, cy, r, shots) {
  const k = r / BOUNDARY;
  const sx = (x) => cx + x * k;
  const sy = (z) => cy - (z - MID_PITCH) * k;
  fillCircle(cx, cy, r + 2, "#0a0a0a");
  fillCircle(cx, cy, r, "#2f6b33");
  fillCircle(cx, cy, r * 0.97, "#357739");
  // The fielding ring, about 27 m out.
  strokeEllipse(cx, cy, 30 * k, 30 * k, "rgba(244,236,208,0.35)");
  fillRect(sx(-1.5), sy(PITCH_LENGTH), 3 * k + 1, PITCH_LENGTH * k, "#b9a36a");
  // Wickets first, so boundaries draw over them; the line starts at the striker's crease.
  const order = [...shots].sort((a, b) => rank(a) - rank(b));
  for (const b of order) {
    const end = insideRope(b.reach);
    drawLine(sx(0), sy(1), sx(end.x), sy(end.z), 1, shotColour(b));
    if (b.wicket) {
      const ex = Math.round(sx(end.x));
      const ey = Math.round(sy(end.z));
      drawLine(ex - 2, ey - 2, ex + 2, ey + 2, 1, COLORS.red);
      drawLine(ex - 2, ey + 2, ex + 2, ey - 2, 1, COLORS.red);
    }
  }
  fillRect(sx(-0.3), sy(0) - 1, 2, 2, COLORS.cream);
}

const rank = (b) => (b.wicket ? 0 : b.boundary === 6 ? 4 : b.boundary === 4 ? 3 : b.runs >= 2 ? 2 : 1);

/** The pitch map's dots, from the chart's balls (already in the world's frame, so facing 1). */
const pitchDots = (balls) => balls.filter((b) => b.pitched).map((b) => ({ ...b.pitched, ...b }));

function stats(balls) {
  const legal = balls.filter((b) => !b.extra);
  const runs = balls.reduce((n, b) => n + b.runs, 0);
  return {
    balls: legal.length,
    runs,
    dots: legal.filter((b) => b.runs === 0).length,
    fours: balls.filter((b) => b.boundary === 4).length,
    sixes: balls.filter((b) => b.boundary === 6).length,
    wkts: balls.filter((b) => b.wicket).length,
    ...sideSplit(balls),
  };
}

/** What a filter is showing, in words. */
function filterTitle(filter) {
  if (filter.kind === "bat") return `${filter.label} BATTING`;
  if (filter.kind === "bowl") return `${filter.label} BOWLING`;
  return "WHOLE INNINGS";
}

/** The CHARTS page in the scorecard's box (x, y, w, h), for one filter (sim/innings-charts.js chartFilters). */
export function drawChartsPage(inn, x, y, w, h, title, filter) {
  drawPanel(x, y, w, h);
  drawPanelTitle(title, x + w / 2, y + 7);
  drawText(`< ${filterTitle(filter)} >`, x + w / 2, y + 26, { align: "center", ...TEXT.value });

  const balls = chartBalls(inn, filter);
  const r = 102;
  const cx = x + 150;
  const cy = y + 52 + r;
  drawWagonWheel(cx, cy, r, wagonShots(balls));
  drawText("WAGON WHEEL", cx, y + 40, { align: "center", ...TEXT.secondary });

  drawPitchMap(x + 300, y + 40, 120, h - 78, pitchDots(balls), { title: "PITCH MAP" });

  // The numbers beside the charts.
  const s = stats(balls);
  const sx = x + 436;
  let sy = y + 44;
  const line = (label, value, color = COLORS.cream) => {
    drawText(label, sx, sy, { ...TEXT.secondary });
    drawText(String(value), sx + 150, sy, { color, align: "right" });
    sy += 11;
  };
  line("RUNS OFF THE BAT", s.runs, COLORS.white);
  line("BALLS", s.balls);
  line("DOT BALLS", s.dots);
  line("FOURS", s.fours, COLORS.gold);
  line("SIXES", s.sixes, "#ff7ad9");
  line("WICKETS", s.wkts, COLORS.red);
  sy += 6;
  line("OFF SIDE", s.off);
  line("LEG SIDE", s.leg);
  sy += 8;
  // The two keys side by side.
  legend(
    "WAGON WHEEL",
    sx,
    sy,
    [
      ["1 RUN", "#a9c7a0"],
      ["2 OR 3", COLORS.white],
      ["FOUR", COLORS.gold],
      ["SIX", "#ff7ad9"],
      ["WICKET", COLORS.red],
    ],
    true,
  );
  legend(
    "PITCH MAP",
    sx + 84,
    sy,
    [
      ["DOT", COLORS.mint],
      ["RUNS", COLORS.cream],
      ["BOUNDARY", COLORS.gold],
      ["BEATEN", COLORS.blue],
      ["WICKET", COLORS.red],
    ],
    false,
  );
}

function legend(title, x, y, rows, lines) {
  drawText(title, x, y, { ...TEXT.section });
  for (const [i, [label, colour]] of rows.entries()) {
    const ry = y + 11 + i * 9;
    if (lines) fillRect(x, ry + 3, 10, 1, colour);
    else fillRect(x + 3, ry + 1, 4, 4, colour);
    drawText(label, x + 14, ry, { ...TEXT.secondary });
  }
}
