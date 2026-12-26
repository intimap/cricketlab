import { COLORS, drawPanel, drawBar } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { isSpinner, styleName } from "../sim/teams.js";
import { deliveryName, SPIN_EFFORT_NAMES, lengthName, lineName } from "../sim/delivery.js";
import { PRESET_LABELS } from "../sim/field.js";
import { staminaColor } from "./hud.js";
import { drawPitchMap } from "./pitch-map.js";
import { TEXT, hint } from "./text-styles.js";

export const BOWLING_SIDE_CONTROL = { x: 8, y: 94, w: 232, h: 13 };

/** Bowling controls: bowler, delivery type, effort, target and field. */
export function drawSetupPanel(scene, wicketSide = "over") {
  const inn = scene.inn;
  const bowler = inn.bowler;
  const skills = bowler.p.bowl;
  const spinner = isSpinner(skills);
  const advice = scene.advice;
  drawPanel(4, 4, 240, advice ? 166 : 140, "rgba(13,35,24,0.92)");
  drawText(`${bowler.p.name.toUpperCase()}`, 10, 10, { ...TEXT.highlight });
  drawText(`${styleName(skills)}  ${inn.bowlerOvers(bowler)} OV  ${inn.bowlerFigures(bowler)}`, 10, 20, {
    ...TEXT.secondary,
  });
  drawText("STAMINA", 10, 31, { ...TEXT.secondary });
  drawBar(58, 32, 70, 5, bowler.stamina, staminaColor(bowler.stamina));
  // Deliveries, three to a line.
  skills.repertoire.forEach((type, i) => {
    const x = 10 + (i % 3) * 78;
    const y = 43 + Math.floor(i / 3) * 10;
    drawText(`${i + 1}.${deliveryName(type, skills)}`, x, y, { color: type === scene.deliveryType ? COLORS.gold : COLORS.grey });
  });
  const effort = spinner
    ? `FLIGHT: ${SPIN_EFFORT_NAMES[scene.effort]}  ${hint(["E", "CHANGE"])}`
    : `EFFORT: ${scene.effort.toUpperCase()}  ${hint(["E", "CHANGE"])}`;
  drawText(effort, 10, 65, { ...TEXT.body });
  drawText(`${lengthName(scene.target.length, spinner).toUpperCase()}, ${lineName(scene.target.line).toUpperCase()}`, 10, 76, {
    ...TEXT.body,
  });
  if (!scene.nets)
    drawText(
      `FIELD: ${inn.customField ? "CUSTOM" : PRESET_LABELS[inn.preset]}  ${hint(["F", "CHANGE"], ["V", "EDIT"])}`,
      10,
      87,
      {
        ...TEXT.body,
      },
    );
  drawText(`${wicketSide === "around" ? "AROUND" : "OVER"} THE WICKET  ${hint(["T", "SWITCH"])}`, 10, scene.nets ? 87 : 98, {
    ...TEXT.body,
  });
  let notes = [];
  if (!spinner) notes.push(`BOUNCERS ${inn.overBouncers}/2${bowler.bouncerWarnings ? " (WARNED)" : ""}`);
  if (inn.freeHit) notes.push("FREE HIT");
  drawText(notes.join("   "), 10, 109, { color: inn.freeHit ? COLORS.gold : COLORS.dim });
  drawText(hint(["ARROWS", "AIM"], ["SHIFT", "FINE", null]), 10, 120, { ...TEXT.hint });
  drawText(scene.nets ? hint(["SPACE", "RUN IN"]) : hint(["SPACE", "RUN IN"], ["H", "APPEAL"]), 10, 131, { ...TEXT.cta });
  if (advice) {
    // The keeper's ball (scenes/bowling-advice.js), and Enter to take it.
    drawText(advice.lines[0], 10, 145, { ...TEXT.read });
    drawText(hint(["ENTER", advice.lines[1]]), 10, 156, { ...TEXT.body });
  }
  if (inn.newBallAvailable) drawText(hint(["N", "TAKE THE NEW BALL"]), 252, 10, { ...TEXT.bad, ...TEXT.overPlay });
  // Where the last balls to this batter pitched, under the panel.
  const pitches = inn.bat[inn.striker].pitches ?? [];
  if (pitches.length) drawPitchMap(4, advice ? 174 : 148, 84, 88, pitches, { title: "TO HIM", facing: scene.screenTurn });
}
