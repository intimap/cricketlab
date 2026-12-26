import { wantsHomeScreen } from "../engine/full-screen.js";
import { drawChosen, WIDTH, HEIGHT, COLORS, drawPanel, printed } from "../engine/screen.js";
import { drawText, wrapText } from "../engine/text.js";
import { keys } from "../engine/input.js";
import { tapped, tapRow } from "../engine/taps.js";
import { sfx } from "../engine/audio.js";
import { load, save } from "../engine/storage.js";
import { PITCH_TYPES } from "../sim/conditions.js";
import { FORMATS, MATCH_TYPES, matchTypeOf } from "../sim/formats.js";
import { boardFor } from "../sim/leaderboard.js";
import { GROUNDS, GROUND_CHOICES, DEFAULT_GROUND, groundFor } from "../render/grounds.js";
import { prepareVenue } from "../render/venue/venue-build.js";
import { drawGroundPreview } from "./ground-preview.js";
import { ballKindFor } from "./match-light.js";
import { LIGHTS } from "../render/light.js";
import { updateTeams, drawTeams } from "./menu-teams.js";
import { drawDisplayText } from "../render/display-font.js";
import { updatePractice, drawPractice } from "./menu-practice.js";
import { endTime } from "./match-light.js";
import { ASSISTS, ASSIST_NAMES, assistSetting } from "./assists.js";
import { lookLabel, cycleLook, posterWanted, y2kWanted } from "./look-setting.js";
import { drawBackdrop, drawTitleBand } from "./poster-cover.js";
import { EFFECTS, EFFECT_NAMES, DEFAULT_EFFECTS } from "../render/lighting.js";
import { CONTROL_NAMES, controlsSetting, cycleControls } from "./bat-stick.js";
import { LAST_VERSION, BUILD_STAMP } from "../version.js";
import { CLUB_IDS, CLUB_NAMES } from "../sim/season-clubs.js";
import { createSeason } from "../sim/season.js";
import { hasSeason, loadSeason } from "./season-store.js";
import { TEXT } from "../render/text-styles.js";
import { voiceLabel, toggleVoice, voiceBox, updateVoiceBox, onPhone } from "./voice-setting.js";
import { menuMusic, toggleMenuMusic } from "./y2k-sounds.js";
import { drawY2kPage } from "./y2k-pages.js";
import { speechProgress } from "../engine/speech.js";
import { ask, asking, drawAsk, updateAsk } from "./ask-box.js";
import { dropMatch, keptMatch, waitingMatch } from "./match-store.js";
import { drawWelcome, updateWelcome, welcoming } from "./welcome.js";
import { drawVoiceBox } from "../render/voice-box.js";

const MODES = ["bat", "bowl"];
const PITCHES = ["green", "dust", "cracked"];
const GROUND_IDS = GROUND_CHOICES;
const LIGHT_IDS = Object.keys(LIGHTS);
/** A new player's matches start in the afternoon. */
const DEFAULT_LIGHT = "afternoon";

/** The match each visit starts on, the one friends compete on. */
const FIRST_MATCH = MATCH_TYPES[0];
const typeOf = (cfg) => matchTypeOf(cfg) ?? FIRST_MATCH;

const cycle = (list, value, dir) => list[(list.indexOf(value) + dir + list.length) % list.length];

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
/** The last version's date as the menu shows it: 12 NOV 2026. */
const versionDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

export class Menu {
  sel = 0;
  /** "game" (what to play), "teams" (who: scenes/menu-teams.js) or "setup" (where and when). */
  page = "game";
  /** The last game chosen is remembered, except that each visit starts on a T20 (see the constructor). */
  cfg = {
    format: "match",
    mode: "bat",
    team: "AUS",
    opponent: "ENG",
    pitch: "green",
    overs: FIRST_MATCH.overs,
    ground: DEFAULT_GROUND,
    light: DEFAULT_LIGHT,
    ...load("menu", {}),
  };
  t = 0;
  /** Which on-screen buttons a touch screen shows (engine/touch.js): on the first page there's nowhere to go back to. */
  get touchMode() {
    return this.page === "game" ? "root" : "menu";
  }

  constructor(game) {
    this.game = game;
    if (!GROUND_IDS.includes(this.cfg.ground)) this.cfg.ground = DEFAULT_GROUND;
    if (!LIGHTS[this.cfg.light]) this.cfg.light = DEFAULT_LIGHT;
    // The game opens on the T20 everyone's high scores are set in, with NEXT picked.
    this.cfg.format = FIRST_MATCH.format;
    this.cfg.overs = FIRST_MATCH.overs;
    this.arrive();
  }

  /** At the title page: on a match that's waiting to be carried on, or else on NEXT. */
  arrive() {
    this.page = "game";
    const keys = this.rows.map(([key]) => key);
    this.sel = Math.max(0, keys.indexOf(this.waiting.length ? this.waiting[0][0] : "next"));
  }

