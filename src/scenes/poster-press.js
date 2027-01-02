import { closeLens } from "../render/poster/lens.js";
import { pitchPrint, usualPitchPrint } from "../render/poster/pitch-print.js";
import { crowdLife } from "./crowd-life.js";
import { shownWidth } from "../engine/screen.js";
import { load, save } from "../engine/storage.js";
import { Pace } from "../engine/pace.js";
import { createPoster } from "../render/poster/poster.js";
import { y2kInksFor } from "../render/y2k/y2k-inks.js";
import { KEPT_AS, pictureSetting } from "./picture-setting.js";
import { raining } from "./match-light.js";
import { MID_PITCH } from "../sim/geometry.js";
import { bowlingEnd } from "./venue-view.js";

/**
 * The match's printer (render/poster/): which one, how fine a print, and what it's told
 * about the ground and the light.
 */

/** The printer in use: { map, quality, poster } (poster null if this browser can't). */
let press = null;

/** How finely it draws (render/poster/poster.js): in full, or lightly for PICTURE: SMOOTH. */
function quality() {
  return pictureSetting() === "simple" ? "light" : "sharp";
}

/** How wide a picture AUTO may print, biggest first, and the one it starts with. */
const WIDTHS = [1920, 1600, 1280, 1066, 854, 640];
const START = 1280;
/** On a phone: an iPhone 14 Pro Max manages about 50 frames a second at this, 40 at the next and 20 at 1280. */
const PHONE_START = 854;
const onPhone = () => matchMedia("(pointer: coarse)").matches;
const start = () => (onPhone() ? PHONE_START : START);
/** AUTO's sizes here: none wider than the window can show, nor than a phone's battery would like. */
function widths() {
  const shown = shownWidth();
  const most = onPhone() ? START : shown;
  return WIDTHS.filter((w) => w <= Math.max(START, most * 1.05));
}
/** How many times finer than the 640 x 360 frame the words and panels are printed, at most (engine/screen.js setFineness). */
export const lettersFineness = () =>
  press?.pace ? (press.sizes[press.pace.size] > 854 ? 3 : 2) : pictureSetting() === "simple" ? 2 : 3;

/** The graphics card can be taken away for a moment (another app, a phone waking): how long before asking again (ms). */
const TRY_AGAIN = 1500;

/** Where the match is between balls: a change of picture size, which shows, is kept for then. (A menu's never too soon.) */
const BETWEEN = new Set([undefined, "ready", "setup", "chooseBowler", "forecast", "overEnd", "inningsEnd", "return"]);

/** How wide a picture it's drawing now (px), and which kind the last was. */
export const pictureNow = () => ({ width: press?.poster?.q.base ?? 0, kind: last.kind });

/** The printer for `map`, or null while there isn't one to be had. */
export function pressFor(map) {
  const q = quality();
  if (
    press?.map !== map ||
    press.quality !== q ||
    !!press.pace !== (pictureSetting() === "auto") ||
    (press.poster ? press.poster.lost : performance.now() > press.tryAt)
  ) {
    press?.poster?.close();
    press = { map, quality: q };
    if (pictureSetting() === "auto") {
      const sizes = widths();
      const kept = sizes.indexOf(load(KEPT_AS, start()));
      press.sizes = sizes;
      press.pace = new Pace(kept < 0 ? sizes.indexOf(start()) : kept, sizes.length);
    }
    press.poster = createPoster(map, q, press.sizes?.[press.pace.size]);
    if (!press.poster) press.tryAt = performance.now() + TRY_AGAIN;
  }
  return press.poster;
}

/** A view of a map's ground with nothing going on: at `time`, on a fresh `pitch`, in fair weather. */
export const viewFor = (map, { time, pitch }) => ({
  key: `cover ${time} ${pitch}`,
  time,
  rough: [],
  pitch: usualPitchPrint(pitch),
  inks: y2kInksFor(time, "sunny", pitch, map.name),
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
      inks: y2kInksFor(time, weather, print, scene.ground.venue.name),
    };
  const wet = raining(scene) ? scene.now : 0;
  const crowd = crowdLife(scene);
  return { ...lastView, crowd, wet, smear: scene.replaying ? 0.4 : 0 };
}

/** Somebody in the thick of the crowd towards `ball` (the world), or null if this ground's crowd isn't made to be seen close up. */
export function fansNear(scene, ball) {
  const turned = bowlingEnd(scene) === 1 ? -1 : 1;
  const world = ({ x, y, z }) => ({ x: x * turned, y, z: MID_PITCH + (z - MID_PITCH) * turned });
  const groups = pressFor(scene.ground.venue)?.extras.groups.map(world) ?? [];
  const off = (g) => Math.hypot(g.x - ball.x, g.z - ball.z);
  return groups.sort((a, b) => off(a) - off(b))[0] ?? null;
}

// --- AUTO: how big a picture can this machine print smoothly? (engine/pace.js) ---

let last = { at: 0, kind: null };

/** Called after each print: `kind` "still" for the close view, "moving" for a moving camera, in this `phase` of a match. */
export function watchPace(kind, phase) {
  const now = performance.now();
  const gap = now - last.at;
  last = { at: now, kind };
  if (!press.pace) return;
  const size = press.pace.tick(gap, kind, BETWEEN.has(phase));
  if (size === null) return;
  press.poster.resize(press.sizes[size]);
  save(KEPT_AS, press.sizes[size]);
}
