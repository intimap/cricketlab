// The batter's sprite sheet (render/batter/batter-sheet.js): export the template to paint over, or put a painted one in.
//   python3 -m http.server 8000   (from the repo), then:
//   node tools/batter-sheet.mjs template <out dir>     the sheet drawn from the rig in key colours, a guide, and the layout
//   node tools/batter-sheet.mjs install <painted.png>  copy a painted sheet to assets/sheets/batter.png and list it
//   node tools/batter-sheet.mjs remove                 take it out again (the game goes back to drawing it from the rig)
// Preview: http://localhost:8000/tools/sheets/batter-sheet.html (add ?sheet=/assets/sheets/batter.png for the painted one).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ASSETS_JS = path.join(ROOT, "src/assets.js");
const DEST = path.join(ROOT, "assets/sheets/batter.png");
const ENTRY = '  "batter/sheet": new URL("../assets/sheets/batter.png", import.meta.url),\n';
const [cmd, arg] = process.argv.slice(2);

if (cmd === "template") {
  if (!arg) throw new Error("usage: node tools/batter-sheet.mjs template <out dir>");
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e));
  await page.goto("http://localhost:8000/tools/sheets/batter-sheet.html?mode=template");
  await page.waitForFunction(() => document.title === "ready", null, { timeout: 60000 });
  const t = await page.evaluate(() => window.templates);
  await browser.close();
  fs.mkdirSync(arg, { recursive: true });
  const write = (name, url) => fs.writeFileSync(path.join(arg, name), Buffer.from(url.split(",")[1], "base64"));
  write("batter-template.png", t.template);
  write("batter-guide.png", t.guide);
  fs.writeFileSync(
    path.join(arg, "batter-layout.json"),
    JSON.stringify({ cell: t.cell, anchor: t.anchor, anims: t.anims, keyKit: t.keyKit }, null, 2),
  );
  fs.writeFileSync(
    path.join(arg, "PAINTING.txt"),
    `Painting the batter's sprite sheet

batter-template.png is the sheet as the game would draw it from the rig, transparent, seen from behind him.
One row per animation, frames left to right through the stroke; each cell ${t.cell.w}x${t.cell.h} px with
his feet at (${t.anchor.x}, ${t.anchor.y}) in it. batter-guide.png shows the cells, the feet and each frame's
clip time; batter-layout.json has the same in numbers.

Keep the canvas size and the cells where they are. Paint over the figure in place: the feet stay on the
mark, and the bat should be where the template's is at contact, so the ball still meets it.

Colours: the key colours below become each player's kit in the game. Use them, exactly, for anything
that should be the kit: shirt ${t.keyKit.shirt} (shade ${t.keyKit.shade}), trousers ${t.keyKit.pants}
(shade ${t.keyKit.pantsShade}), skin ${t.keyKit.skin}, helmet ${t.keyKit.cap} and trim ${t.keyKit.cap2},
hair ${t.keyKit.hair}. The template's other shades of those (the drawing darkens skin in shadow and
lightens the helmet) are swapped too. Any other colour (outline, bat, pads, boots) stays as painted.
Leave the background transparent; the game adds a dark outline round him.

Then: node tools/batter-sheet.mjs install <your file>
`,
  );
  console.log(`wrote ${arg}/batter-template.png, batter-guide.png, batter-layout.json, PAINTING.txt`);
} else if (cmd === "install") {
  if (!arg) throw new Error("usage: node tools/batter-sheet.mjs install <painted.png>");
  fs.mkdirSync(path.dirname(DEST), { recursive: true });
  fs.copyFileSync(arg, DEST);
  const js = fs.readFileSync(ASSETS_JS, "utf8");
  if (!js.includes('"batter/sheet"'))
    fs.writeFileSync(ASSETS_JS, js.replace("export const ASSET_URLS = {\n", "export const ASSET_URLS = {\n" + ENTRY));
  console.log(`put in: ${path.relative(ROOT, DEST)}, listed in src/assets.js as "batter/sheet"`);
} else if (cmd === "remove") {
  if (fs.existsSync(DEST)) fs.unlinkSync(DEST);
  fs.writeFileSync(ASSETS_JS, fs.readFileSync(ASSETS_JS, "utf8").replace(ENTRY, ""));
  console.log("taken out: the game draws the sheet from the rig again");
} else {
  console.log("usage: node tools/batter-sheet.mjs template <out dir> | install <painted.png> | remove");
}
