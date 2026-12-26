import { updateAudioMix, drawAudioMix } from "./audio-mix.js";
import { drawChosen, COLORS, WIDTH, fillRect, drawPanel } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { keys, mouse } from "../engine/input.js";
import { toggleMute, isMuted } from "../engine/audio.js";
import { drawScorecardPages, scorecardPages, updateScorecardPages } from "./scorecard-pages.js";
import { commentaryLevel, cycleCommentary } from "./commentary-level.js";
import { walkoutLevel, cycleWalkouts } from "./walkout-level.js";
import { lookLabel, cycleLook } from "./look-setting.js";
import { voiceLabel, toggleVoice, voiceBox, updateVoiceBox, voicesKept, forgetVoices, onPhone } from "./voice-setting.js";
import { speechProgress } from "../engine/speech.js";
import { drawVoiceBox } from "../render/voice-box.js";
import { CONTROL_NAMES, controlsSetting, cycleControls } from "./bat-stick.js";
import { updatePracticeScreen, drawPracticeScreen } from "./practice-session.js";
import { helpPages } from "./help-pages.js";
import { TEXT, hint } from "../render/text-styles.js";

const ITEMS = [
  "RESUME",
  "SCORECARD",
  "INSTRUCTIONS",
  "VIEW",
  "ASSIST",
  "COMMENTARY",
  "VOICE",
  "WALK-OUTS",
  "LOOK",
  "CONTROLS",
  "SOUND",
  "AUDIO MIX",
  "SAVE AND QUIT",
];
/** In practice, there's no score and nothing to save. */
const IN_PRACTICE = { SCORECARD: "PRACTICE", "SAVE AND QUIT": "QUIT TO MENU" };
/** In a lesson (scenes/lesson-scene.js). */
const LESSON_ITEMS = [
  "RESUME",
  "SKIP THIS STEP",
  "START AGAIN",
  "INSTRUCTIONS",
  "LOOK",
  "CONTROLS",
  "SOUND",
  "AUDIO MIX",
  "LEAVE THE LESSON",
];
const MENU_X = 220;
const MENU_W = 200;
const MENU_TOP = 92;
/** The menu's top: 92 px down, or higher when it has more items, so it stays clear of the score bar. */
const menuTop = (items) => Math.min(MENU_TOP, 326 - (22 + items.length * ROW_H + 6));
const ROW_H = 18;

const TAB_W = 102;
const tabsX = (pages) => WIDTH / 2 - (TAB_W * pages.length) / 2;

const inside = (x, y, w, h) => mouse.x >= x && mouse.x < x + w && mouse.y >= y && mouse.y < y + h;

/** The Esc menu: resume, scorecard, instructions, sound, quit. */
export class PauseMenu {
  sel = 0;
  /** "menu", "card", "help", "mix" or "practice" (scenes/practice-session.js). */
  screen = "menu";
  page = 0;
  /** The menu's items: practice has PRACTICE where a match has its SCORECARD. */
  items = ITEMS;

  lastMouse = { x: 0, y: 0 };

  /**
   * `practice`: the nets (PRACTICE in place of the SCORECARD); `between`: paused between balls in a match,
   * when the field can be set and an over simulated from here too (the touch screen has no keys for them).
   */
  open(practice = false, between = false, lesson = false) {
    this.sel = 0;
    this.screen = "menu";
    // The nets have no walk-outs to set.
    const items = practice ? ITEMS.filter((item) => item !== "WALK-OUTS").map((item) => IN_PRACTICE[item] ?? item) : [...ITEMS];
    if (between && !practice && !lesson) items.splice(2, 0, "SET THE FIELD", "SIM AN OVER");
    this.items = lesson ? LESSON_ITEMS : items;
    this.lastMouse = { x: mouse.x, y: mouse.y };
  }

