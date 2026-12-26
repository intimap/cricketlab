import { COLORS } from "../engine/screen.js";

/**
 * The game's text styles by role, one per sub-group of the text reference (tools/sheets/text-sheet.html), so a
 * change to "every panel title" or "every hint" is made here once. Spread one into drawText's options and add
 * only placement: drawText("CONDITIONS", x, y, { ...TEXT.section, align: "center" }).
 */
export const TEXT = {
  // Panels and cards.
  panelTitle: { scale: 2, color: COLORS.gold },
  section: { color: COLORS.gold },
  header: { color: COLORS.dim },
  body: { color: COLORS.cream },
  secondary: { color: COLORS.dim },
  value: { color: COLORS.white },
  bigValue: { scale: 2, color: COLORS.white },
  highlight: { color: COLORS.gold },
  unavailable: { color: COLORS.grey },
  bad: { color: COLORS.red },
  good: { color: COLORS.mint },
  read: { color: COLORS.blue },
  // Prompts: a hint is dim, the one key that moves things on is gold, a warning is red.
  hint: { color: COLORS.dim },
  cta: { color: COLORS.gold },
  warning: { color: COLORS.red, outline: COLORS.shade },
  // Over the live picture: small words get an 80% outline instead of a shadow.
  overPlay: { outline: COLORS.shade },
};

/** Whether this is a touch screen: hints then name the on-screen buttons (engine/touch.js) instead of keys. */
export const touchScreen = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** What opens the pause menu. */
export const menuKey = () => (touchScreen() ? "MENU" : "ESC");

// The on-screen button for each key (engine/touch.js ACTIONS); a key that has none is left out of a touch hint.
const BUTTONS = {
  SPACE: "GO",
  ENTER: "OK",
  ESC: "BACK",
  CLICK: "TAP",
  SHIFT: "POWER",
  H: "APPEAL",
  R: "REVIEW",
  E: "EFFORT",
  T: "SIDE",
  ARROWS: "ARROWS",
  "UP/DOWN": "UP/DOWN",
  "LEFT/RIGHT": "LEFT/RIGHT",
  UP: "UP",
  DOWN: "DOWN",
  LEFT: "LEFT",
  RIGHT: "RIGHT",
};

/** A key in touch words: each part of "ESC / CLICK" mapped to its button, repeats dropped; null if one has none. */
function touchKey(key) {
  const parts = key.split(/\s+\/\s+|\s+OR\s+/).map((k) => BUTTONS[k] ?? (/^\d(-\d)?$/.test(k) ? k : null));
  return parts.some((p) => p === null) ? null : [...new Set(parts)];
}

/**
 * Key hints in the one form, KEY = ACTION with two spaces between pairs: hint(["ENTER", "NEXT"], ["ESC", "BACK"]).
 * On a touch screen each key is named by its button (engine/touch.js), and a pair whose key has no button is left
 * out; a pair may give its touch wording third instead (null hides it there).
 */
export function hint(...pairs) {
  const onTouch = touchScreen();
  return pairs
    .map(([key, action, touchWords]) => {
      if (!onTouch) return `${key} = ${action}`;
      const buttons = touchWords !== undefined ? (touchWords === null ? null : [touchWords]) : touchKey(key);
      if (buttons === null) return null;
      // A button that already says it (APPEAL for APPEAL!, BACK for BACK) needs no "=".
      const named = action.replace(/[!?.]/g, "");
      const rest = buttons.filter((b) => b !== named);
      return rest.length ? `${rest.join(" / ")} = ${action}` : action;
    })
    .filter(Boolean)
    .join("  ");
}

/** The one wording for skipping anything (a replay, a caption, an announcement). */
export const skipHint = () => hint(["SPACE / ENTER / TAP", "SKIP", "TAP"]);
