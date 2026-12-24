import { getAudioLevels, setAudioLevels } from "../engine/audio.js";
import { keys, mouse } from "../engine/input.js";
import { drawChosen, COLORS, WIDTH, drawPanel, drawBar } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { y2kWanted } from "./look-setting.js";
import { TEXT, hint } from "../render/text-styles.js";
import { drawPanelTitle } from "../render/panel-title.js";

const MIX = [
  ["effects", "BALL / EFFECTS"],
  ["crowd", "CROWD"],
  ["cues", "BROADCAST"],
  ["voice", "VOICES"],
];
/** Only the Y2K look has music (scenes/y2k-sounds.js). */
const channels = () => (y2kWanted() ? [...MIX, ["music", "MENU MUSIC"]] : MIX);
/** Each channel's row: its label's y. */
const rowY = (i, n) => 104 + i * (n > 4 ? 25 : 32);
const BAR_X = 245;
const BAR_W = 180;

export function updateAudioMix(menu) {
  const rows = channels();
  menu.mixSel = Math.min(menu.mixSel ?? 0, rows.length - 1);
  if (
    keys.pressed("Escape") ||
    keys.pressed("Enter") ||
    keys.pressed("Backspace") ||
    (mouse.pressed && mouse.x >= 165 && mouse.x < 240 && mouse.y >= 244 && mouse.y < 264)
  ) {
    menu.screen = "menu";
    return;
  }
  if (keys.pressed("ArrowUp")) menu.mixSel = (menu.mixSel + rows.length - 1) % rows.length;
  if (keys.pressed("ArrowDown")) menu.mixSel = (menu.mixSel + 1) % rows.length;
  const name = rows[menu.mixSel][0];
  const step = (keys.pressed("ArrowRight") ? 1 : 0) - (keys.pressed("ArrowLeft") ? 1 : 0);
  if (step) setAudioLevels({ [name]: Math.round((getAudioLevels()[name] + step * 0.1) * 20) / 20 });
  if (mouse.pressed && mouse.x >= BAR_X - 8 && mouse.x <= BAR_X + BAR_W + 8) {
    const i = rows.findIndex((_, i) => Math.abs(mouse.y - rowY(i, rows.length)) < 12);
    if (i >= 0) {
      menu.mixSel = i;
      setAudioLevels({ [rows[i][0]]: Math.round(((mouse.x - BAR_X) / BAR_W) * 20) / 20 });
    }
  }
}

export function drawAudioMix(menu) {
  const rows = channels();
  drawPanel(155, 65, 330, 205, COLORS.green, COLORS.gold2);
  drawPanelTitle("AUDIO MIX", WIDTH / 2, 77);
  const levels = getAudioLevels();
  rows.forEach(([name, label], i) => {
    const y = rowY(i, rows.length);
    const selected = i === (menu.mixSel ?? 0);
    if (selected) drawChosen(164, y - 9, 312, rows.length > 4 ? 24 : 27);
    drawText(label, 170, y - 3, { color: selected ? COLORS.gold : COLORS.cream });
    drawBar(BAR_X, y + 9, BAR_W, 5, levels[name], COLORS.gold);
    drawText(`${Math.round(levels[name] * 100)}%`, 467, y - 3, { align: "right", ...TEXT.body });
  });
  drawText(hint(["ARROWS OR TAP A BAR", "ADJUST", "TAP A BAR"]), WIDTH / 2, 226, { align: "center", ...TEXT.hint });
  drawText("< BACK", 170, 251, { ...TEXT.highlight });
  drawText(hint(["M", "MUTE ALL"]), 467, 251, { align: "right", ...TEXT.hint });
}
