import { COLORS, WIDTH, fillRect, drawPanel, drawBar } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { TEXT, hint } from "./text-styles.js";
import { drawPanelTitle } from "./panel-title.js";

/**
 * The box that asks before downloading the commentary voices (scenes/voice-setting.js): what it costs, that
 * it's a one-off kept by the browser, a warning on phones, then a progress bar; or why it failed.
 */

const BOX = { x: 130, y: 92, w: 380, h: 168 };
/** DOWNLOAD and NOT NOW, where a tap or click finds them. */
export const VOICE_BOX_BUTTONS = [
  { x: BOX.x + 60, y: BOX.y + 128, w: 110, h: 20, label: "DOWNLOAD" },
  { x: BOX.x + 210, y: BOX.y + 128, w: 110, h: 20, label: "NOT NOW" },
];

function lines(list, y) {
  list.forEach((line, i) => drawText(line, WIDTH / 2, y + i * 12, { align: "center", ...TEXT.body }));
}

/** `box`: the open box's state; `progress` 0..1; `phone`: show the lag warning. */
export function drawVoiceBox(box, progress, phone, t = 0) {
  fillRect(0, 0, WIDTH, 360, "rgba(0,0,0,0.5)");
  drawPanel(BOX.x, BOX.y, BOX.w, BOX.h, COLORS.green, COLORS.gold2);
  drawPanelTitle("COMMENTARY VOICES", WIDTH / 2, BOX.y + 12);
  const size = box.size ? `${Math.round(box.size)} MB` : "ABOUT 20 MB";
  if (box.stage === "ask") {
    lines(
      [
        "HEAR THE COMMENTATORS AS WELL AS READ THEM.",
        `THE VOICES ARE A ONE-OFF DOWNLOAD OF ${size},`,
        "KEPT BY THIS BROWSER, SO AFTER THIS THEY",
        "START STRAIGHT AWAY AND WORK OFFLINE.",
      ],
      BOX.y + 38,
    );
    if (phone) {
      drawText("ON A PHONE THE VOICES MAY LAG: IF THEY FALL", WIDTH / 2, BOX.y + 92, { align: "center", ...TEXT.secondary });
      drawText("A BALL BEHIND, THE GAME GOES BACK TO TEXT.", WIDTH / 2, BOX.y + 104, { align: "center", ...TEXT.secondary });
    }
    VOICE_BOX_BUTTONS.forEach((b, i) => {
      const sel = i === box.sel;
      fillRect(b.x, b.y, b.w, b.h, sel ? "#24563a" : "#14301f");
      drawText(b.label, b.x + b.w / 2, b.y + 6, { align: "center", color: sel ? COLORS.gold : COLORS.cream });
    });
    drawText(hint(["LEFT/RIGHT", "CHOOSE"], ["ENTER", "OK"], ["ESC", "NOT NOW"]), WIDTH / 2, BOX.y + BOX.h - 12, {
      align: "center",
      ...TEXT.hint,
    });
  } else if (box.stage === "downloading") {
    const getting = progress >= 1;
    const dots = ".".repeat(1 + (Math.floor(t * 3) % 3));
    lines([getting ? `GETTING THE VOICES READY${dots}` : `DOWNLOADING THE VOICES${dots}`], BOX.y + 52);
    drawBar(BOX.x + 40, BOX.y + 80, BOX.w - 80, 8, progress, COLORS.gold);
    drawText(`${Math.round(progress * 100)}%`, WIDTH / 2, BOX.y + 96, { align: "center", ...TEXT.secondary });
  } else {
    lines(["COULDN'T GET THE VOICES.", "COMMENTARY STAYS TEXT ONLY."], BOX.y + 52);
    drawText(hint(["ENTER", "OK"]), WIDTH / 2, BOX.y + BOX.h - 12, { align: "center", ...TEXT.hint });
  }
}
