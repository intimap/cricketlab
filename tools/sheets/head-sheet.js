// The heads and hair of the Y2K look, as the game draws them (tools/sheets/head-sheet.html).
import { GROUNDS } from "../../src/render/grounds.js";
import { figureJoints } from "../../src/render/figures.js";
import { playerKit } from "../../src/render/kit.js";
import { teamKit } from "../../src/render/skins.js";
import { lookFrom } from "../../src/render/poster/lens.js";
import { addFigure } from "../../src/render/poster/poster-figure.js";
import { createPoster } from "../../src/render/poster/poster.js";
import { y2kInksFor } from "../../src/render/y2k/y2k-inks.js";
import { headOf } from "../../src/render/y2k/y2k-wardrobe.js";
import { loadModels } from "../../src/render/y2k/y2k-files.js";
import { standing } from "../../src/scenes/poster-people.js";
import { CREASE } from "../../src/sim/geometry.js";

// Head, hair, his looks and what he's wearing.
const ROWS = [
  ["headLean", "hairCrop", { skin: "#e8b48c", hair: "#7a4a22", beard: "none" }, "bare"],
  ["headLean", "hairParting", { skin: "#d8a27a", hair: "#3b2a1e", beard: "stubble" }, "bare"],
  ["headLean", "hairCurls", { skin: "#c08a5c", hair: "#1c120c", beard: "full", hairStyle: "curly" }, "bare"],
  ["headBroad", "hairCrop", { skin: "#8a5a38", hair: "#14100c", beard: "none" }, "bare"],
  ["headBroad", "hairCurls", { skin: "#5c3a24", hair: "#14100c", beard: "stubble", hairStyle: "curly" }, "bare"],
  ["headBroad", "hairParting", { skin: "#e0a987", hair: "#a85a24", beard: "full" }, "bare"],
  ["headBroad", null, { skin: "#a06a44", hair: "#14100c", beard: "moustache", hairStyle: "bald" }, "bare"],
  ["headLean", "hairCrop", { skin: "#d8a27a", hair: "#3b2a1e", beard: "stubble" }, "cap"],
  ["headBroad", "hairCrop", { skin: "#8a5a38", hair: "#14100c", beard: "full" }, "helmet"],
];
const far = location.search.includes("far");
const TURNS = far ? [0, 35] : [0, 40, 88];
const [W, H] = far ? [160, 240] : [290, 300];
const ACROSS = far ? 9 : 2;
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
  ROWS.forEach(([head, locks, look, headwear], i) => {
    // Someone whose name gives him this head and hair.
    let number = 0;
    let kit;
    do kit = playerKit(teamKit(COLOURS, true), { name: `P${number}`, look: { ...look, number: number++ } });
    while (headOf(kit, kit.hairStyle).head !== head || (locks && headOf(kit, kit.hairStyle).locks !== locks));
    TURNS.forEach((turn, k) => {
      const { people } = poster;
      people.clear();
      poster.casting = null;
      const joints = standing(figureJoints({ kit, pose: "stand", rest: "sides", phase: 0.3 }, 180 - turn), 0, CREASE);
      addFigure(people, { joints, kit, headwear, face: true });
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
