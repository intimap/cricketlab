import { australia, england } from "./teams.js";
import { newZealand } from "./squads/new-zealand.js";
import { southAfrica } from "./squads/south-africa.js";
import { india } from "./squads/india.js";
import { pakistan } from "./squads/pakistan.js";
import { sriLanka } from "./squads/sri-lanka.js";
import { westIndies } from "./squads/west-indies.js";
import { bangladesh } from "./squads/bangladesh.js";
import { afghanistan } from "./squads/afghanistan.js";
import { ireland } from "./squads/ireland.js";
import { zimbabwe } from "./squads/zimbabwe.js";

/**
 * Every team the menu offers, by its abbreviation (the ICC's twelve full members): each a function that builds
 * its side for a format ("t20", "odi" or "test"; a Test side if none is given).
 */
export const TEAMS = {
  AUS: australia,
  ENG: england,
  NZ: newZealand,
  SA: southAfrica,
  IND: india,
  PAK: pakistan,
  SL: sriLanka,
  WI: westIndies,
  BAN: bangladesh,
  AFG: afghanistan,
  IRE: ireland,
  ZIM: zimbabwe,
};
export const TEAM_IDS = Object.keys(TEAMS);
