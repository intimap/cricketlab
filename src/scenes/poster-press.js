import { closeLens } from "../render/poster/lens.js";
import { pitchPrint, usualPitchPrint } from "../render/poster/pitch-print.js";
import { crowdLife } from "./crowd-life.js";
import { shownWidth } from "../engine/screen.js";
import { load, save } from "../engine/storage.js";
import { Pace } from "../engine/pace.js";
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

/** The look's own print ("full" or "y2k"), or its lighter one on SIMPLE effects. */
function quality() {
  const light = effectsSetting() === "simple";
  return y2kWanted() ? (light ? "y2kLight" : "y2k") : light ? "light" : "full";
}

/** How wide a picture AUTO may print, biggest first, and the one it starts with. */
const WIDTHS = [1920, 1600, 1280, 1066, 854, 640];
const START = 1280;
/** AUTO's sizes here: none wider than the window can show, nor than a phone's battery would like. */
function widths() {
  const shown = shownWidth();
  const most = y2kWanted() && !matchMedia("(pointer: coarse)").matches ? shown : START;
  return WIDTHS.filter((w) => w <= Math.max(START, most * 1.05));
}
/** What AUTO last settled on for this look, kept by the browser. */
const keptAs = () => (y2kWanted() ? "y2kWidth" : "posterWidth");

/** How many times finer than the 640 x 360 frame the words and panels are printed, at most (engine/screen.js setPrinted). */
export const lettersFineness = () =>
  press?.pace ? (press.sizes[press.pace.size] > 854 ? 3 : 2) : effectsSetting() === "simple" ? 2 : 3;

export function pressFor(map) {
  const q = quality();
  if (press?.map !== map || press.quality !== q || !!press.pace !== (effectsSetting() === "auto") || press.poster?.lost) {
    press?.poster?.close();
    press = { map, quality: q };
    if (effectsSetting() === "auto") {
      const sizes = widths();
      const kept = sizes.indexOf(load(keptAs(), START));
      press.sizes = sizes;
      press.pace = new Pace(kept < 0 ? sizes.indexOf(START) : kept, sizes.length);
    }
    press.poster = createPoster(map, q, press.sizes?.[press.pace.size]);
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
  pitch: usualPitchPrint(pitch),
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
  const print = pitchPrint(pitch, turned ? 1 : 0);
  // Rain has stopped play: the covers are on.
  const covered = scene.phase === "rain";
  const key = [
    closeLens().depthGain,
    y2kWanted(),
    time,
    weather,
    fromBowler,
    turned,
    print.key,
    covered,
    ...rough.map((r) => r.strength),
  ].join();
  if (lastView?.key !== key)
    lastView = {
      key,
      fromBowler,
      way: fromBowler ? -1 : 1,
      turned,
      time,
      rough,
      pitch: print,
      covered,
      inks: inksNow(time, weather, print, scene.ground.venue.name),
    };
  const wet = raining(scene) ? scene.now : 0;
  const crowd = y2kWanted() ? crowdLife(scene) : undefined;
  return { ...lastView, crowd, wet, smear: scene.replaying ? 0.4 : 0 };
}

// --- AUTO: how big a picture can this machine print smoothly? (engine/pace.js) ---

let last = { at: 0, kind: null };

/** Called after each print: `kind` "still" for the close view, "moving" for a moving camera. */
export function watchPace(kind) {
  const now = performance.now();
  const gap = now - last.at;
  const cut = kind !== last.kind;
  last = { at: now, kind };
  if (!press.pace) return;
  const size = press.pace.tick(gap, cut);
  if (size === null) return;
  press.poster.resize(press.sizes[size]);
  save(keptAs(), press.sizes[size]);
}