  /**
   * Handle input (`scene`: the match, for the PRACTICE screen); returns "resume", "view" (swap the close
   * camera's end), "assist" (the next level), "field", "sim", "skipStep", "again", "quit" or null.
   */
  update(scene) {
    // The voice download box takes every key while it's open.
    if (voiceBox()) {
      updateVoiceBox();
      return null;
    }
    if (this.screen === "mix") {
      updateAudioMix(this);
      return null;
    }
    if (this.screen === "practice") {
      updatePracticeScreen(this, scene);
      return null;
    }
    if (this.screen !== "menu") {
      if (this.screen === "help") {
        const { length } = helpPages();
        if (keys.pressed("ArrowLeft")) this.page = (this.page + length - 1) % length;
        if (keys.pressed("ArrowRight") || keys.pressed("Tab")) this.page = (this.page + 1) % length;
        if (mouse.pressed && inside(tabsX(helpPages()), 18, TAB_W * length, 26)) {
          this.page = Math.floor((mouse.x - tabsX(helpPages())) / TAB_W);
          return null;
        }
      }
      if (this.screen === "card") updateScorecardPages(this.cardPages, scene.inn);
      const back = mouse.pressed && (this.screen === "card" || inside(20, 286, 110, 30));
      if (keys.pressed("Escape") || keys.pressed("Enter") || keys.pressed("Backspace") || back) this.screen = "menu";
      return null;
    }

    if (keys.pressed("Escape")) return "resume";
    // REMOVE VOICES is there only while the voices are kept in this browser.
    const items = [...this.items];
    if (voicesKept() && items.includes("VOICE")) items.splice(items.indexOf("VOICE") + 1, 0, "REMOVE VOICES");
    this.shown = items;
    if (keys.pressed("ArrowUp")) this.sel = (this.sel + items.length - 1) % items.length;
    if (keys.pressed("ArrowDown")) this.sel = (this.sel + 1) % items.length;
    let chosen = keys.pressed("Enter") || keys.pressed("Space");
    // The pointer only takes over the selection when it moves (or clicks), so a resting mouse doesn't fight the arrows.
    const moved = mouse.x !== this.lastMouse.x || mouse.y !== this.lastMouse.y;
    this.lastMouse = { x: mouse.x, y: mouse.y };
    items.forEach((_, i) => {
      if (!inside(MENU_X + 6, menuTop(items) + 22 + i * ROW_H - 4, MENU_W - 12, ROW_H)) return;
      if (moved || mouse.pressed) this.sel = i;
      if (mouse.pressed) chosen = true;
    });
    if (!chosen) return null;
    switch (items[this.sel]) {
      case "RESUME":
        return "resume";
      case "SCORECARD":
        this.screen = "card";
        this.cardPages = scorecardPages();
        return null;
      case "SKIP THIS STEP":
        return "skipStep";
      case "START AGAIN":
        return "again";
      case "PRACTICE":
        this.screen = "practice";
        this.prow = 0;
        return null;
      case "INSTRUCTIONS":
        this.screen = "help";
        return null;
      case "VIEW":
        return "view";
      case "SET THE FIELD":
        return "field";
      case "SIM AN OVER":
        return "sim";
      case "ASSIST":
        return "assist";
      case "AUDIO MIX":
        this.screen = "mix";
        return null;
      case "COMMENTARY":
        cycleCommentary();
        return null;
      case "VOICE":
        toggleVoice();
        return null;
      case "REMOVE VOICES":
        forgetVoices();
        return null;
      case "WALK-OUTS":
        cycleWalkouts();
        return null;
      case "LOOK":
        cycleLook();
        return null;
      case "CONTROLS":
        cycleControls();
        return null;
      case "SOUND":
        toggleMute();
        return null;
      default:
        return "quit";
    }
  }

  /**
   * `closeEnd`: which end the close camera is at ("bat" or "bowl"), for the VIEW label; `assist` its level's
   * name; `scene` the match (the PRACTICE screen).
   */
  draw(inn, closeEnd, assist = "NORMAL", scene = null) {
    if (this.screen === "mix") {
      drawAudioMix(this);
      return;
    }
    if (this.screen === "practice") {
      drawPracticeScreen(this, scene);
      return;
    }
    if (this.screen === "card") {
      drawScorecardPages(this.cardPages, inn, 20, 18, 600, 290, "SCORECARD");
      drawText(hint(["ESC / CLICK", "BACK"]), WIDTH / 2, 296, { align: "center", ...TEXT.hint });
      return;
    }
    if (this.screen === "help") {
      this.drawHelp();
      return;
    }
    fillRect(0, 0, WIDTH, 360, "rgba(0,0,0,0.45)");
    const items = this.shown ?? this.items;
    const top = menuTop(items);
    drawPanel(MENU_X, top, MENU_W, 22 + items.length * ROW_H + 6, "#0d2318");
    drawText("PAUSED", WIDTH / 2, top + 7, { align: "center", ...TEXT.highlight });
    items.forEach((item, i) => {
      const y = top + 22 + i * ROW_H;
      const selected = i === this.sel;
      if (selected) drawChosen(MENU_X + 6, y - 4, MENU_W - 12, 15);
      const label =
        item === "SOUND"
          ? `SOUND: ${isMuted() ? "OFF" : "ON"}`
          : item === "VIEW"
            ? `VIEW: BEHIND ${closeEnd === "bowl" ? "BOWLER" : "BATTER"}`
            : item === "ASSIST"
              ? `ASSIST: ${assist}`
              : item === "COMMENTARY"
                ? `COMMENTARY: ${commentaryLevel()}`
                : item === "VOICE"
                  ? `VOICE: ${voiceLabel()}`
                  : item === "WALK-OUTS"
                    ? `WALK-OUTS: ${walkoutLevel()}`
                    : item === "LOOK"
                      ? `LOOK: ${lookLabel()}`
                      : item === "CONTROLS"
                        ? `CONTROLS: ${CONTROL_NAMES[controlsSetting()]}`
                        : item;
      drawText(label, WIDTH / 2, y, { align: "center", color: selected ? COLORS.gold : COLORS.cream });
    });
    if (voiceBox()) drawVoiceBox(voiceBox(), speechProgress(), onPhone(), scene?.now ?? 0);
  }

  drawHelp() {
    drawPanel(20, 18, 600, 296, "#0d2318");
    const pages = helpPages();
    pages.forEach((p, i) => {
      const x = tabsX(pages) + i * TAB_W;
      const on = i === this.page;
      fillRect(x + 2, 24, TAB_W - 4, 14, on ? "#24563a" : "#14301f");
      drawText(p.title, x + TAB_W / 2, 28, { align: "center", color: on ? COLORS.gold : COLORS.dim });
    });
    pages[this.page].rows.forEach(([key, what], i) => {
      const y = 52 + i * 18;
      drawText(key, 200, y, { align: "right", ...TEXT.highlight });
      drawText(what, 216, y, { ...TEXT.body });
    });
    drawText("< BACK", 30, 299, { ...TEXT.highlight });
    drawText(hint(["LEFT/RIGHT OR CLICK", "TAB", "TAP"], ["ESC", "BACK"]), WIDTH / 2 + 30, 299, {
      align: "center",
      ...TEXT.hint,
    });
  }
}
