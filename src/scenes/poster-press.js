import { load, save } from "../engine/storage.js";
import { createPoster } from "../render/poster/poster.js";
import { canBuild } from "../render/poster/poster-ground.js";
import { inksFor } from "../render/poster/inks.js";
import { effectsSetting } from "./effects-auto.js";
import { posterWanted } from "./look-setting.js";
import { raining } from "./match-light.js";
import { bowlingEnd } from "./venue-view.js";

/**
 * The match's printer for the poster look (render/poster/): which one, how fine a print, and what it's told
 * about the ground and the light.
 */

/** The printer in use: { map, quality, poster } (poster null if this browser can't). */
let press = null;

/** "light" on SIMPLE effects, or where AUTO has found the full print too slow (watchPace). */
function quality() {
  const setting = effectsSetting();
  if (setting === "auto") return load("posterAuto", "full");
  return setting === "full" ? "full" : "light";
}

export function pressFor(map) {
  const q = quality();
  if (press?.map !== map || press.quality !== q || press.poster?.lost) {
    press?.poster?.close();
    press = { map, quality: q, poster: createPoster(map, q) };
  }
  return press.poster;
}

/** Is this match in the poster look? */
export function posterOn(scene) {
  const map = scene.ground?.venue;
  return posterWanted() && canBuild(map) && !!pressFor(map);
}
/** What the printer needs to know about the ground, the light and the camera's end. */
let lastView = null;
export function viewOf(scene, fromBowler) {
  const { pitch } = scene.inn;
  const time = scene.lightTime ?? scene.cfg.light;
  const weather = scene.match.weather?.id ?? "sunny";
  // The world's far end is the one the bowling's from, wherever it's watched from.
  const turned = bowlingEnd(scene) === 1;
  const rough = pitch.roughPatches.map((r) => ({ box: [r.x0, r.x1, r.z0, r.z1], strength: Math.round(r.strength * 10) / 10 }));
  const type = pitch.type.id ?? scene.cfg.pitch;
  const key = [time, weather, fromBowler, turned, type, ...rough.map((r) => r.strength)].join();
  if (lastView?.key !== key)
    lastView = {
      key,
      fromBowler,
      way: fromBowler ? -1 : 1,
      turned,
      time,
      rough,
      cracks: type === "cracked",
      inks: inksFor(time, weather, type, scene.ground.venue.name),
    };
  const wet = raining(scene) ? scene.now : 0;
  // A replay fills the frame: there's no scoreboard over its foot.
  return { ...lastView, wet, rows: scene.replaying ? 360 : undefined };
}

// --- AUTO: is the full print too much for this machine? ---

/** Frames left out while it settles, then frames timed; slower than this (ms, most of them) steps it down. */
const SETTLE = 40;
const SAMPLE = 100;
const SLOW_MS = 21;
const gaps = { still: [], moving: [] };
let lastAt = 0;

/**
 * The time between frames, as only that counts the graphics card's work too: for the close view and for a moving
 * camera, each decided once.
 */
export function watchPace(kind) {
  const now = performance.now();
  const gap = now - lastAt;
  lastAt = now;
  if (effectsSetting() !== "auto" || press.quality !== "full" || press.paced?.[kind] || gap > 100) return;
  gaps[kind].push(gap);
  if (gaps[kind].length < SETTLE + SAMPLE) return;
  press.paced = { ...press.paced, [kind]: true };
  const timed = gaps[kind].slice(SETTLE).sort((a, b) => a - b);
  gaps[kind] = [];
  if (timed[SAMPLE >> 1] > SLOW_MS) save("posterAuto", "light");
}
