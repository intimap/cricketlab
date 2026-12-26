import { ballLeft } from "./scenes/ball-in-air.js";
import { fillOnTouch } from "./engine/full-screen.js";
import { WIDTH, HEIGHT, COLORS, initScreen, setPrinted, present, framePicture, toGameCoords, fillRect } from "./engine/screen.js";
import { drawText } from "./engine/text.js";
import { initInput, keys, endFrame, pressKey, releaseKey } from "./engine/input.js";
import { clearTaps, tapped } from "./engine/taps.js";
import { initTouch } from "./engine/touch.js";
import { pollGamepads } from "./engine/gamepad.js";
import { unlockAudio, toggleMute } from "./engine/audio.js";
import { loadAssets, FONT_SETS } from "./assets.js";
import { loadLettering, setLettering, setSmallWords } from "./engine/lettering.js";
import { setSkin } from "./engine/print.js";
import { Y2K_SKIN } from "./engine/y2k-ui.js";
import { drawWipe, watchCuts } from "./scenes/y2k-cuts.js";
import { tickSounds } from "./scenes/y2k-sounds.js";
import { posterWanted, y2kWanted } from "./scenes/look-setting.js";
import { loadModels } from "./render/y2k/y2k-files.js";
import { lettersFineness } from "./scenes/poster-press.js";
import { Menu } from "./scenes/menu.js";
import { BootScene } from "./scenes/y2k-boot.js";
import { MatchScene } from "./scenes/match.js";
import { LessonScene } from "./scenes/lesson-scene.js";
import { LessonsPage } from "./scenes/lessons-page.js";
import { ScoreboardScene } from "./scenes/scoreboard.js";
import { warmScores } from "./engine/scores.js";
import { SeasonScene } from "./scenes/season-scene.js";
import { loadSeason } from "./scenes/season-store.js";
import { unpack } from "./scenes/match-store.js";
import { battingFirst } from "./sim/season.js";
import { BUILD_STAMP } from "./version.js";
import { initBugReport, bugReportOpen } from "./engine/bug-report.js";
import { bugContext } from "./scenes/bug-context.js";
import { initVoice, onPhone } from "./scenes/voice-setting.js";

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

class Game {
  scene = null;
  images = null;
  menu = null;

  async boot(container) {
    const screen = initScreen(container);
    initInput(screen, toGameCoords, unlockAudio);
    fillOnTouch();
    const touch = initTouch();
    // (The Y2K look starts from the dark: scenes/y2k-boot.js.)
    fillRect(0, 0, WIDTH, HEIGHT, y2kWanted() ? "#01030c" : COLORS.green);
    if (!y2kWanted()) drawText("LOADING...", WIDTH / 2, HEIGHT / 2, { align: "center" });
    present();

    // (Not waited for: they come while its start-up plays.)
    if (y2kWanted()) loadModels();
    [this.images] = await Promise.all([loadAssets(loadImage), loadLettering(FONT_SETS)]);
    this.menu = new Menu(this);
    warmScores();
    // Voice left on last time: load it in the background (the files are kept by the browser).
    initVoice();
    this.scene = y2kWanted() ? new BootScene(this) : this.menu;
    // Test builds only: F1 opens the bug-report box.
    if (BUILD_STAMP)
      initBugReport({
        container,
        frame: () => (this.scene.draw(), framePicture()),
        context: () => bugContext(this.scene),
        stamp: BUILD_STAMP,
      });

    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // The game holds still while a bug report is being written.
      if (bugReportOpen()) {
        endFrame();
        return requestAnimationFrame(frame);
      }
      // Before anything measures its words: the poster look is printed, not pixels.
      setPrinted(posterWanted(), lettersFineness());
      setSkin(y2kWanted() ? Y2K_SKIN : null);
      setLettering(y2kWanted() ? "console" : "jost");
      setSmallWords(this.scene.onTheField && onPhone() ? 1.2 : 1);
      pollGamepads(this.scene.padBinding);
      if (keys.pressed("KeyM")) toggleMute();
      const tap = tapped();
      if (tap?.key) {
        pressKey(tap.key);
        releaseKey(tap.key);
      }
      this.scene.update(dt);
      touch(this.scene.touchMode, this.scene.touchCalls ?? [], this.scene.touchHint);
      watchCuts(this.scene, dt);
      tickSounds(this.scene, !(this.scene instanceof MatchScene) && !this.scene.quiet);
      clearTaps();
      this.scene.draw();
      drawWipe();
      present();
      endFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  startMatch(cfg) {
    this.scene = new MatchScene(this, cfg);
  }

  /** Carry on with a kept match (scenes/match-store.js), an ordinary one or a season's. */
  continueMatch(kept) {
    if (kept.cfg.format === "season") this.season = loadSeason();
    this.scene = new MatchScene(this, kept.cfg, unpack(kept), kept.scene, ballLeft(kept));
  }

  /** HOW TO PLAY (scenes/lessons-page.js), with `id`'s lesson picked, and a lesson itself. */
  showLessons(id) {
    this.scene = new LessonsPage(this, id);
  }
  startLesson(id) {
    this.scene = new LessonScene(this, id);
  }

  /** The season screen (scenes/season-scene.js), for a season new or saved. */
  showSeason(season) {
    this.season = season;
    this.scene = new SeasonScene(this, season);
  }

  /** The player's match in the season: his club against this round's opponents, 20 overs, as the toss fell. */
  startSeasonMatch(season, fixture) {
    this.season = season;
    const opponent = fixture.home === season.club ? fixture.away : fixture.home;
    const mode = battingFirst(season, fixture) === season.club ? "bat" : "bowl";
    this.scene = new MatchScene(this, {
      ...this.menu.cfg,
      format: "season",
      team: season.club,
      opponent,
      home: fixture.home,
      mode,
      overs: 20,
      fixture: fixture.id,
      seasonSeed: season.seed,
    });
  }

  showScores(cfg) {
    this.scene = new ScoreboardScene(this, cfg);
  }

  toMenu() {
    this.scene = this.menu;
  }
}

new Game().boot(document.getElementById("game"));
