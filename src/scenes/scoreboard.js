import { WIDTH, HEIGHT, COLORS, fillRect, drawPanel } from "../engine/screen.js";
import { MENU_PAD } from "../engine/gamepad.js";

import { drawText } from "../engine/text.js";
import { drawDisplayText } from "../render/display-font.js";
import { drawBackdrop } from "./poster-cover.js";
import { keys, onKeyDown } from "../engine/input.js";
import { sfx } from "../engine/audio.js";
import { load, save } from "../engine/storage.js";
import { addScore, readScores } from "../engine/scores.js";
import { y2kWanted } from "./look-setting.js";
import { drawY2kScores } from "./y2k-scores.js";
import { NAME_MAX, NAME_CHARS, cleanName, boardFor, sortEntries, validEntry } from "../sim/leaderboard.js";
import { CLASSICS } from "../sim/formats.js";
import { TEXT, hint } from "../render/text-styles.js";

/** A gamepad while typing a name: A to finish, B to take a letter back. */
const ENTRY_PAD = Object.freeze({ 0: "Enter", 1: "ArrowLeft", 9: "Enter" });

/** Rows of the table on screen. */
const SHOWN = 12;
const ROW_H = 15;
/** Letters the arcade-style up/down cycles through. */
const CYCLE = NAME_CHARS;

/** The table's heading: "10-OVER MATCH", or the Classic Match's title. */
export function boardTitle(cfg) {
  if (cfg.format === "classic") return CLASSICS.find((c) => c.id === cfg.classic)?.title ?? "CLASSIC MATCH";
  return `${cfg.overs}-OVER MATCH`;
}

/**
 * The arcade high-score screen. After a match (`entry` given): the result,
 * then the player types a name and the score joins the table. From the menu
 * (no entry): just the table. Phases: entry, saving, loading, table.
 */
export class ScoreboardScene {
  /** cfg: the game's menu choice (which table); entry: resultEntry() of a finished match, or null. */
  constructor(game, cfg, entry = null) {
    this.game = game;
    this.cfg = cfg;
    this.board = boardFor(cfg);
    this.entry = entry;
    this.t = 0;
    this.rows = [];
    this.shared = false;
    this.mineId = null;
    this.savedShared = null;
    if (entry) {
      this.phase = "entry";
      this.name = cleanName(load("playerName", ""));
      this.openField();
    } else {
      this.phase = "loading";
      this.refresh();
    }
  }

  /** Which on-screen buttons a touch screen shows (engine/touch.js). */
  get touchMode() {
    return this.phase === "entry" ? "entry" : "menu";
  }

  /** A gamepad's buttons (engine/gamepad.js): typing a name, B takes a letter back. */
  get padBinding() {
    return this.phase === "entry" ? ENTRY_PAD : MENU_PAD;
  }

  /**
   * A real (invisible) text field holds the name, so a phone's own keyboard can
   * type into it; the touch KEYBOARD button focuses it inside the tap itself,
   * as phones only open their keyboard from a user gesture.
   */
  openField() {
    const field = document.createElement("input");
    field.type = "text";
    field.maxLength = NAME_MAX;
    field.autocomplete = "off";
    field.autocapitalize = "characters";
    field.spellcheck = false;
    field.setAttribute("aria-label", "Your name for the high scores");
    // 16px stops phones zooming in on focus; it sits off to the corner, unseen.
    field.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;";
    field.value = this.name;
    document.body.appendChild(field);
    this.field = field;
    this.stopListening = onKeyDown((code) => {
      if (code === "OpenKeyboard") field.focus();
    });
    // On a desktop the keyboard types straight in.
    if (!matchMedia("(pointer: coarse)").matches) field.focus({ preventScroll: true });
  }

  closeField() {
    this.stopListening?.();
    this.field?.blur();
    this.field?.remove();
    this.field = null;
  }

  get fieldFocused() {
    return !!this.field && document.activeElement === this.field;
  }

  setName(name) {
    this.name = cleanName(name);
    if (this.field && this.field.value !== this.name) this.field.value = this.name;
  }

