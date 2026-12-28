import { keys } from "../engine/input.js";
import { tapped } from "../engine/taps.js";
import { sfx } from "../engine/audio.js";
import { MENU_PAD } from "../engine/gamepad.js";
import { drawY2kBackdrop } from "./y2k-title.js";
import { playerFixture, simFixture, simOut, simRest, recordResult, currentFixtures } from "../sim/season.js";
import { drawY2kSeason } from "./y2k-season.js";
import { dropMatch, keptFixture, unpack } from "./match-store.js";
import { saveSeason } from "./season-store.js";

/**
 * The season's own screen, between matches: the ladder, the round and the player's next match (play it, or
 * sim it), the last round's results, the season's leading players, and at the end the champions. The season
 * (sim/season.js) is saved after every change (scenes/season-store.js).
 */

export class SeasonScene {
  touchMode = "menu";
  padBinding = MENU_PAD;
  /** "hub", "results" or "stats". */
  page = "hub";
  sel = 0;
  t = 0;

  constructor(game, season) {
    this.game = game;
    this.season = season;
    this.settle();
  }

  /** The player's next match, if it's part-way through (scenes/match-store.js). */
  get kept() {
    return keptFixture(this.season, playerFixture(this.season));
  }

  /** Out of it (not in this round's finals): the rest is played out until it's the player's turn again or it's over. */
  settle() {
    const s = this.season;
    for (let i = 0; i < 4 && !s.champion && !playerFixture(s) && currentFixtures(s).length; i++) simRest(s);
    saveSeason(s);
  }

  /** The hub's buttons, as [key, label]. */
  get buttons() {
    const s = this.season;
    if (s.champion)
      return [
        ["results", "LAST RESULTS"],
        ["stats", "SEASON STATS"],
        ["menu", "MENU"],
      ];
    const { kept } = this;
    return [
      ["play", kept ? `CONTINUE: ${kept.about.score}` : "PLAY MATCH"],
      ["sim", kept ? "SIMULATE THE REST" : "SIM MATCH"],
      ["results", "LAST RESULTS"],
      ["stats", "SEASON STATS"],
      ["menu", "MENU"],
    ];
  }

  update(dt) {
    this.t += dt;
    const tap = tapped();
    if (this.page !== "hub") {
      if (tap || keys.pressed("Escape") || keys.pressed("Enter") || keys.pressed("Space") || keys.pressed("Backspace")) {
        this.page = "hub";
        sfx.click();
      }
      return;
    }
    const buttons = this.buttons;
    if (keys.pressed("ArrowUp")) this.sel = (this.sel + buttons.length - 1) % buttons.length;
    if (keys.pressed("ArrowDown")) this.sel = (this.sel + 1) % buttons.length;
    this.sel = Math.min(this.sel, buttons.length - 1);
    if (keys.pressed("Escape")) return this.game.toMenu();
    if (tap?.row < buttons.length) this.sel = tap.row;
    if (!keys.pressed("Enter") && !keys.pressed("Space") && tap?.dir !== 0) return;
    sfx.click();
    const key = buttons[this.sel][0];
    if (key === "menu") return this.game.toMenu();
    if (key === "results" || key === "stats") return (this.page = key);
    const fixture = playerFixture(this.season);
    if (!fixture) return;
    const { kept } = this;
    if (key === "sim") {
      simRest(this.season);
      recordResult(this.season, kept ? simOut(unpack(kept), fixture) : simFixture(this.season, fixture));
      dropMatch("season");
      this.settle();
      return;
    }
    if (kept) return this.game.continueMatch(kept);
    this.game.startSeasonMatch(this.season, fixture);
  }

  draw() {
    drawY2kBackdrop(this.game, 0.7);
    return drawY2kSeason(this);
  }
}
