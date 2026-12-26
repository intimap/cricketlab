// Guards the text rules (render/text-styles.js): key hints in one form, made by hint(), and text colours from
// the shared COLORS, so a new screen can't drift from the rest. Scans the source of render/ and scenes/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("../src/", import.meta.url).pathname;
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : path.endsWith(".js") ? [path] : [];
  });
const SOURCES = ["render", "scenes"]
  .flatMap((d) => files(join(ROOT, d)))
  .filter((p) => !p.endsWith("text-styles.js"))
  .map((path) => ({ file: relative(ROOT, path), src: readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "") }));

/** Every string and template literal in a file, with its line. */
function literals({ src }) {
  const out = [];
  for (const m of src.matchAll(/"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g))
    out.push({ text: m[0], line: src.slice(0, m.index).split("\n").length });
  return out;
}

const KEY = String.raw`(?:SPACE|ENTER|ESC|TAB|SHIFT|CLICK)`;
const RULES = [
  [new RegExp(String.raw`\b${KEY}\s+(?:TO|FOR)\b`), "KEY TO ACTION: write hint([KEY, ACTION])"],
  [new RegExp(String.raw`\b${KEY}:\s`), "KEY: ACTION: write hint([KEY, ACTION])"],
  [new RegExp(String.raw`(?:^|[\s"\`])[A-Z]: [A-Z]`), "a one-letter key with a colon: write hint([KEY, ACTION])"],
  [new RegExp(String.raw`\((?:${KEY}|[A-Z])\)`), "a key in brackets: write hint([KEY, ACTION])"],
  [new RegExp(String.raw`\b${KEY}\s*=\s`), "a written-out hint: build it with hint() so touch screens get their wording"],
];

test("key hints are made by hint(), in the one form", () => {
  const bad = [];
  for (const source of SOURCES)
    for (const { text, line } of literals(source))
      for (const [rule, why] of RULES) if (rule.test(text)) bad.push(`${source.file}:${line} ${text.slice(0, 60)}  (${why})`);
  assert.deepEqual(bad, []);
});

test("text colours come from COLORS or TEXT, not written out", () => {
  const bad = [];
  for (const source of SOURCES)
    for (const m of source.src.matchAll(/drawText\(/g)) {
      // The call's text up to its closing bracket.
      let depth = 1;
      let i = m.index + 9;
      while (depth && i < source.src.length) {
        const c = source.src[i++];
        if (c === "(") depth++;
        else if (c === ")") depth--;
      }
      const call = source.src.slice(m.index, i);
      if (/\b(?:color|outline|shadow):\s*["'`](?:#|rgb)/.test(call)) {
        bad.push(`${source.file}:${source.src.slice(0, m.index).split("\n").length} ${call.slice(0, 70)}`);
      }
    }
  assert.deepEqual(bad, []);
});

test("hint() names on-screen buttons on a touch screen", async () => {
  const { hint, skipHint } = await import("../src/render/text-styles.js");
  assert.equal(hint(["ENTER", "NEXT"], ["ESC", "BACK"]), "ENTER = NEXT  ESC = BACK");
  globalThis.matchMedia = () => ({ matches: true });
  try {
    assert.equal(hint(["ENTER", "NEXT"], ["ESC", "BACK"]), "TAP = NEXT  BACK");
    assert.equal(hint(["H", "APPEAL!"]), "APPEAL!");
    assert.equal(hint(["N", "TAKE THE NEW BALL"]), "");
    assert.equal(skipHint(), "TAP = SKIP");
  } finally {
    delete globalThis.matchMedia;
  }
});