  /** The matches saved part-way through (scenes/match-store.js) as rows, the last one played first. */
  get waiting() {
    return ["match", "season"]
      .map((slot) => [`continue ${slot}`, waitingMatch(slot)])
      .filter(([, kept]) => kept)
      .sort((a, b) => b[1].at - a[1].at)
      .map(([key, { about }]) => [key, "", `CONTINUE ${key.endsWith("season") ? "SEASON " : ""}MATCH: ${about.score}  >`]);
  }

  get practice() {
    return this.cfg.format === "nets";
  }

  /** Lighting effects: this machine's setting, kept apart from the match choices (render/lighting.js). */
  get effectsRow() {
    const setting = load("effects", DEFAULT_EFFECTS);
    const stepped = !posterWanted() && setting === "auto" && load("effectsAuto", "full") === "simple";
    return ["effects", "EFFECTS", `${EFFECT_NAMES[setting] ?? EFFECT_NAMES.auto}${stepped ? " (SIMPLE)" : ""}`];
  }

  /** The rows on the current page: [key, label, value]. */
  get rows() {
    const cfg = this.cfg;
    if (this.page === "teams") return [];
    if (this.page === "setup") {
      // When play starts, and (in a Test or a long game) the time it goes on to.
      const end = endTime(cfg);
      const time = `${LIGHTS[cfg.light].name}${end !== cfg.light ? ` TO ${LIGHTS[end].name}` : ""}`;
      // Practice chooses batting or bowling on its own page (scenes/menu-practice.js).
      const mode = ["mode", "YOU", cfg.mode === "bat" ? "BAT FIRST" : "BOWL FIRST"];
      return [
        // (And practice is always in the nets.)
        ...(this.practice ? [] : [["ground", "GROUND", GROUNDS[cfg.ground].name], mode]),
        ["pitch", "PITCH", PITCH_TYPES[cfg.pitch].name],
        ["light", "TIME", time],
        ["assist", "ASSIST", ASSIST_NAMES[assistSetting()]],
        ["look", "LOOK", lookLabel()],
        this.effectsRow,
        ["controls", "CONTROLS", CONTROL_NAMES[controlsSetting()]],
        ["voice", "VOICE", voiceLabel()],
        ...(y2kWanted() ? [["music", "MUSIC", menuMusic() ? "ON" : "OFF"]] : []),
        ["start", "", "START  >"],
        ["back", "", "<  BACK"],
      ];
    }
    const learn = ["learn", "", "HOW TO PLAY  >"];
    const play = ["play", "PLAY", { nets: "PRACTICE", season: "A SEASON" }[cfg.format] ?? "A MATCH"];
    if (this.practice) return [...this.waiting, play, ["next", "", "NEXT  >"], learn];
    // A season (scenes/season-scene.js): carry on with the saved one, or start another as a club.
    if (cfg.format === "season") {
      const saved = hasSeason();
      return [
        ...this.waiting,
        play,
        ...(saved ? [["continueSeason", "", "CONTINUE SEASON  >"]] : []),
        ["club", "CLUB", CLUB_NAMES[cfg.club] ?? CLUB_NAMES[CLUB_IDS[0]]],
        ["newSeason", "", saved ? "NEW SEASON (REPLACES SAVED)  >" : "NEW SEASON  >"],
      ];
    }
    const rows = [...this.waiting, play, ["type", "MATCH", typeOf(cfg).name], ["next", "", "NEXT  >"]];
    if (boardFor(cfg)) rows.push(["scores", "", "HIGH SCORES  >"]);
    rows.push(learn);
    return rows;
  }

