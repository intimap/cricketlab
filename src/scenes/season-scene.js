import { drawChosen, WIDTH, HEIGHT, COLORS, fillRect, drawPanel, printed } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { keys } from "../engine/input.js";
import { tapped, tapRow, tapZone } from "../engine/taps.js";
import { sfx } from "../engine/audio.js";
import { MENU_PAD } from "../engine/gamepad.js";
import { drawDisplayText } from "../render/display-font.js";
import { drawBackdrop } from "./poster-cover.js";
import { CLUB_NAMES, clubPlace } from "../sim/season-clubs.js";
import {
  ladder,
  leaders,
  roundName,
  playerFixture,
  battingFirst,
  simFixture,
  simOut,
  simRest,
  recordResult,
  currentFixtures,
  FINALISTS,
  lastRound,
} from "../sim/season.js";
import { y2kWanted } from "./look-setting.js";
import { drawY2kSeason } from "./y2k-season.js";
import { dropMatch, keptFixture, unpack } from "./match-store.js";
import { saveSeason } from "./season-store.js";
import { TEXT } from "../render/text-styles.js";
import { BACK_KEYS, drawFootKeys, PICK_KEYS } from "../render/foot-keys.js";
import { drawPanelTitle } from "../render/panel-title.js";

/**
 * The season's own screen, between matches: the ladder, the round and the player's next match (play it, or
 * sim it), the last round's results, the season's leading players, and at the end the champions. The season
 * (sim/season.js) is saved after every change (scenes/season-store.js).
 */

