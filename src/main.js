import { ballLeft } from "./scenes/ball-in-air.js";
import { fillOnTouch } from "./engine/full-screen.js";
import { WIDTH, HEIGHT, initScreen, setFineness, present, framePicture, toGameCoords, fillRect } from "./engine/screen.js";
import { initInput, keys, dropKeys, endFrame, pressKey, releaseKey, startFrame } from "./engine/input.js";
import { clearTaps, tapped } from "./engine/taps.js";
import { initTouch } from "./engine/touch.js";
import { pollGamepads } from "./engine/gamepad.js";
import { unlockAudio, toggleMute, hushAudio } from "./engine/audio.js";
import { watchAway } from "./engine/away.js";
import { endStickFrame } from "./engine/analog.js";
import { canDraw, cannotOpen, opened } from "./engine/opening.js";
import { initReadout, noteError, noteFrame, readoutOpen } from "./engine/frame-readout.js";
import { Hold } from "./scenes/hold.js";
import { pictureSetting } from "./scenes/picture-setting.js";
import { FONTS } from "./assets.js";
import { loadLettering, setSmallWords } from "./engine/lettering.js";
import { drawWipe, watchCuts } from "./scenes/y2k-cuts.js";
import { tickSounds } from "./scenes/y2k-sounds.js";
import { loadModels } from "./render/y2k/y2k-files.js";
import { lettersFineness, pictureNow } from "./scenes/poster-press.js";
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

/** The screen and the settings, for the readout's numbers. */
const aboutScreen = () => ({
  screen: `${window.innerWidth}x${window.innerHeight} at ${window.devicePixelRatio}`,
  cores: navigator.hardwareConcurrency ?? null,
  browser: navigator.userAgent,
  picture: pictureSetting(),
  width: pictureNow().width,
});

let lastWrong = "";
/** Something went wrong in a frame: said once, however many frames it goes wrong in, and test builds send it. */
function wentWrong(err, scene) {
  const what = String(err?.stack ?? err);
  if (what === lastWrong) return;
  lastWrong = what;
  console.error(err);
  noteError(what, scene.phase ?? scene.constructor.name);
}

class Game {
  scene = null;
  menu = null;

  async boot(container) {
    if (!canDraw()) return cannotOpen("This browser can't draw BitWicket. It needs WebGL 2: try an up-to-date one.");
    const screen = initScreen(container);
    initInput(screen, toGameCoords, unlockAudio);
    fillOnTouch();
    const touch = initTouch();
    // (It starts from the dark: scenes/y2k-boot.js.)
    fillRect(0, 0, WIDTH, HEIGHT, "#01030c");

    present();

    // (Not waited for: they come while its start-up plays.)
    loadModels();
    await loadLettering(FONTS);
    this.menu = new Menu(this);
    warmScores();
    // Voice left on last time: load it in the background (the files are kept by the browser).
    initVoice();
    this.scene = new BootScene(this);
    // Test builds only: F1 opens the bug-report box.
    if (BUILD_STAMP) {
      initReadout({ stamp: BUILD_STAMP, about: aboutScreen });
      initBugReport({
        container,
        frame: () => (this.scene.draw(), framePicture()),
        context: () => bugContext(this.scene),
        stamp: BUILD_STAMP,
      });
    }

    const hold = new Hold();
    watchAway(
      () => {
        hushAudio(true);
        dropKeys();
        hold.start(this.scene);
      },
      () => hushAudio(false),
    );

    let last = performance.now();
    const frame = (now) => {
      const gap = now - last;
      const dt = Math.min(0.05, gap / 1000);
      last = now;
      // (Asked for first: whatever goes wrong in this frame, there's a next one.)
      requestAnimationFrame(frame);
      const began = performance.now();
      startFrame(now, gap);
      try {
        this.frame(dt, gap, hold, touch);
      } catch (err) {
        wentWrong(err, this.scene);
      }
      endFrame();
      endStickFrame();
      if (BUILD_STAMP) {
        const { width, kind } = pictureNow();
        const where = this.scene instanceof MatchScene ? (kind === "still" ? "close view" : "moving camera") : "menus";
        noteFrame(gap, performance.now() - began, where, width);
      }
    };
    requestAnimationFrame(frame);
    requestAnimationFrame(opened);
  }

  /** One frame of the game, `dt` s since the last (`gap` ms, however long it was). */
  frame(dt, gap, hold, touch) {
    // The game holds still while a bug report's being written, or the readout's numbers are up.
    if (bugReportOpen() || readoutOpen()) return;
    // Before anything measures its words.
    setFineness(lettersFineness());
    setSmallWords(this.scene.onTheField && onPhone() ? 1.2 : 1);
    pollGamepads(this.scene.padBinding);
    if (keys.pressed("KeyM")) toggleMute();
    const tap = tapped();
    if (tap?.key) {
      pressKey(tap.key);
      releaseKey(tap.key);
    }
    if (hold.update(Math.min(0.25, gap / 1000), this.scene)) {
      touch(null);
      clearTaps();
      this.scene.draw();
      hold.draw();
      return present();
    }
    this.scene.update(dt);
    touch(this.scene.touchMode, this.scene.touchCalls ?? [], this.scene.touchHint);
    watchCuts(this.scene, dt);
    tickSounds(this.scene, !(this.scene instanceof MatchScene) && !this.scene.quiet);
    clearTaps();
    this.scene.draw();
    drawWipe();
    present();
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
