import { keys, mouse } from "../engine/input.js";
import { sfx } from "../engine/audio.js";
import { load } from "../engine/storage.js";
import { MENU_PAD } from "../engine/gamepad.js";
import { LESSONS } from "../sim/lessons.js";
import { drawLessonList, lessonRowAt } from "../render/lesson-list.js";
import { hint } from "../render/text-styles.js";
import { deviceNow } from "./lesson-words.js";
import { drawY2kBackdrop } from "./y2k-title.js";

/** HOW TO PLAY: the lessons, ticked as they're done, for a new player to go through or anyone to go back to. */

const CONTROLS = { keys: "KEYBOARD", pad: "GAMEPAD", touch: "TOUCH SCREEN" };

export class LessonsPage {
  touchMode = "menu";
  padBinding = MENU_PAD;
  t = 0;

  constructor(game, id = null) {
    this.game = game;
    this.done = load("lessons", {});
    // The lesson just left, or the first not done yet.
    const at = LESSONS.findIndex((l) => (id ? l.id === id : !this.done[l.id]));
    this.sel = Math.max(0, at);
  }

  get rows() {
    return [...LESSONS.map((l, i) => ({ label: `${i + 1}  ${l.name}`, done: !!this.done[l.id] })), { label: "<  BACK" }];
  }

  update(dt) {
    this.t += dt;
    const n = this.rows.length;
    const step = (keys.pressed("ArrowDown") ? 1 : 0) - (keys.pressed("ArrowUp") ? 1 : 0);
    if (step) sfx.click();
    this.sel = (this.sel + step + n) % n;
    if (keys.pressed("Escape")) return this.game.toMenu();
    const tapped = mouse.pressed ? lessonRowAt(mouse.x, mouse.y, n) : -1;
    if (tapped < 0 && !keys.pressed("Enter") && !keys.pressed("Space")) return;
    if (tapped >= 0) this.sel = tapped;
    sfx.click();
    const lesson = LESSONS[this.sel];
    if (lesson) this.game.startLesson(lesson.id);
    else this.game.toMenu();
  }

  draw() {
    drawY2kBackdrop(this.game, 0.66);
    drawLessonList({
      rows: this.rows,
      sel: this.sel,
      about: LESSONS[this.sel]?.about ?? "BACK TO THE MENU.",
      controls: `SHOWING THE ${CONTROLS[deviceNow()]} CONTROLS`,
      keys: hint(["UP/DOWN", "CHOOSE", null], ["ENTER", "START", null], ["ESC", "BACK", null]),
    });
  }
}