const name = (club) => CLUB_NAMES[club] ?? club;
const short = clubPlace;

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
    drawBackdrop(this.game, 0.7);
    if (y2kWanted()) return drawY2kSeason(this);
    drawDisplayText("SEASON", WIDTH / 2, 8, { scale: 4, palette: "title", align: "center" });
    if (this.page === "results") return this.drawResults();
    if (this.page === "stats") return this.drawStats();
    this.drawLadder(20, 62);
    this.drawNext(340, 62);
  }

  drawLadder(x, y) {
    const s = this.season;
    drawPanel(x, y, 300, 186, "#0d2318");
    const title =
      s.round === 0 ? "THE LADDER" : s.round <= s.rounds.length ? `LADDER AFTER ${roundName(s, s.round - 1)}` : "FINAL LADDER";
    drawPanelTitle(title, x + 150, y + 5);
    const cols = { club: x + 26, p: x + 188, w: x + 210, l: x + 232, pts: x + 258, nrr: x + 292 };
    const head = y + 24;
    for (const [k, label] of Object.entries({ p: "P", w: "W", l: "L", pts: "PTS", nrr: "NRR" }))
      drawText(label, cols[k], head, { align: "right", ...TEXT.header });
    ladder(s).forEach((r, i) => {
      const ry = head + 14 + i * 18;
      if (r.club === s.club) drawChosen(x + 6, ry - 4, 288, 16);
      if (i === FINALISTS - 1) fillRect(x + 8, ry + 13, 284, 1, "#2c6b45");
      const color = r.club === s.club ? COLORS.gold : COLORS.cream;
      drawText(String(i + 1), x + 16, ry, { align: "right", ...TEXT.secondary });
      drawText(short(r.club), cols.club, ry, { color });
      drawText(String(r.p), cols.p, ry, { align: "right", color });
      drawText(String(r.w), cols.w, ry, { align: "right", color });
      drawText(String(r.l), cols.l, ry, { align: "right", color });
      drawText(String(r.pts), cols.pts, ry, { align: "right", color });
      drawText((r.nrr >= 0 ? "+" : "") + r.nrr.toFixed(2), cols.nrr, ry, { align: "right", ...TEXT.secondary });
    });
    drawText(`TOP ${FINALISTS} PLAY THE FINALS`, x + 150, y + (printed() ? 175 : 177), { align: "center", ...TEXT.secondary });
  }

  drawNext(x, y) {
    const s = this.season;
    drawPanel(x, y, 280, 186, "#0d2318");
    drawText(`YOU: ${short(s.club)}`, x + 140, y + 5, { align: "center", ...TEXT.highlight, scale: 2 });
    const fixture = playerFixture(s);
    let line = y + 26;
    if (s.champion) {
      drawText("CHAMPIONS", x + 140, line, { align: "center", ...TEXT.secondary });
      drawText(name(s.champion), x + 140, line + 14, {
        align: "center",
        color: s.champion === s.club ? COLORS.gold : COLORS.cream,
      });
      drawText(s.champion === s.club ? "WHAT A SEASON!" : "THERE'S ALWAYS NEXT SEASON", x + 140, line + 30, {
        align: "center",
        ...TEXT.body,
      });
    } else if (fixture) {
      drawText(roundName(s), x + 140, line, { align: "center", ...TEXT.body });
      const home = fixture.home === s.club;
      drawText(`${short(fixture.home)} V ${short(fixture.away)}`, x + 140, line + 14, { align: "center", ...TEXT.value });
      const bats = battingFirst(s, fixture) === s.club;
      drawText(`${home ? "AT HOME" : "AWAY"}  -  YOU ${bats ? "BAT" : "BOWL"} FIRST (20 OVERS)`, x + 140, line + 28, {
        align: "center",
        ...TEXT.secondary,
      });
    }
    const top = y + 90;
    this.buttons.forEach(([, label], i) => {
      const by = top + i * 18;
      const selected = i === this.sel;
      if (selected) drawChosen(x + 20, by - 4, 240, 15);
      tapRow(i, x + 20, by - 5, 240, 18);
      drawText(label, x + 140, by, { align: "center", color: selected ? COLORS.gold : COLORS.cream });
    });
    drawFootKeys(PICK_KEYS, WIDTH / 2, 262, TEXT.hint);
  }

  /** The last round played: each match, its scores and its best players. */
  drawResults() {
    const s = this.season;
    const last = lastRound(s);
    drawPanel(20, 62, 600, 200, "#0d2318");
    if (!last) {
      drawText("NO RESULTS YET", WIDTH / 2, 150, { align: "center", ...TEXT.secondary });
      return this.drawBack();
    }
    drawText(roundName(s, last[0].round), WIDTH / 2, 67, { align: "center", ...TEXT.highlight, scale: 2 });
    last.forEach((f, i) => {
      const r = s.results[f.id];
      const y = 88 + i * 42;
      const score = (t) => `${short(t.club)} ${t.runs}/${t.wkts}`;
      const mine = f.home === s.club || f.away === s.club;
      drawText(`${score(r.totals[0])}   ${score(r.totals[1])}`, WIDTH / 2, y, {
        align: "center",
        color: mine ? COLORS.gold : COLORS.white,
      });
      drawText(r.text.toUpperCase(), WIDTH / 2, y + 11, { align: "center", ...TEXT.body });
      const bat = r.top?.bat ? `${r.top.bat.name.toUpperCase()} ${r.top.bat.runs}${r.top.bat.out ? "" : "*"}` : "";
      const bowl = r.top?.bowl ? `${r.top.bowl.name.toUpperCase()} ${r.top.bowl.wkts}/${r.top.bowl.runs}` : "";
      drawText(`${bat}    ${bowl}`, WIDTH / 2, y + 22, { align: "center", ...TEXT.secondary });
    });
    this.drawBack();
  }

  /** The season's top five run-scorers and wicket-takers. */
  drawStats() {
    const { bat, bowl } = leaders(this.season);
    drawPanel(20, 62, 600, 200, "#0d2318");
    drawText("MOST RUNS", 170, 72, { align: "center", ...TEXT.section });
    drawText("MOST WICKETS", 470, 72, { align: "center", ...TEXT.section });
    const row = (i) => 92 + i * 30;
    bat.forEach((b, i) => {
      drawText(`${i + 1}. ${b.name.toUpperCase()}`, 34, row(i), { ...TEXT.body });
      drawText(String(b.runs), 306, row(i), { align: "right", ...TEXT.value });
      const avg = b.outs ? (b.runs / b.outs).toFixed(1) : "-";
      drawText(`${short(b.club)}   HS ${b.best}   AVE ${avg}`, 48, row(i) + 11, { ...TEXT.secondary });
    });
    bowl.forEach((b, i) => {
      drawText(`${i + 1}. ${b.name.toUpperCase()}`, 334, row(i), { ...TEXT.body });
      drawText(String(b.wkts), 606, row(i), { align: "right", ...TEXT.value });
      const econ = b.balls ? ((b.runs * 6) / b.balls).toFixed(2) : "-";
      drawText(`${short(b.club)}   ECON ${econ}`, 348, row(i) + 11, { ...TEXT.secondary });
    });
    if (!bat.length) drawText("NO MATCHES PLAYED YET", WIDTH / 2, 150, { align: "center", ...TEXT.secondary });
    this.drawBack();
  }

  drawBack() {
    drawFootKeys(BACK_KEYS, WIDTH / 2, 270, TEXT.hint);
    // (Anywhere will do: there's nothing else to press.)
    tapZone(0, 0, WIDTH, HEIGHT, { dir: 0 });
  }
}
