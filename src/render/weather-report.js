import { WIDTH, COLORS, drawPanel } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { drawWeatherIcon, ICON } from "./weather-icon.js";
import { TEXT, hint } from "./text-styles.js";
import { drawPanelTitle } from "./panel-title.js";

const PANEL = { x: 150, y: 34, w: 340, h: 196 };

/**
 * The weather report before play (and each morning of a Test), clear of the commentators' box in the bottom
 * left. report: { title, ground, id, name, sky, temp, wind, effects: [..], rain (or ""), status (or "") }.
 */
export function drawWeatherReport(report, now) {
  const { x, y, w, h } = PANEL;
  const mid = x + w / 2;
  drawPanel(x, y, w, h, "rgba(10,28,18,0.94)", COLORS.gold2);
  drawPanelTitle(report.title, mid, y + 8);
  drawText(report.ground, mid, y + 26, { align: "center", ...TEXT.secondary });
  // The icon large on the left, the weather beside it.
  drawWeatherIcon(report.id, x + 22, y + 44, 3);
  const tx = x + 22 + ICON.w * 3 + 16;
  drawText(report.name, tx, y + 46, { ...TEXT.bigValue });
  drawText(`${report.sky}, ${report.temp}C`, tx, y + 62, { ...TEXT.body });
  drawText(report.wind, tx, y + 73, { ...TEXT.body });
  let row = y + 92;
  drawText("CONDITIONS", x + 22, row, { ...TEXT.section });
  for (const line of report.effects) {
    row += 11;
    drawText(`- ${line}`, x + 22, row, { ...TEXT.body });
  }
  if (report.rain) {
    row += 15;
    drawText(report.rain, x + 22, row, { ...TEXT.read });
  }
  if (report.status) drawText(report.status, mid, y + h - 30, { align: "center", ...TEXT.value });
  if (Math.floor(now * 2) % 2 === 0) drawText(hint(["SPACE", "PLAY"]), mid, y + h - 14, { align: "center", ...TEXT.cta });
}

/** Rain has stopped play: what it has cost (scenes/match-rain.js), at the top, clear of the commentators. */
export function drawRainReport(report, now) {
  const w = 316;
  const h = 34 + report.lines.length * 12 + 16;
  const x = (WIDTH - w) / 2;
  const y = 30;
  drawPanel(x, y, w, h, "rgba(10,20,28,0.92)", COLORS.blue);
  drawWeatherIcon("rain", x + 10, y + 8, 1);
  drawText("RAIN STOPS PLAY", WIDTH / 2, y + 8, { align: "center", ...TEXT.bigValue });
  report.lines.forEach((line, i) => drawText(line, WIDTH / 2, y + 30 + i * 12, { align: "center", ...TEXT.body }));
  if (Math.floor(now * 2) % 2 === 0) drawText(report.prompt, WIDTH / 2, y + h - 12, { align: "center", ...TEXT.highlight });
}

export { PANEL as WEATHER_REPORT_PANEL };