  updateEntry() {
    // What the text field holds (typed on a keyboard, or a phone's), tidied up.
    if (this.fieldFocused) this.setName(this.field.value);
    else for (const ch of keys.typed()) this.setName(this.name + ch);
    if (!this.fieldFocused && keys.pressed("Backspace")) this.setName(this.name.slice(0, -1));
    // Arcade style: up/down change the last letter, right adds one, left takes it back.
    const dir = keys.pressed("ArrowUp") ? 1 : keys.pressed("ArrowDown") ? -1 : 0;
    if (dir) {
      // An empty name starts at A going up (or the end of the list going down).
      const at = this.name ? CYCLE.indexOf(this.name.slice(-1)) : dir > 0 ? -1 : 0;
      this.setName(this.name.slice(0, -1) + CYCLE[(at + dir + CYCLE.length) % CYCLE.length]);
      sfx.click();
    }
    if (keys.pressed("ArrowRight") && this.name.length < NAME_MAX) {
      this.setName(this.name + "A");
      sfx.click();
    }
    if (keys.pressed("ArrowLeft")) {
      this.setName(this.name.slice(0, -1));
      sfx.click();
    }
    if (this.field) this.field.setSelectionRange?.(this.name.length, this.name.length);
    if (keys.pressed("Enter")) this.submit();
    else if (keys.pressed("Escape")) {
      // Leave without a name: the score isn't kept.
      this.closeField();
      this.phase = "loading";
      this.refresh();
    }
  }

  async submit() {
    const name = this.name.trim() || "PLAYER";
    this.closeField();
    save("playerName", name);
    this.phase = "saving";
    sfx.click();
    const e = this.entry;
    const { id, shared } = await addScore({
      board: this.board,
      name,
      rank: e.rank,
      at: Date.now(),
      text: e.text,
      score: e.score,
      assist: e.assist,
    });
    this.mineId = id;
    this.savedShared = shared;
    await this.refresh();
  }

  async refresh() {
    const { entries, shared } = await readScores(this.board);
    this.rows = sortEntries(entries.map(validEntry).filter((e) => e && e.board === this.board));
    this.shared = shared;
    this.phase = "table";
    this.t = 0;
  }

  update(dt) {
    this.t += dt;
    if (this.phase === "entry") return this.updateEntry();
    if (this.phase !== "table" || this.t < 0.4) return;
    if (keys.pressed("Enter") || keys.pressed("Space") || keys.pressed("Escape")) {
      sfx.click();
      this.game.toMenu();
    }
  }

  /** How to type a name, in two lines. */
  get help() {
    const touch = matchMedia("(pointer: coarse)").matches;
    return touch
      ? ["KEYBOARD = TYPE IT  UP/DOWN = LETTER  RIGHT = NEXT  LEFT = BACK", "OK = SAVE"]
      : [
          hint(["KEYS", "TYPE IT"], ["UP/DOWN", "LETTER"], ["RIGHT", "NEXT"], ["LEFT", "BACK"]),
          hint(["ENTER", "SAVE"], ["ESC", "DON'T SAVE"]),
        ];
  }

  /** Where the player's own row is in the table (-1: nowhere). */
  get mine() {
    return this.rows.findIndex((r) => r.id === this.mineId);
  }

  /** The rows on screen as [row, place]: the top of the table, and the player's own at the foot if it's further down. */
  get shown() {
    const { rows, mine } = this;
    const top = rows.slice(0, SHOWN).map((r, i) => [r, i]);
    return mine >= SHOWN ? [...top.slice(0, SHOWN - 1), [rows[mine], mine]] : top;
  }

  /** Who sees these scores. */
  get note() {
    if (this.savedShared === false && this.shared) return "YOUR SCORE IS SAVED ON THIS DEVICE ONLY (NO PERMISSION TO SHARE)";
    return this.shared ? "SHARED SCOREBOARD: EVERYONE PLAYING THIS GAME SEES THESE" : "SCORES ON THIS DEVICE ONLY";
  }

