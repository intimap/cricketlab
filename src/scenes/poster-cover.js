import { bleed, span } from "../engine/bleed.js";
import { WIDTH, HEIGHT, COLORS, ctx, fillRect } from "../engine/screen.js";
import { sampleGameBatterMotion } from "../render/batter/batter-motion-all.js";
import { UNITS_PER_METRE } from "../render/batter/batter-skeleton.js";
import { groundFor } from "../render/grounds.js";
import { playerKit } from "../render/kit.js";
import { pinhole } from "../render/poster/lens.js";
import { addStumps } from "../render/poster/poster-props.js";
import { teamKit } from "../render/skins.js";
import { CREASE, PITCH_LENGTH } from "../sim/geometry.js";
import { STRIKER_X } from "./batter-pose.js";
import { posterWanted, y2kWanted } from "./look-setting.js";
import { squad } from "./menu-teams.js";
import { addBatting } from "./poster-people.js";
import { pressFor, viewFor } from "./poster-press.js";
import { drawY2kBackdrop } from "./y2k-title.js";

/**
 * What's behind the menus, the season and the high scores: the painting, or in the poster look a poster of the
 * chosen ground at the chosen time with your side's opener driving in front of it. The poster is printed once and
 * kept, with the setup page's smaller picture of the ground (scenes/ground-preview.js), till the choice changes.
 */

/** The stroke, and how far past contact (s): the full flourish. */
const STROKE = { clip: "loftedStraightDrive", at: 0.34 };
/** The camera, on the grass down the pitch from him: he stands this far off (m) and to the right (px). */
const STAND_OFF = 4.1;
const TO_THE_RIGHT = 226;
const EYE = 0.98;
const FOCAL = 600;
const HORIZON = 186;
/** The paper's margin round the print (px). */
const MARGIN = 5;
/** A new choice is printed once it's stood this long (ms), so flicking through grounds doesn't stall. */
const SETTLED = 160;

let prints = null;
let wanted = { key: "", since: 0 };

/** A copy of a print, or of its `frame` only: without what a wide screen shows either side. */
const kept = (canvas, frame = false) => {
  const width = frame ? Math.round((canvas.width * WIDTH) / span().w) : canvas.width;
  const copy = Object.assign(document.createElement("canvas"), { width, height: canvas.height });
  copy.getContext("2d").drawImage(canvas, (width - canvas.width) / 2, 0);
  return copy;
};

/** The prints for the menu's choices: { cover, preview, fresh (they're for this choice) }, or null before the first. */
export function coverFor(cfg) {
  const key = [y2kWanted(), groundFor(cfg).name, cfg.light, cfg.pitch, cfg.team, bleed].join();
  const now = performance.now();
  if (key !== wanted.key) wanted = { key, since: now };
  if (prints?.key !== key && (!prints || now - wanted.since > SETTLED)) prints = print(cfg, key) ?? prints;
  return prints && { ...prints, fresh: prints.key === key };
}

function print(cfg, key) {
  const map = groundFor(cfg).venue;
  const poster = map && pressFor(map);
  if (!poster) return null;
  const { people } = poster;
  const base = viewFor(map, { time: cfg.light, pitch: cfg.pitch });
  people.clear();
  poster.casting = null;
  addStumps(people, 0, false);
  addStumps(people, PITCH_LENGTH, false);
  const preview = kept(poster.draw({ ...base, fromBowler: false, way: 1, turned: false, rows: HEIGHT }), true);

  people.clear();
  addStumps(people, 0, false);
  const team = squad(cfg.team, cfg);
  const kit = playerKit(teamKit(team, true), team.players[0]);
  const size = kit.height / 1.82 / UNITS_PER_METRE;
  addBatting(people, { pose: sampleGameBatterMotion(STROKE.clip, STROKE.at), kit, place: { x: STRIKER_X, z: CREASE, size } }, 1);
  const camera = pinhole({
    eye: { x: STRIKER_X + (TO_THE_RIGHT * STAND_OFF) / FOCAL, y: EYE, z: CREASE + STAND_OFF },
    forward: { x: 0, y: 0, z: -1 },
    right: { x: -1, y: 0, z: 0 },
    f: FOCAL,
    cy: HORIZON,
  });
  // From down the pitch, with the ground turned so the pavilion's behind him.
  const view = { ...base, way: -1, turned: true, camera, above: false, near: true, rows: HEIGHT };
  const cover = kept(poster.drawMoving({ ...view, shade: { centre: { x: 0, y: 0, z: CREASE }, half: 9 } }));
  return { key, cover, preview };
}

/** The backdrop under a page of `game`, darkened by `wash` (0..1) so the page can be read over it. */
export function drawBackdrop(game, wash) {
  if (y2kWanted() && drawY2kBackdrop(game, wash)) return;
  const print = posterWanted() ? coverFor(game.menu.cfg) : null;
  if (!print) {
    ctx.drawImage(game.images["menu-backdrop"], 0, 0, WIDTH, HEIGHT);
    fillRect(0, 0, WIDTH, HEIGHT, `rgba(6,18,10,${wash})`);
    return;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(print.cover, span().x, 0, span().w, HEIGHT);
  ctx.restore();
  if (wash) fillRect(0, 0, WIDTH, HEIGHT, `rgba(6,18,10,${wash})`);
  for (const [x, y, w, h] of [
    [0, 0, WIDTH, MARGIN],
    [0, HEIGHT - MARGIN, WIDTH, MARGIN],
    [-bleed, 0, MARGIN, HEIGHT],
    [WIDTH + bleed - MARGIN, 0, MARGIN, HEIGHT],
  ])
    fillRect(x, y, w, h, COLORS.cream);
}

/** The title page shows the poster whole, with a band along its foot for the small print. */
export function drawTitleBand() {
  if (y2kWanted()) return;
  fillRect(MARGIN - bleed, 339, span().w - 2 * MARGIN, HEIGHT - MARGIN - 339, COLORS.green);
  fillRect(MARGIN - bleed, 338, span().w - 2 * MARGIN, 1, COLORS.cream);
}
