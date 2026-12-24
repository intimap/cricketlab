import { drawText } from "../engine/text.js";
import { WIDTH, COLORS } from "../engine/screen.js";
import { drawDisplayText } from "../render/display-font.js";
import { hint, TEXT } from "../render/text-styles.js";
import { GROUNDS } from "../render/grounds.js";
import { drawBlurb, drawSettingRows, drawTitleRows, drawVersion } from "../render/y2k/y2k-menu.js";
import { drawCorners, drawHeading, drawKeys, drawMetal } from "../render/y2k/y2k-parts.js";
import { drawVersus, drawY2kSheet, Y2K_SHEET } from "../render/y2k/y2k-teams.js";
import { drawPreviewAt } from "./ground-preview.js";
import { practiceNote, practicePage } from "./menu-practice.js";
import { squad } from "./menu-teams.js";
import { drawY2kBackdrop, drawY2kFaceOff, starOf } from "./y2k-title.js";

/** The menu's pages in the Y2K look: the same choices as scenes/menu.js, laid out as a console game's. */

const TOP = 56;
/** What the team sheets' columns are. */
const COLUMNS = "LEFT OR RIGHT HANDED   RATING /100   BAT: WEIGHT (KG)  + BIG EDGES  L / S HANDLE";

/** One page of the menu: `about` is { rows, isButton, what (the match), blurb, version }. */
export function drawY2kPage(menu, about) {
  const { rows, isButton, what, blurb, version } = about;
  if (menu.page === "game") {
    drawY2kBackdrop(menu.game, 0);
    drawDisplayText("BITWICKET", WIDTH / 2, 12 + Math.round(Math.sin(menu.t * 2) * 2), { scale: 6, align: "center" });
    drawTitleRows(rows, menu.sel, isButton, blurb, menu.t);
    return drawVersion(version);
  }
  if (menu.page === "teams") return menu.practice ? drawNets(menu) : drawSides(menu, what);
  drawY2kBackdrop(menu.game, 0.6);
  const screen = menu.page === "screen";
  drawHeading(screen ? "SCREEN" : "WHERE AND WHEN", screen ? "THE CRT LOOK" : what);
  const place = { x: 318, y: TOP, w: 308, h: 173 };
  drawPreviewAt(menu.cfg, menu.game.images, menu.t, place);
  drawCorners(place.x + 6, place.y + 6, place.w - 12, place.h - 12);
  drawMetal(GROUNDS[menu.cfg.ground]?.name ?? "", place.x + 14, place.y + place.h - 14, 12);
  drawBlurb(blurb, place.x, TOP + 181, place.w);
  drawSettingRows(rows, menu.sel, isButton, { x: 14, y: TOP, w: 292, now: menu.t, name: screen ? "PICTURE" : "SETTINGS" });
  const out = screen
    ? [["ESC", "BACK"]]
    : [
        ["ENTER", "START"],
        ["ESC", "BACK"],
      ];
  drawKeys(hint(["UP/DOWN", "CHOOSE"], ["LEFT/RIGHT", "CHANGE"], ...out));
}

/** Practice: the squad with the batter and bowler lit, and what to practise. */
function drawNets(menu) {
  drawY2kBackdrop(menu.game, 0.45);
  drawHeading("THE NETS", "NO OVERS, NO SCORE: THE COACH RATES EVERY BALL");
  const { team, rows, marks } = practicePage(menu.cfg);
  drawY2kSheet(team, 14, TOP, { label: "ORANGE BATS, BLUE BOWLS", marks });
  const [x, w] = [250, 376];
  drawSettingRows(rows, menu.prow ?? 0, () => false, { x, y: TOP, w, now: menu.t, name: "PRACTICE" });
  drawBlurb(practiceNote(menu.cfg), x, TOP + 32 + rows.length * 17, w);
  drawKeys(hint(["UP/DOWN", "CHOOSE"], ["LEFT/RIGHT", "CHANGE"], ["ENTER", "NEXT"], ["ESC", "BACK"]));
}

/** Who's playing: a sheet either side, and each side's best player between them. */
function drawSides(menu, what) {
  const { cfg } = menu;
  const sides = [squad(cfg.team), squad(cfg.opponent)];
  drawY2kFaceOff(menu.game, sides);
  drawHeading("TEAMS", what);
  drawVersus(sides.map((team) => starOf(team).name));
  sides.forEach((team, i) =>
    drawY2kSheet(team, i ? WIDTH - 12 - Y2K_SHEET.w : 12, TOP, {
      label: i ? "THE COMPUTER" : "YOU",
      active: menu.side === i,
      now: menu.t,
    }),
  );
  drawText(COLUMNS, WIDTH / 2, 324, { align: "center", ...TEXT.body, outline: COLORS.shade });
  drawKeys(hint(["LEFT/RIGHT", "SIDE"], ["UP/DOWN", "TEAM"], ["ENTER", "NEXT"], ["ESC", "BACK"]));
}
