import { crowdLife } from "./crowd-life.js";
import { load, save } from "../engine/storage.js";
import { createPoster } from "../render/poster/poster.js";
import { canBuild } from "../render/poster/poster-ground.js";
import { inksFor } from "../render/poster/inks.js";
import { y2kInksFor } from "../render/y2k/y2k-inks.js";
import { effectsSetting } from "./effects-auto.js";
import { posterFailed, posterWanted, y2kWanted } from "./look-setting.js";
import { raining } from "./match-light.js";
import { bowlingEnd } from "./venue-view.js";

/**
 * The match's printer for the poster look (render/poster/): which one, how fine a print, and what it's told
 * about the ground and the light.
 */

/** The printer in use: { map, quality, poster } (poster null if this browser can't). */
let press = null;

/** The look's own print ("full" or "y2k"), or its lighter one on SIMPLE effects, or where AUTO has found the full print too slow (watchPace). */
function quality() {
  const setting = effectsSetting();
  if (y2kWanted()) return setting === "auto" ? load("y2kAuto", "y2k") : setting === "full" ? "y2k" : "y2kLight";
  if (setting === "auto") return load("posterAuto", "full");
  return setting === "full" ? "full" : "light";
}

/** How many times finer than the 640 x 360 frame the words and panels are printed, at most (engine/screen.js setPrinted). */
export const lettersFineness = () => (quality() === "full" || quality() === "y2k" ? 3 : 2);

export function pressFor(map) {
  const q = quality();
  if (press?.map !== map || press.quality !== q || press.poster?.lost) {
    press?.poster?.close();
    press = { map, quality: q, poster: createPoster(map, q) };
    if (!press.poster) posterFailed();
  }
  return press.poster;
}

/** Is this match in the poster look? */
export function posterOn(scene) {
  const map = scene.ground?.venue;
  return posterWanted() && canBuild(map) && !!pressFor(map);
}

const inksNow = (...light) => (y2kWanted() ? y2kInksFor(...light) : inksFor(...light));

/** A view of a map's ground with nothing going on: at `time`, on a fresh `pitch`, in fair weather. */
export const viewFor = (map, { time, pitch }) => ({
  key: `cover ${time} ${pitch}`,
  time,
  rough: [],
  cracks: pitch === "cracked",
  inks: inksNow(time, "sunny", pitch, map.name),
});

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
  // Rain has stopped play: the covers are on.
  const covered = scene.phase === "rain";
  const key = [y2kWanted(), time, weather, fromBowler, turned, type, covered, ...rough.map((r) => r.strength)].join();
  if (lastView?.key !== key)
    lastView = {
      key,
      fromBowler,
      way: fromBowler ? -1 : 1,
      turned,
      time,
      rough,
      cracks: type === "cracked",
      covered,
      inks: inksNow(time, weather, type, scene.ground.venue.name),
    };
  const wet = raining(scene) ? scene.now : 0;
  // A replay fills the frame: there's no scoreboard over its foot.
  const crowd = y2kWanted() ? crowdLife(scene) : undefined;
  return { ...lastView, crowd, wet, smear: scene.replaying ? 0.4 : 0, rows: scene.replaying ? 360 : undefined };
}

// --- AUTO: is the full print too much for this machine? ---

/** Frames left out while it settles, then frames timed; slower than this (ms, most of them) steps it down. */
const SETTLE = 40;
const SAMPLE = 100;
const SLOW_MS = 21;
/** What each full print steps down to: the setting it's remembered in, and the lighter one. */
const STEPS = { full: ["posterAuto", "light"], y2k: ["y2kAuto", "y2kLight"] };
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
  if (effectsSetting() !== "auto" || !STEPS[press.quality] || press.paced?.[kind] || gap > 100) return;
  gaps[kind].push(gap);
  if (gaps[kind].length < SETTLE + SAMPLE) return;
  press.paced = { ...press.paced, [kind]: true };
  const timed = gaps[kind].slice(SETTLE).sort((a, b) => a - b);
  gaps[kind] = [];
  if (timed[SAMPLE >> 1] > SLOW_MS) save(...STEPS[press.quality]);
}
