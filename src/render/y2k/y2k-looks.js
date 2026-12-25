import { colour } from "../poster/solids.js";

/** Which of the Y2K look's heads, haircuts and beards (tools/blender/heads.py, hair.py) each player has. */

/** The heads there are, and how wide each is, for the hair: `wide` there. */
export const HEADS = { headLean: 0.96, headBroad: 1.05, headRound: 1.05, headLong: 0.95, headYoung: 0.98, headCraggy: 1.02 };
const HEAD_LIST = Object.keys(HEADS);
/** Cuts for each style; where there are several, a man's name says which. Null: shaved close, so it's only painted on. */
const CUTS = {
  short: ["hairCrop", "hairParting", "hairSwept", "hairCrop", "hairParting", "hairReceding", "hairCrop", "hairSwept"].concat([
    "hairCrop",
    "hairParting",
    "hairLong",
    null,
    "hairSwept",
    "hairTail",
    "hairCrop",
    "hairParting",
    "hairCrop",
  ]),
  // Very dark skin mostly goes with tighter curls.
  tight: ["hairCurls", null, "hairAfro", null, "hairCurls", "hairCurls", null],
  buzz: [null],
  bald: [null],
  curly: ["hairCurls"],
  afro: ["hairAfro"],
  swept: ["hairSwept"],
  receding: ["hairReceding"],
  long: ["hairLong"],
  mullet: ["hairLong"],
  ponytail: ["hairTail"],
};
/** Darker than this counts as very dark. */
const DARK = 0.3;
/** Beards as the shader (y2k-face-shader.js) numbers them. A full one's long or short by his name. */
const BEARDS = { none: 0, stubble: 1, moustache: 2, short: 3, full: 4, long: 5 };

/** A whole number that's always the same for a name. */
export function numberFor(name) {
  let n = 2166136261;
  for (const ch of name) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return (n ^ (n >>> 13)) >>> 0;
}

/** Everyone's own number (0 for someone without a name). */
export const whoIs = (kit) => (kit.name ? numberFor(`${kit.name}${kit.number ?? 0}`) : 0);

/**
 * { head, locks, dye, beard }: his head, always the same one for his name; his hair (null: none to model); how much of its
 * colour shows on his scalp; and his beard's number. A kit can ask for its own `head` and `locks`.
 */
export function headOf(kit) {
  const who = whoIs(kit);
  const [r, g, b] = colour(kit.skin ?? "#d8a27a");
  const style = kit.hairStyle ?? "short";
  const cuts = CUTS[style === "short" && r * 0.3 + g * 0.59 + b * 0.11 < DARK ? "tight" : style] ?? CUTS.short;
  const locks = "locks" in kit ? kit.locks : cuts[(who >>> 5) % cuts.length];
  // Gone back at the temples, there's hardly any left to show.
  const dye = style === "bald" ? 0 : locks === "hairReceding" ? 0.25 : locks ? 1 : 0.8;
  const beard = BEARDS[kit.beard ?? "none"] ?? BEARDS.full;
  return {
    head: kit.head ?? HEAD_LIST[who % HEAD_LIST.length],
    locks,
    dye,
    beard: beard === BEARDS.full && (who >>> 9) % 5 < 3 ? BEARDS.short : beard,
  };
}
