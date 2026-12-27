import { keys } from "../engine/input.js";
import { tapped } from "../engine/taps.js";
import { sfx } from "../engine/audio.js";
import { TEAM_IDS } from "../sim/team-list.js";
import { fixPractice } from "../sim/practice.js";
import { squad } from "./menu-teams.js";
import { practiceRows, stepRow } from "./practice-rows.js";
import { menuKey } from "../render/text-styles.js";

/**
 * The menu's practice page (in place of choosing the teams): one squad, its sheet on the left with the batter
 * and bowler lit, and on the right whether you bat or bowl, the squad, who bats and who bowls and (batting)
 * what he bowls. Up and down pick a row, left and right change it, Enter goes on to where and when, Esc back.
 * The choices are kept in the menu's cfg (cfg.mode, cfg.team, cfg.practice) for createMatch (sim/formats.js).
 */

/** The sheet's lit rows: the batter gold, the bowler blue. */
const BAT_MARK = "#5a4a12";
const BOWL_MARK = "#1c3e5c";

/** The page's state: the menu's choices, the practice settings made good for the squad. */
function stateOf(cfg) {
  const team = squad(cfg.team, cfg);
  cfg.practice = fixPractice(cfg.practice ?? {}, team);
  return { settings: cfg.practice, team, mode: cfg.mode, pitch: cfg.pitch };
}

export function updatePractice(menu) {
  const cfg = menu.cfg;
  const rows = practiceRows(stateOf(cfg), "menu");
  menu.prow = Math.min(menu.prow ?? 0, rows.length - 1);
  if (keys.pressed("ArrowUp")) {
    menu.prow = (menu.prow + rows.length - 1) % rows.length;
    sfx.click();
  }
  if (keys.pressed("ArrowDown") || keys.pressed("Tab")) {
    menu.prow = (menu.prow + 1) % rows.length;
    sfx.click();
  }
  const tap = tapped();
  if (tap?.row < rows.length) menu.prow = tap.row;
  const dir = keys.pressed("ArrowRight") ? 1 : keys.pressed("ArrowLeft") ? -1 : (tap?.dir ?? 0);
  if (dir) {
    const key = rows[menu.prow][0];
    if (key === "mode") cfg.mode = cfg.mode === "bat" ? "bowl" : "bat";
    else if (key === "team") {
      cfg.team = TEAM_IDS[(TEAM_IDS.indexOf(cfg.team) + dir + TEAM_IDS.length) % TEAM_IDS.length];
      cfg.practice = fixPractice(cfg.practice, squad(cfg.team, cfg));
    } else cfg.practice = stepRow(stateOf(cfg), key, dir);
    sfx.click();
  }
  if (keys.pressed("Escape")) return menu.turn("game", "next");
  if (keys.pressed("Enter") || keys.pressed("Space")) {
    sfx.click();
    menu.turn("setup", "start");
  }
}

/** What the page shows: the squad, the rows, and the rows of the sheet to light. */
export function practicePage(cfg) {
  const state = stateOf(cfg);
  const { batter, bowler } = state.settings;
  return { team: state.team, rows: practiceRows(state, "menu"), marks: { [batter]: BAT_MARK, [bowler]: BOWL_MARK } };
}

/** What RANDOM means, and that it can all change in the session. */
export const practiceNote = (cfg) =>
  cfg.mode === "bat"
    ? `RANDOM IS HIS OWN CHOICE. ${menuKey()} > PRACTICE CHANGES IT ALL AS YOU GO`
    : `${menuKey()} > PRACTICE CHANGES WHO BATS, WHO BOWLS OR THE PITCH AS YOU GO`;