  update(dt) {
    this.t += dt;
    // A ground built from a map draws its scenery while you choose, so the match starts straight away.
    if (!posterWanted()) prepareVenue(groundFor(this.cfg), ballKindFor(this.cfg), 4, this.game.images);
    if (asking()) return updateAsk();
    if (this.page === "teams") return this.practice ? updatePractice(this) : updateTeams(this);
    if (welcoming()) return updateWelcome(this.game);
    if (voiceBox()) return updateVoiceBox();
    const rows = this.rows;
    if (keys.pressed("ArrowUp")) {
      this.sel = (this.sel + rows.length - 1) % rows.length;
      sfx.click();
    }
    if (keys.pressed("ArrowDown")) {
      this.sel = (this.sel + 1) % rows.length;
      sfx.click();
    }
    const tap = tapped();
    if (tap?.row < rows.length) this.sel = tap.row;
    const cfg = this.cfg;
    const key = rows[this.sel][0];
    const dir = keys.pressed("ArrowRight") ? 1 : keys.pressed("ArrowLeft") ? -1 : (tap?.dir ?? 0);
    if (dir && !isButton(key)) {
      sfx.click();
      if (key === "play")
        cfg.format = cycle(
          ["match", "nets", "season"],
          cfg.format === "nets" || cfg.format === "season" ? cfg.format : "match",
          dir,
        );
      if (key === "club") cfg.club = cycle(CLUB_IDS, CLUB_IDS.includes(cfg.club) ? cfg.club : CLUB_IDS[0], dir);
      if (key === "type") {
        const type = cycle(MATCH_TYPES, typeOf(cfg), dir);
        cfg.format = type.format;
        if (type.overs) cfg.overs = type.overs;
      }
      if (key === "mode") cfg.mode = cycle(MODES, cfg.mode, dir);
      if (key === "pitch") cfg.pitch = cycle(PITCHES, cfg.pitch, dir);
      if (key === "ground") {
        cfg.ground = cycle(GROUND_IDS, cfg.ground, dir);
        // Venue defaults apply on selection; players can still choose another pitch.
        if (GROUNDS[cfg.ground].defaultPitch) cfg.pitch = GROUNDS[cfg.ground].defaultPitch;
        // A night ground brings its own light with it (still changeable).
        if (GROUNDS[cfg.ground].light) cfg.light = GROUNDS[cfg.ground].light;
      }
      if (key === "light") cfg.light = cycle(LIGHT_IDS, cfg.light, dir);
      if (key === "assist") save("assist", cycle(ASSISTS, assistSetting(), dir));
      if (key === "effects") {
        save("effects", cycle(EFFECTS, load("effects", DEFAULT_EFFECTS), dir));
        // Choosing AUTO again lets it try full effects afresh.
        save("effectsAuto", "full");
        save("posterWidth", 1280);
        save("y2kWidth", 1280);
      }
      if (key === "look") cycleLook();
      if (key === "controls") cycleControls(dir);
      if (key === "voice") toggleVoice();
      if (key === "music") toggleMenuMusic();
    }
    const go = keys.pressed("Enter") || keys.pressed("Space") || tap?.dir === 0;
    if (keys.pressed("Escape") && this.page === "setup") return this.turn("teams");
    if (go && key === "voice") return void toggleVoice();
    if (go && key === "music") return toggleMenuMusic();
    if (!go) return;
    save("menu", cfg);
    sfx.click();
    if (key.startsWith("continue ")) this.game.continueMatch(keptMatch(key.slice(9)));
    else if (key === "learn") this.game.showLessons();
    else if (key === "scores") this.game.showScores({ ...cfg });
    else if (key === "next") this.turn("teams");
    else if (key === "continueSeason") this.game.showSeason(loadSeason());
    else if (key === "newSeason") this.newSeason();
    else if (key === "club" || cfg.format === "season") return;
    else if (key === "back") this.turn("teams");
    else if (key === "start" || keys.pressed("Enter")) this.start();
  }

  /** Start the match chosen, making sure first if that means losing the one that's saved. */
  start() {
    const go = () => this.game.startMatch({ ...this.cfg });
    const kept = this.practice ? null : keptMatch("match");
    if (!kept) return go();
    ask("LOSE THE SAVED MATCH?", `ONLY ONE IS KEPT AT A TIME. ${wordsFor(kept)}`, [
      ["CARRY ON WITH THE SAVED ONE", () => this.game.continueMatch(kept)],
      ["START THIS NEW ONE", go],
      ["BACK"],
    ]);
  }

  newSeason() {
    const { club } = this.cfg;
    const go = () => {
      dropMatch("season");
      this.game.showSeason(createSeason(CLUB_IDS.includes(club) ? club : CLUB_IDS[0]));
    };
    if (!hasSeason()) return go();
    ask("LOSE THE SAVED SEASON?", "A NEW SEASON TAKES THE PLACE OF THE ONE YOU'RE PLAYING.", [
      ["CARRY ON WITH THE SAVED ONE", () => this.game.showSeason(loadSeason())],
      ["START A NEW SEASON", go],
      ["BACK"],
    ]);
  }

  /** Go to another page, with `key`'s row picked. */
  turn(page, key) {
    this.page = page;
    this.sel = Math.max(
      0,
      this.rows.findIndex(([k]) => k === key),
    );
  }

  /** What the picked row does, or what the choice so far means. */
  get blurb() {
    const { cfg } = this;
    const key = this.rows[this.sel]?.[0];
    if (this.page === "setup") {
      if (key === "voice") return "HEAR THE COMMENTATORS AS WELL AS READ THEM: A ONE-OFF DOWNLOAD, KEPT BY THIS BROWSER.";
      if (key === "music") return "DRUM AND BASS ON THESE PAGES. ITS VOLUME IS IN A MATCH'S AUDIO MIX.";
      return PITCH_TYPES[cfg.pitch].blurb;
    }
    if (key?.startsWith("continue ")) return `${wordsFor(keptMatch(key.slice(9)))} A BALL LEFT UNDER WAY STILL COUNTS.`;
    return (matchTypeOf(cfg) ?? FORMATS[cfg.format]).blurb;
  }

