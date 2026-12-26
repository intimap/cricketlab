/**
 * The day's wind: rolled with the weather (sim/weather.js), blowing one way over the ground all day. The bowling
 * changes ends each over, so what helps a hit down the ground one over holds it up the next. It moves balls
 * hit in the air (sim/ball-flight.js); the bowling's own swing is left to the ball and the cloud.
 */

/** How hard it blows (m/s, lightest to strongest) in each weather. */
const STRENGTH = { sunny: [0.5, 5], overcast: [1.5, 6], humid: [0, 3], hot: [0.5, 4.5], rain: [2.5, 7] };
/** Grounds that catch more of it, or less behind their stands. */
const EXPOSURE = { tussock: 1.4, bayside: 1.25, tradewinds: 1.25, kloof: 1.15, loughside: 1.25, saffron: 1.15 };

/** The day's wind at `ground`: { x, z }, the way it blows (m/s) as seen from the first over's end. */
export function rollWind(rng, weatherId, ground) {
  const [low, high] = STRENGTH[weatherId] ?? STRENGTH.sunny;
  const speed = rng.range(low, high) * (EXPOSURE[ground] ?? 1);
  const way = rng.range(0, 2 * Math.PI);
  return { x: Math.sin(way) * speed, z: Math.cos(way) * speed };
}

/** The wind for this over, turned round with the ends; null for none (the nets, no weather). */
export function windInOver(weather, overNo) {
  const w = weather?.wind;
  if (!w) return null;
  return overNo % 2 ? { x: -w.x, z: -w.z } : w;
}

export const windKmh = (wind) => Math.round(Math.hypot(wind.x, wind.z) * 3.6);

/** Less than this (km/h) is as good as calm. */
const CALM_BELOW = 5;
export const isCalm = (wind) => windKmh(wind) < CALM_BELOW;

/** For the report: "BREEZE, 14 KM/H". */
export function windText(wind) {
  const kmh = windKmh(wind);
  if (kmh < CALM_BELOW) return "NO WIND TO SPEAK OF";
  return `${kmh < 12 ? "LIGHT BREEZE" : kmh < 20 ? "BREEZE" : "STRONG WIND"}, ${kmh} KM/H`;
}
