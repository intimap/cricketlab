// The heads and hair of the Y2K look, as the game draws them (tools/sheets/head-sheet.html).
import { GROUNDS } from "../../src/render/grounds.js";
import { figureJoints } from "../../src/render/figures.js";
import { playerKit } from "../../src/render/kit.js";
import { teamKit } from "../../src/render/skins.js";
import { lookFrom } from "../../src/render/poster/lens.js";
import { addFigure } from "../../src/render/y2k/y2k-figure.js";
import { createPoster } from "../../src/render/poster/poster.js";
import { y2kInksFor } from "../../src/render/y2k/y2k-inks.js";
import { packed } from "../../src/render/y2k/y2k-moods.js";
import { loadModels } from "../../src/render/y2k/y2k-files.js";
import { standing } from "../../src/scenes/poster-people.js";
import { CREASE } from "../../src/sim/geometry.js";

// Head, hair, his looks, what he's wearing and what his face is doing.
const [PALE, SAND, TAN, BROWN, DARK] = ["#efc3a0", "#e2ab85", "#c99068", "#8d5a3b", "#5e3a24"];
const ROWS = [
  ["headCropped", null, { skin: SAND, hair: "#82603f", beard: "none" }, "bare", {}],
  ["headFair", null, { skin: PALE, hair: "#c4a062", beard: "none" }, "bare", { smile: 0.8 }],
  ["headSenior", null, { skin: SAND, hair: "#9a958c", beard: "none" }, "bare", { frown: 1 }],
  ["headSquare", null, { skin: PALE, hair: "#33241a", beard: "none" }, "bare", {}],
  ["headKeen", null, { skin: SAND, hair: "#b05a2c", beard: "stubble" }, "bare", { smile: 1, open: 0.5 }],
  ["headYoung", null, { skin: PALE, hair: "#5a3d26", beard: "none" }, "bare", { open: 1, frown: -1 }],
  ["headQuiff", null, { skin: TAN, hair: "#1c1714", beard: "full" }, "bare", {}],
  ["headShaved", null, { skin: BROWN, hair: "#1c1714", beard: "none" }, "bare", { shut: 1 }],
  ["headGoatee", null, { skin: TAN, hair: "#1c1714", beard: "none" }, "bare", {}],
  ["headStubbly", null, { skin: SAND, hair: "#33241a", beard: "none" }, "bare", { shut: 0.5 }],
  ["headStrong", null, { skin: DARK, hair: "#1c1714", beard: "none" }, "bare", {}],
  ["headAfro", null, { skin: DARK, hair: "#1c1714", beard: "none" }, "bare", {}],
  ["headTrimmed", null, { skin: SAND, hair: "#33241a", beard: "none" }, "bare", {}],
  ["headDreads", null, { skin: DARK, hair: "#1c1714", beard: "none" }, "bare", {}],
  ["headSpiky", null, { skin: PALE, hair: "#5a3d26", beard: "stubble" }, "bare", {}],
  ["headSenior", null, { skin: PALE, hair: "#9a958c", beard: "none" }, "hat", {}],
  ["headQuiff", "hairLong", { skin: TAN, hair: "#1c1714", beard: "none" }, "bare", {}],
  ["headYoung", "hairCurls", { skin: SAND, hair: "#5a3d26", beard: "none" }, "bare", {}],
  ["headFair", null, { skin: PALE, hair: "#c4a062", beard: "full" }, "cap", {}],
  ["headAfro", null, { skin: DARK, hair: "#1c1714", beard: "none" }, "helmet", { open: 0.3, frown: 1 }],
];
const far = location.search.includes("far");
const TURNS = far ? [0, 35] : [0, 40, 88];
const [W, H] = far ? [160, 240] : [290, 300];
const ACROSS = far ? 12 : 2;
const COLOURS = { colour: "#1f5a32", colour2: "#f2c230", abbr: "AUS" };

await loadModels();
const map = GROUNDS.parklands.venue;
const poster = createPoster(map, "y2k");
const out = document.getElementById("out");
out.width = W * TURNS.length * ACROSS;
out.height = H * Math.ceil(ROWS.length / ACROSS);
const c = out.getContext("2d");
// (The first frames wait for the buildings.)
for (let warm = 0; warm < 2; warm++)
  ROWS.forEach(([head, locks, look, headwear, mood], i) => {
    const full = look.beard === "full" ? "P0" : "P1";
    const kit = { ...playerKit(teamKit(COLOURS, true), { name: full, look }), head, locks };
    TURNS.forEach((turn, k) => {
      const { people } = poster;
      people.clear();
      poster.casting = null;
      const joints = standing(figureJoints({ kit, pose: "stand", rest: "sides", phase: 0.3 }, 180 - turn), 0, CREASE);
      addFigure(people, { joints, kit, headwear, face: true, expression: packed(mood) });
      const at = joints.head;
      const eye = { x: at.x + 0.05, y: at.y + (far ? 0.2 : 0.02), z: CREASE + (far ? 5 : 1.05) };
      const camera = { ...lookFrom(eye, { x: at.x, y: at.y - (far ? 0.55 : 0.03), z: CREASE }), cx: 320, cy: 180 };
      const view = {
        key: "heads",
        time: "afternoon",
        rough: [],
        inks: y2kInksFor("afternoon", "sunny", "green", map.name),
        way: -1,
        turned: true,
        camera,
        above: false,
        near: true,
        rows: 360,
        shade: { centre: { x: 0, z: CREASE }, half: 9 },
      };
      const picture = poster.drawMoving(view);
      const s = picture.height / 360;
      const [x, y] = [(Math.floor(i % ACROSS) * TURNS.length + k) * W, Math.floor(i / ACROSS) * H];
      const h = far ? 240 : 340;
      const w = (h * W) / H;
      c.drawImage(picture, (320 - w / 2) * s, (180 - h / 2) * s, w * s, h * s, x, y, W, H);
    });
  });
window.ok = true;