  /** When this version was made (the last merge), for the foot of the page. */
  get version() {
    if (wantsHomeScreen()) return "FULL SCREEN: TAP SHARE, THEN ADD TO HOME SCREEN";
    return `LAST VERSION ${versionDate(LAST_VERSION)}${BUILD_STAMP ? `   BUILD ${BUILD_STAMP}` : ""}`;
  }

  draw() {
    const what = this.practice ? "PRACTICE" : typeOf(this.cfg).name;
    if (y2kWanted()) {
      const { rows, blurb, version } = this;
      this.sel = Math.min(this.sel, Math.max(0, rows.length - 1));
      drawY2kPage(this, { rows, what, blurb, version, isButton });
      if (voiceBox()) drawVoiceBox(voiceBox(), speechProgress(), onPhone(), this.t);
      if (asking()) drawAsk();
      if (welcoming()) drawWelcome();
      return;
    }
    // The poster look's title page is the poster itself, with the choices low on the left; its other pages darken it.
    const cover = posterWanted() && this.page === "game";
    drawBackdrop(this.game, cover ? 0 : posterWanted() ? 0.66 : 0.55);
    if (cover) drawTitleBand();
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    drawDisplayText("BITWICKET", WIDTH / 2, 12 + bob, { scale: 6, palette: "title", align: "center" });
    const cfg = this.cfg;
    const heading =
      {
        teams: this.practice ? "PRACTICE: WHO BATS, WHO BOWLS" : `${what}: CHOOSE THE TEAMS`,
        setup: `${what}: WHERE AND WHEN`,
      }[this.page] ?? "";
    if (heading) drawText(heading, WIDTH / 2, 78, { align: "center", ...TEXT.body });
    drawText(this.version, WIDTH / 2, 346, { align: "center", ...TEXT.secondary });
    if (this.page === "teams") return this.practice ? drawPractice(this) : drawTeams(this);

    const rows = this.rows;
    if (this.sel >= rows.length) this.sel = rows.length - 1;
    // The setup page puts its rows on the left and the chosen ground's picture on the right.
    const setup = this.page === "setup";
    const panel = setup ? { x: 8, w: 296 } : cover ? { x: 14, w: 352 } : { x: 130, w: 380 };
    if (setup) drawGroundPreview(cfg, this.game.images, this.t);
    // Rows close up a little when there are more of them.
    const step = rows.length > 9 ? 11 : rows.length > 7 ? 12 : rows.length > 6 ? 14 : 16;
    const down = cover ? 96 : 0;
    const top = (rows.length > 9 ? 106 : 110) + down;
    const blurb = this.blurb;
    const lines = wrapText(blurb, setup ? 46 : cover ? 54 : 60);
    // The panel grows to keep the blurb inside it.
    const blurbY = top + rows.length * step + 3;
    drawPanel(panel.x, 98 + down, panel.w, Math.max(136, blurbY + lines.length * 10 + 4 - 98 - down));
    rows.forEach(([key, label, value], i) => {
      const y = top + i * step;
      const selected = this.sel === i;
      // Set in type, a close row above would have its feet under the bar.
      const snug = step < 14 && printed() ? 1 : 0;
      if (selected) drawChosen(panel.x + 8, y - 4 + snug, panel.w - 16, step - 1);
      drawText(label, panel.x + 20, y, { ...TEXT.secondary });
      const color = selected ? COLORS.gold : COLORS.cream;
      const valueX = panel.x + 80;
      const row = [panel.x + 8, y - 4, panel.w - 16, step];
      if (!isButton(key)) {
        const wide = drawText(`< ${value} >`, valueX, y, { color, align: "left" });
        tapRow(i, ...row, valueX, valueX + wide);
      } else {
        drawText(value, panel.x + panel.w / 2, y, { color, align: "center" });
        tapRow(i, ...row);
      }
    });
    lines.forEach((line, i) => drawText(line, panel.x + panel.w / 2, blurbY + i * 10, { align: "center", ...TEXT.secondary }));
    if (voiceBox()) drawVoiceBox(voiceBox(), speechProgress(), onPhone(), this.t);
    if (asking()) drawAsk();
    if (welcoming()) drawWelcome();
  }
}

/** Rows that are pressed rather than changed with left and right. */
const BUTTONS = new Set(["next", "start", "back", "scores", "done", "learn", "continueSeason", "newSeason"]);
const isButton = (key) => BUTTONS.has(key) || key.startsWith("continue ");

/** What a saved match is, in a sentence. */
const wordsFor = ({ about }) => `${about.type}: ${about.state.toUpperCase()}.`;
