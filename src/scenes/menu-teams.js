import { WIDTH, COLORS } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { keys } from "../engine/input.js";
import { tapped } from "../engine/taps.js";
import { sfx } from "../engine/audio.js";
import { sideFor } from "../sim/formats.js";
import { TEAMS, TEAM_IDS } from "../sim/team-list.js";
import { drawTeamSheet, SHEET } from "../render/team-sheet.js";
import { HOME_GROUNDS } from "../render/home-grounds.js";
import { TEXT, touchScreen } from "../render/text-styles.js";
import { drawFootKeys, SIDE_KEYS } from "../render/foot-keys.js";

/**
 * The menu's team-selection page: your side on the left and the computer's on the right, each with its
 * flag and XI. Up and down pick a side, left and right change its team (never the same as the other's),
 * Enter goes on to where and when, Esc goes back. Takes the menu (scenes/menu.js). Changing your team
 * takes the match to its home ground, on the pitch that ground usually has (both still changeable).
 */

const SIDES = ["team", "opponent"];
const GAP = 6;
const TOP = 92;

/** A team's side for the match chosen, built once for showing (sim/team-list.js builds a fresh one for each match). */
const shown = new Map();
export const squad = (id, cfg) => {
  const side = sideFor(cfg);
  const key = `${id} ${side}`;
  if (!shown.has(key)) shown.set(key, (TEAMS[id] ?? TEAMS.AUS)(side));
  return shown.get(key);
};

export function updateTeams(menu) {
  const cfg = menu.cfg;
  menu.side ??= 0;
  // Practice may have made your squad the computer's side: it takes the next one.
  if (cfg.opponent === cfg.team) cfg.opponent = TEAM_IDS[(TEAM_IDS.indexOf(cfg.team) + 1) % TEAM_IDS.length];
  // Left and right pick a side (yours on the left), as the panels sit; up and down change its team.
  // (A tap on a side does both at once.)
  const tap = tapped();
  const side =
    tap?.side ??
    (keys.pressed("Tab") ? 1 - menu.side : keys.pressed("ArrowLeft") ? 0 : keys.pressed("ArrowRight") ? 1 : menu.side);
  if (side !== menu.side) {
    menu.side = side;
    sfx.click();
  }
  const dir = keys.pressed("ArrowDown") ? 1 : keys.pressed("ArrowUp") ? -1 : (tap?.dir ?? 0);
  if (dir) {
    const key = SIDES[menu.side];
    const other = cfg[SIDES[1 - menu.side]];
    // Round the teams, stepping over the one the other side has.
    let i = TEAM_IDS.indexOf(cfg[key]);
    do i = (i + dir + TEAM_IDS.length) % TEAM_IDS.length;
    while (TEAM_IDS[i] === other);
    cfg[key] = TEAM_IDS[i];
    if (key === "team") playAtHome(cfg);
    sfx.click();
  }
  if (keys.pressed("Escape")) return menu.turn("game", "next");
  if (keys.pressed("Enter") || keys.pressed("Space")) {
    sfx.click();
    menu.turn("setup", "start");
  }
}

/** Your team's home ground, and the pitch it usually has. */
export function playAtHome(cfg) {
  const home = HOME_GROUNDS[cfg.team];
  if (!home) return;
  cfg.ground = home.id;
  cfg.pitch = home.pitch ?? "green";
}

export function drawTeams(menu) {
  const cfg = menu.cfg;
  const left = (WIDTH - 2 * SHEET.w - GAP) / 2;
  const labels = menu.practice ? ["YOUR SIDE", "FACING"] : ["YOU", "THE COMPUTER"];
  SIDES.forEach((key, i) =>
    drawTeamSheet(squad(cfg[key], cfg), left + i * (SHEET.w + GAP), TOP, {
      label: labels[i],
      active: menu.side === i,
      now: menu.t,
      side: i,
    }),
  );
  drawFootKeys(SIDE_KEYS, WIDTH / 2, TOP + SHEET.h + 10, TEXT.hint);
  drawText(
    "RATING /100 (BAT OR BOWL)   BAT: WEIGHT (KG)  + BIG EDGES  L / S HANDLE",
    touchScreen() ? 8 : WIDTH / 2,
    TOP + SHEET.h + 22,
    {
      align: touchScreen() ? "left" : "center",
      ...TEXT.secondary,
    },
  );
}
