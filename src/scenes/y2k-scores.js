import { WIDTH, COLORS } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { TEXT, hint } from "../render/text-styles.js";
import { drawBox, drawHeading, drawKeys, drawMetal, drawSlab, drawStripe } from "../render/y2k/y2k-parts.js";
import { drawY2kEmpty } from "../render/y2k/y2k-season.js";
import { NAME_MAX } from "../sim/leaderboard.js";

/** The high scores in the Y2K look: what scenes/scoreboard.js holds, laid out as a console game's. */

const [X, TOP, W, STEP] = [14, 56, 612, 20];
const MEDALS = ["gold", "silver", "out"];

export function drawY2kScores(scene, { title, shown, mine, note, help }) {
  drawHeading("HIGH SCORES", title);
  if (scene.phase === "entry") return drawEntry(scene, help);
  if (scene.phase !== "table") return drawY2kEmpty(scene.phase === "saving" ? "SAVING..." : "LOADING...");
  if (!shown.length) drawY2kEmpty("NO SCORES YET. BE THE FIRST!");
  else {
    drawBox(X, TOP, W, 262, "THE BEST");
    const cols = { rank: X + 22, name: X + 46, result: X + 190, score: X + W - 14 };
    shown.forEach(([r, i], n) => {
      const y = TOP + 18 + n * STEP;
      const me = i === mine;
      drawStripe(X + 2, y, W - 4, STEP - 1, n, me);
      const color = me ? COLORS.white : i < 3 ? COLORS.cream : COLORS.dim;
      if (i < 3) drawMetal(String(i + 1), cols.rank, y + 15, 11, { palette: MEDALS[i], align: "center" });
      else drawText(String(i + 1), cols.rank, y + 6, { align: "center", color });
      const w = drawText(r.name, cols.name, y + 6, { color });
      if (r.assist === "easy" || r.assist === "hard")
        drawText(r.assist.toUpperCase(), cols.name + w + 5, y + 6, { color: me ? COLORS.white : COLORS.dim });
      drawText(r.text, cols.result, y + 6, { color });
      drawText(r.score, cols.score, y + 6, { align: "right", color });
    });
  }
  drawText(note, WIDTH / 2, 325, { align: "center", ...TEXT.secondary });
  drawKeys(hint(["ENTER", "MENU"]));
}

/** After a match: how it went, and a box a letter for the name. */
function drawEntry(scene, help) {
  const e = scene.entry;
  drawBox(90, TOP + 6, 460, 232, "FULL TIME");
  const [words, palette] =
    e.kind === "tie"
      ? ["MATCH TIED", "silver"]
      : e.kind === "draw"
        ? ["MATCH DRAWN", "silver"]
        : e.won
          ? ["YOU WON!", "gold"]
          : ["YOU LOST", "out"];
  drawMetal(words, WIDTH / 2, 114, 26, { palette, align: "center" });
  drawText(e.text, WIDTH / 2, 128, { align: "center", ...TEXT.value });
  const played = e.assist && e.assist !== "normal" ? `   (${e.assist.toUpperCase()})` : "";
  drawText(`${e.score}${played}`, WIDTH / 2, 142, { align: "center", ...TEXT.secondary });
  drawText("ENTER YOUR NAME", WIDTH / 2, 168, { align: "center", ...TEXT.highlight });
  const box = 26;
  const left = WIDTH / 2 - (NAME_MAX * box) / 2;
  for (let i = 0; i < NAME_MAX; i++) {
    const next = i === Math.min(scene.name.length, NAME_MAX - 1);
    drawSlab(left + i * box, 184, box - 1, 32, next && Math.floor(scene.t * 3) % 2 === 0, 0.1);
    if (scene.name[i]) drawMetal(scene.name[i], left + i * box + box / 2 - 1, 208, 15, { align: "center" });
  }
  help.forEach((line, i) => drawText(line, WIDTH / 2, 234 + i * 14, { align: "center", ...TEXT.body }));
  drawText(`UP TO ${NAME_MAX} LETTERS`, WIDTH / 2, 272, { align: "center", ...TEXT.secondary });
}
