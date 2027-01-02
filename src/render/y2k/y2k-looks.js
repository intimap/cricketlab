import { colour } from "../poster/solids.js";

/** Which of the heads, haircuts and beards (tools/blender/real_heads.py, hair.py) each player has. */

/**
 * The heads there are, from photographs of real people, by who they suit. The bearded ones only go to men with beards.
 */
const PALE = ["headCropped", "headFair", "headSquare", "headKeen", "headYoung", "headSpiky", "headQuiff", "headSenior"];
const TANNED = ["headQuiff", "headShaved", "headKeen", "headSquare", "headYoung", "headSpiky"];
const BROWN = ["headShaved", "headStrong", "headDreads", "headQuiff"];
const BEARDED = {
  pale: ["headStubbly", "headTrimmed"],
  tanned: ["headGoatee", "headStubbly", "headTrimmed"],
  brown: ["headAfro", "headGoatee"],
};
export const HEADS = [...new Set([...PALE, ...TANNED, ...BROWN, ...Object.values(BEARDED).flat()])];
/** Skin darker than these counts as tanned, and as brown. */
const TAN = 0.62;
const DARK = 0.42;
/** Which part of a man's number deals him his head: the one that shares them out best in the sides there are. */
const DEAL = 11;
/** Hair worn over what's on the head itself, for the styles that need more of it. */
const LOCKS = { curly: "hairCurls", long: "hairLong", mullet: "hairLong", ponytail: "hairTail" };
/** Heads that suit a style. */
const STYLED = {
  bald: ["headCropped", "headShaved", "headStrong"],
  buzz: ["headCropped", "headShaved", "headStrong"],
  receding: ["headSenior"],
};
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
 * { head, locks, dye, beard }: his head, always the same one for his name; any more hair on it (null: none); how much of its
 * colour shows; and his beard's number. A kit can ask for its own `head` and `locks`.
 */
export function headOf(kit) {
  const who = whoIs(kit);
  const [r, g, b] = colour(kit.skin ?? "#d8a27a");
  const light = r * 0.3 + g * 0.59 + b * 0.11;
  const tone = light < DARK ? "brown" : light < TAN ? "tanned" : "pale";
  const style = kit.hairStyle ?? "short";
  const beard = BEARDS[kit.beard ?? "none"] ?? BEARDS.full;
  const plain = { pale: PALE, tanned: TANNED, brown: BROWN }[tone];
  let heads = plain;
  if (style === "afro") heads = ["headAfro"];
  else if (STYLED[style]) heads = STYLED[style].filter((h) => plain.includes(h) || style === "receding");
  else if (beard && (who >>> 7) % 5 < 2) heads = BEARDED[tone];
  const head = kit.head ?? heads[(who >>> DEAL) % heads.length];
  // One with a beard in his photograph doesn't need another as short.
  const his = [...BEARDED.pale, ...BEARDED.tanned, ...BEARDED.brown].includes(head);
  const grown = beard === BEARDS.full && (who >>> 9) % 5 < 3 ? BEARDS.short : beard;
  return {
    head,
    locks: "locks" in kit ? kit.locks : (LOCKS[style] ?? null),
    dye: style === "bald" ? 0 : 1,
    beard: his && grown < BEARDS.full ? 0 : grown,
  };
}
