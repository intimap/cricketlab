import { keys, mouse } from "../engine/input.js";
import { sfx } from "../engine/audio.js";
import { load, save } from "../engine/storage.js";
import { choiceAt, drawLessonEnd, endChoicesTop } from "../render/lesson-card.js";
import { hint } from "../render/text-styles.js";

/** A new player's first sight of the menu: learn to play, or straight in. Asked once, and never of anyone who's played. */

const WORDS =
  "FIVE SHORT LESSONS, ABOUT FIVE MINUTES. YOU LEARN BY PLAYING, AND CAN STOP WHENEVER YOU LIKE. THEY'RE ALWAYS ON THE MENU, UNDER HOW TO PLAY.";
const ROWS = ["LEARN TO PLAY", "SKIP"];

let open = null;
let sel = 0;
/** Is the box up? (A game begun before is remembered by the menu.) */
export const welcoming = () => (open ??= load("menu", null) === null && !load("welcomed", false));

/** Input while it's open: it takes every key. */
export function updateWelcome(game) {
  if (keys.pressed("ArrowUp") || keys.pressed("ArrowDown")) {
    sel = 1 - sel;
    sfx.click();
  }
  const tapped = mouse.pressed ? choiceAt(mouse.x, mouse.y, endChoicesTop(WORDS), ROWS.length) : -1;
  const pick = keys.pressed("Escape") ? 1 : tapped >= 0 ? tapped : keys.pressed("Enter") || keys.pressed("Space") ? sel : -1;
  if (pick < 0) return;
  sfx.click();
  open = false;
  save("welcomed", true);
  if (pick === 0) game.showLessons();
}

export function drawWelcome() {
  const foot = hint(["UP/DOWN", "CHOOSE", null], ["ENTER", "OK", null]);
  drawLessonEnd({ title: "NEW TO BITWICKET?", words: WORDS, rows: ROWS.map((label, i) => [label, i === sel]), foot });
}
