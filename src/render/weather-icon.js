import { drawPanel } from "../engine/screen.js";
import { drawPosterWeather } from "./poster/poster-badges.js";

/** The weather icon's size in pixels at scale 1 (sim/weather.js ids). */
export const ICON = { w: 16, h: 12 };

/** A pixel weather icon (sunny, overcast, humid, hot, rain) with its top left at x, y, `px` screen pixels a dot. */
export function drawWeatherIcon(id, x, y, px = 1) {
  return drawPosterWeather(id, x, y, px);
}

/** The same icon on a small dark tile, so it reads over the ground (the HUD's, beside the score box). */
export function drawWeatherTile(id, x, y) {
  drawPanel(x, y, ICON.w + 6, ICON.h + 6, "rgba(10,28,18,0.85)", "#8a6d1f");
  drawWeatherIcon(id, x + 3, y + 3);
}
