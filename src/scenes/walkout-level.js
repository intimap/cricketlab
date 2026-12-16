import { load, save } from "../engine/storage.js";

/**
 * The WALK-OUTS setting, from the pause menu: ON (the teams at the start of each innings and every new
 * batter), BATTERS ONLY (just the new batters) or OFF. Remembered in this browser. Never in the nets.
 */
export const WALKOUT_LEVELS = ["ON", "BATTERS ONLY", "OFF"];

let level = WALKOUT_LEVELS.includes(load("walkouts", "ON")) ? load("walkouts", "ON") : "ON";

export const walkoutLevel = () => level;

/** Move on to the next level and remember it. */
export function cycleWalkouts() {
  level = WALKOUT_LEVELS[(WALKOUT_LEVELS.indexOf(level) + 1) % WALKOUT_LEVELS.length];
  save("walkouts", level);
  return level;
}

/** Does a new batter walk out? */
export const battersWalk = () => level !== "OFF";
/** Do the teams walk out at the start of an innings? */
export const teamsWalk = () => level === "ON";
