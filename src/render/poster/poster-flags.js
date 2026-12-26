import { shapes } from "./poster-shapes.js";
import { drawText } from "../../engine/text.js";

/** The teams' flags in the poster look: flat inks, 36 x 20 like the pixel ones (render/team-flag.js calls this). */

const PAPER = "#f8efd8";
const RED = "#c8412f";
const NAVY = "#1c2f5c";
const GREEN = "#2f7a4a";
const GOLD = "#f0b03c";
const INK = "#22242e";

const FLAGS = {
  ENG(s) {
    s.rect(0, 0, 36, 20, PAPER);
    s.rect(15.6, 0, 4.8, 20, RED);
    s.rect(0, 7.6, 36, 4.8, RED);
  },
  AUS(s) {
    s.rect(0, 0, 36, 20, NAVY);
    union(s);
    s.star(8, 15, 3.2, 7, PAPER);
    for (const [x, y, r] of [
      [27, 3.8, 1.9],
      [22.5, 9, 1.9],
      [31.5, 8, 1.9],
      [27, 16.2, 1.9],
      [29.2, 10.8, 1.1],
    ])
      s.star(x, y, r, 7, PAPER);
  },
  NZ(s) {
    s.rect(0, 0, 36, 20, "#233f7a");
    union(s);
    for (const [x, y, r] of [
      [27, 4, 1.7],
      [23, 9.4, 1.8],
      [31, 8.4, 1.6],
      [27, 16, 2],
    ]) {
      s.star(x, y, r + 0.9, 5, PAPER);
      s.star(x, y, r, 5, RED);
    }
  },
  SA(s) {
    s.rect(0, 0, 36, 10, "#d24b34");
    s.rect(0, 10, 36, 10, "#274a8e");
    s.line([-2, -1.5, 14, 10, 40, 10], 8.4, PAPER);
    s.line([-2, 21.5, 14, 10], 8.4, PAPER);
    s.line([-2, -1.5, 14, 10, 40, 10], 4.8, GREEN);
    s.line([-2, 21.5, 14, 10], 4.8, GREEN);
    s.poly([0, 2.2, 10.6, 10, 0, 17.8], GOLD);
    s.poly([0, 4.2, 7.8, 10, 0, 15.8], INK);
  },
  IND(s) {
    s.rect(0, 0, 36, 20, PAPER);
    s.rect(0, 0, 36, 6.7, "#ee9440");
    s.rect(0, 13.3, 36, 6.7, "#3d8a48");
    s.oval(18, 10, 2.9, 2.9, NAVY);
    s.oval(18, 10, 2.2, 2.2, PAPER);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 6;
      const [c, d] = [Math.cos(a) * 2.4, Math.sin(a) * 2.4];
      s.line([18 - c, 10 - d, 18 + c, 10 + d], 0.4, NAVY);
    }
  },
  PAK(s) {
    s.rect(0, 0, 36, 20, "#1f5a3c");
    s.rect(0, 0, 9, 20, PAPER);
    s.oval(21.6, 10.6, 5.6, 5.6, PAPER);
    s.oval(23.3, 9.2, 4.8, 4.8, "#1f5a3c");
    s.star(26, 6.8, 2.1, 5, PAPER);
  },
  SL(s) {
    s.rect(0, 0, 36, 20, GOLD);
    s.rect(1.6, 1.6, 4, 16.8, "#1f6458");
    s.rect(5.6, 1.6, 4, 16.8, "#e07c30");
    s.rect(11.4, 1.6, 23, 16.8, "#8a2a3f");
    // The lion: body, chest and mane, head, tail, legs, and the sword.
    s.line([18.6, 9.4, 18.2, 15.4], 1.4, GOLD);
    s.line([20.4, 10, 21, 15.4], 1.4, GOLD);
    s.line([25, 10, 24.6, 15.4], 1.4, GOLD);
    s.line([26.4, 9.4, 28.8, 8.2], 1.3, GOLD);
    s.oval(22, 9.8, 4.6, 2.2, GOLD);
    s.oval(26, 7.2, 2.4, 2.6, GOLD);
    s.line([17.8, 9.4, 15.6, 7.6, 16.4, 5], 0.9, GOLD);
    s.line([29, 9.6, 29, 3.6], 0.8, GOLD);
    for (const [x, y] of [
      [12.8, 3],
      [33, 3],
      [12.8, 17],
      [33, 17],
    ])
      s.star(x, y, 1, 4, GOLD);
  },
  WI(s) {
    s.rect(0, 0, 36, 20, "#7a2438");
    s.oval(18.5, 7.6, 5, 5, GOLD);
    s.oval(18.5, 15, 7.6, 2.6, GREEN);
    s.rect(9.4, 15, 18.2, 2.4, "#4a8ab0");
    s.line([22.4, 14, 21.6, 9.6, 21.8, 6], 0.9, "#5a3a2c");
    for (const [x, y] of [
      [17.6, 6.8],
      [18.8, 4],
      [22.4, 2.8],
      [25.6, 4.4],
      [26.2, 7],
    ])
      s.line([21.8, 5.8, (21.8 + x) / 2, (5.8 + y) / 2 - 0.8, x, y], 1.2, GREEN);
    for (const x of [14, 16, 18]) s.rect(x - 0.45, 8.6, 0.9, 7.4, PAPER);
    s.rect(13.4, 8, 5.2, 0.7, PAPER);
  },
  BAN(s) {
    s.rect(0, 0, 36, 20, "#1c6a4c");
    s.oval(16.2, 10, 6.6, 6.6, "#d8412f");
  },
  // The cricket side's tricolour, its emblem simplified to a mosque in a wreath.
  AFG(s) {
    s.rect(0, 0, 12, 20, INK);
    s.rect(12, 0, 12, 20, "#c03a30");
    s.rect(24, 0, 12, 20, GREEN);
    s.oval(18, 10, 4.4, 4.4, PAPER);
    s.oval(18, 10, 3.6, 3.6, "#c03a30");
    s.rect(16, 9.6, 4, 2.6, PAPER);
    s.oval(18, 9.4, 1.3, 1.3, PAPER);
  },
  IRE(s) {
    s.rect(0, 0, 12, 20, GREEN);
    s.rect(12, 0, 12, 20, PAPER);
    s.rect(24, 0, 12, 20, "#ee8a3c");
  },
  ZIM(s) {
    [GREEN, GOLD, "#d2392f", INK, "#d2392f", GOLD, GREEN].forEach((ink, i) => s.rect(0, (i * 20) / 7, 36, 20 / 7 + 0.1, ink));
    s.poly([0, -1, 16, 10, 0, 21], INK);
    s.poly([0, 0.4, 14.2, 10, 0, 19.6], PAPER);
    s.star(5, 10, 3.8, 5, "#d2392f");
    s.oval(5, 10, 1.4, 1.8, GOLD);
  },
};

/** The Union Jack in the top corner. */
function union(s) {
  s.within(0, 0, 16, 10, () => {
    for (const to of [
      [0, 0, 16, 10],
      [0, 10, 16, 0],
    ]) {
      s.line(to, 2.2, PAPER);
      s.line(to, 0.8, RED);
    }
    s.rect(6.2, 0, 3.6, 10, PAPER);
    s.rect(0, 3.3, 16, 3.4, PAPER);
    s.rect(7, 0, 2, 10, RED);
    s.rect(0, 4.1, 16, 1.8, RED);
  });
}

export function drawPosterFlag(team, x, y) {
  const s = shapes(x, y);
  s.rect(-1, -1, 38, 22, PAPER);
  const flag = FLAGS[team.abbr];
  s.within(0, 0, 36, 20, () => (flag ? flag(s) : s.rect(0, 0, 36, 20, team.colour)));
  if (!flag) drawText(team.abbr, x + 18, y + 6, { align: "center" });
}
