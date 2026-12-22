// eSpeak's own phonemes for the test lines (British RP), so the page can play each model as it was trained,
// beside our phonemizer. Needs espeak-ng on the PATH; only its output is kept, never eSpeak itself.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { normalise } from "../../src/speech/phonemize.js";
const here = new URL(".", import.meta.url).pathname;
const lines = JSON.parse(readFileSync(here + "lines.json", "utf8"));
const refs = lines.map(({ text }) =>
  normalise(text)
    .split(/(?<=[,.!?])\s*/)
    .filter(Boolean)
    .map((part) => {
      const punct = part.match(/[,.!?]$/)?.[0] ?? "";
      const ipa = execFileSync("espeak-ng", ["-q", "--ipa", "-v", "en-gb-x-rp", part.replace(/[,.!?]$/, "")]).toString();
      return ipa.trim().replace(/\s+/g, " ") + punct;
    })
    .join(" "),
);
writeFileSync(here + "espeak-refs.json", JSON.stringify(refs, null, 1));
console.log(refs.join("\n"));