  draw() {
    drawBackdrop(this.game, 0.72);
    if (y2kWanted()) {
      const { shown, mine, note, help } = this;
      return drawY2kScores(this, { title: boardTitle(this.cfg), shown, mine, note, help });
    }
    drawDisplayText("HIGH SCORES", WIDTH / 2, 8, { scale: 4, palette: "title", align: "center" });
    drawText(boardTitle(this.cfg), WIDTH / 2, 50, { align: "center", ...TEXT.body });
    if (this.phase === "entry") this.drawEntry();
    else if (this.phase === "table") this.drawTable();
    else drawText(this.phase === "saving" ? "SAVING..." : "LOADING...", WIDTH / 2, 170, { align: "center", ...TEXT.secondary });
  }

  drawEntry() {
    const e = this.entry;
    drawPanel(90, 70, 460, 200, "#0d2318");
    const level = e.kind === "tie" || e.kind === "draw";
    const color = e.won ? COLORS.gold : level ? COLORS.cream : COLORS.red;
    drawText(
      e.kind === "tie" ? "MATCH TIED" : e.kind === "draw" ? "MATCH DRAWN" : e.won ? "YOU WON!" : "YOU LOST",
      WIDTH / 2,
      84,
      {
        scale: 3,
        align: "center",
        color,
      },
    );
    drawText(e.text, WIDTH / 2, 112, { align: "center", ...TEXT.body });
    const played = e.assist && e.assist !== "normal" ? `   (${e.assist.toUpperCase()})` : "";
    drawText(`${e.score}${played}`, WIDTH / 2, 124, { align: "center", ...TEXT.secondary });
    drawText("ENTER YOUR NAME", WIDTH / 2, 146, { align: "center", ...TEXT.highlight });

    // One box per letter, arcade style, with a blinking cursor on the next one.
    const box = 20;
    const left = WIDTH / 2 - (NAME_MAX * box) / 2;
    for (let i = 0; i < NAME_MAX; i++) {
      const x = left + i * box;
      const cursor = i === Math.min(this.name.length, NAME_MAX - 1) && Math.floor(this.t * 3) % 2 === 0;
      fillRect(x + 2, 160, box - 4, 24, cursor ? "#24563a" : "#14301f");
      fillRect(x + 2, 182, box - 4, 2, i < this.name.length ? COLORS.gold : "#2c6b45");
      if (this.name[i]) drawText(this.name[i], x + box / 2, 165, { scale: 2, align: "center", ...TEXT.body });
    }
    this.help.forEach((line, i) => drawText(line, WIDTH / 2, 204 + i * 12, { align: "center", ...TEXT.secondary }));
    drawText(`UP TO ${NAME_MAX} LETTERS`, WIDTH / 2, 248, { align: "center", ...TEXT.secondary });
  }

  drawTable() {
    drawPanel(40, 64, 560, 258, "#0d2318");
    const cols = { rank: 76, name: 92, result: 210, score: 470 };
    const head = 74;
    drawText("#", cols.rank, head, { align: "right", ...TEXT.header });
    drawText("NAME", cols.name, head, { ...TEXT.header });
    drawText("RESULT", cols.result, head, { ...TEXT.header });
    drawText("SCORE", cols.score, head, { ...TEXT.header });

    const { rows, mine, shown } = this;
    if (!rows.length) drawText("NO SCORES YET. BE THE FIRST!", WIDTH / 2, 150, { align: "center", ...TEXT.body });
    shown.forEach(([r, i], n) => {
      const y = head + 16 + n * ROW_H;
      const me = i === mine;
      if (me) fillRect(46, y - 4, 548, ROW_H - 1, Math.floor(this.t * 3) % 2 ? "#24563a" : "#1b4630");
      const color = me ? COLORS.gold : i < 3 ? COLORS.cream : COLORS.dim;
      drawText(`${i + 1}`, cols.rank, y, { align: "right", color });
      const w = drawText(r.name, cols.name, y, { color });
      // Played on EASY or HARD: a tag after the name (NORMAL has none).
      if (r.assist === "easy" || r.assist === "hard")
        drawText(r.assist.toUpperCase(), cols.name + w + 4, y, { ...TEXT.secondary });
      drawText(r.text, cols.result, y, { color });
      drawText(r.score, cols.score, y, { color });
    });

    drawText(this.note, WIDTH / 2, 300, { align: "center", ...TEXT.secondary });
    drawText(hint(["ENTER", "MENU"]), WIDTH / 2, 334, { align: "center", ...TEXT.cta });
  }
}
