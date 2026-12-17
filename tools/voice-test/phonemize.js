/**
 * Our own phonemizer: commentary text in, phonemes out, in British (RP) sounds.
 *   1. normalise for the ear: numbers, scores ("4/1"), overs ("0.3"), acronyms (LBW), dashes as pauses;
 *   2. look each word up in the CMU pronouncing dictionary (American, ARPAbet, with stress);
 *      a word it lacks (most players' names) is split into dictionary words, then letter rules for the rest;
 *   3. turn ARPAbet into RP: no r after a vowel, "lot" and "bath" vowels, centring diphthongs, weak forms;
 *   4. write it out in the symbol set a voice model was trained on: eSpeak's IPA (Piper, Kitten) or
 *      Kokoro's (single letters for the diphthongs).
 * Plain ES module with no imports, so the game, the tools and the tests can all use it.
 */

// ---------- 1. Text for the ear ----------

const ONES =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const ORDINAL = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };

export function numberWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
  if (n < 1000) return ONES[Math.floor(n / 100)] + " hundred" + (n % 100 ? " and " + numberWords(n % 100) : "");
  if (n < 1e6)
    return (
      numberWords(Math.floor(n / 1000)) + " thousand" + (n % 1000 ? (n % 1000 < 100 ? " and " : " ") + numberWords(n % 1000) : "")
    );
  return String(n)
    .split("")
    .map((d) => ONES[+d])
    .join(" ");
}

function ordinalWords(n) {
  const words = numberWords(n).split(" ");
  const last = words.pop();
  const ord = ORDINAL[last] ?? (last.endsWith("y") ? last.slice(0, -1) + "ieth" : last + "th");
  return [...words, ord].join(" ");
}

/** Said letter by letter (or as given). */
const ACRONYMS = {
  lbw: "L B W",
  drs: "D R S",
  odi: "O D I",
  odis: "O D Is",
  ipl: "I P L",
  t20: "T twenty",
  t20s: "T twenties",
  kph: "kilometres an hour",
  "km/h": "kilometres an hour",
  vs: "versus",
  ok: "okay",
  mcg: "M C G",
  scg: "S C G",
  waca: "wacka",
  aus: "Australia",
  eng: "England",
  ind: "India",
  nz: "New Zealand",
  sa: "South Africa",
  pak: "Pakistan",
  sl: "Sri Lanka",
  wi: "West Indies",
  ban: "Bangladesh",
  afg: "Afghanistan",
};

/** Text as it should be heard: words, and , . ! ? for pauses. */
export function normalise(text) {
  let s = ` ${text} `
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d"]/g, "")
    .replace(/\s*(--|—|–)\s*/g, ", ")
    .replace(/\.{3}|…/g, ", ")
    .replace(/\bkm\/h\b/gi, " km/h ")
    .replace(/(\d+)\s*\/\s*(\d+)/g, (_, a, b) => `${numberWords(+a)} for ${numberWords(+b)}`)
    .replace(
      /(\d+)\.(\d+)/g,
      (_, a, b) =>
        `${+a === 0 ? "nought" : numberWords(+a)} point ${[...b].map((d) => (d === "0" ? "nought" : ONES[+d])).join(" ")}`,
    )
    .replace(/(\d+)(st|nd|rd|th)\b/gi, (_, n) => ordinalWords(+n))
    .replace(/(\d+)%/g, (_, n) => `${numberWords(+n)} per cent`)
    .replace(/\d+/g, (n) => ` ${numberWords(+n)} `)
    .replace(/[()[\]{}]/g, ", ")
    .replace(/[:;]/g, ",");
  s = s.replace(/[A-Za-z][A-Za-z/']*/g, (w) => ACRONYMS[w.toLowerCase()] ?? w.toLowerCase());
  return s
    .replace(/\s*([,.!?])[\s,.!?]*/g, (m, p) => `${/[.!?]/.test(m) ? m.match(/[.!?]/)[0] : p} `)
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- 2. Words to ARPAbet ----------

/** The CMU dictionary as a Map word -> phones (first pronunciation only). */
export function parseCmudict(text) {
  const dict = new Map();
  for (const line of text.split("\n")) {
    if (!line || line.startsWith(";;;")) continue;
    const hash = line.indexOf("#");
    const [word, ...phones] = (hash >= 0 ? line.slice(0, hash) : line).trim().split(/\s+/);
    if (!word || word.includes("(")) continue;
    if (!dict.has(word)) dict.set(word, phones);
  }
  return dict;
}

/** Weak forms: how these are said in passing, not as dictionary words. */
const WEAK = {
  a: "AH0",
  an: "AH0 N",
  the: "DH AH0",
  to: "T AH0",
  of: "AH0 V",
  and: "AH0 N D",
  for: "F ER0",
  at: "AH0 T",
  from: "F R AH0 M",
  was: "W AH0 Z",
  as: "AH0 Z",
  than: "DH AH0 N",
  are: "ER0",
  but: "B AH0 T",
  can: "K AH0 N",
  some: "S AH0 M",
  them: "DH AH0 M",
  your: "Y ER0",
  his: "HH IH0 Z",
  him: "HH IH0 M",
  he: "HH IY0",
  her: "HH ER0",
  be: "B IY0",
  been: "B IH0 N",
  has: "HH AH0 Z",
  have: "HH AH0 V",
  had: "HH AH0 D",
  it: "IH0 T",
  is: "IH0 Z",
  in: "IH0 N",
  with: "W IH0 DH",
  by: "B AY0",
  that: "DH AH0 T",
};

/** Our own table: cricket words and names the dictionary gets wrong or lacks. ARPAbet. */
export const NAMES = {
  bunnings: "B AH1 N IH0 NG Z",
  lorry: "L AO1 R IY0",
  grog: "G R AA1 G",
  kilometres: "K IH1 L AH0 M IY2 T ER0 Z",
  kilometre: "K IH1 L AH0 M IY2 T ER0",
  yorker: "Y AO1 R K ER0",
  bouncer: "B AW1 N S ER0",
  googly: "G UW1 G L IY0",
  doosra: "D UW1 S R AH0",
  wicketkeeper: "W IH1 K IH0 T K IY2 P ER0",
  stumped: "S T AH1 M P T",
  ravindran: "R AH0 V IH1 N D R AH0 N",
  // Numbers: the dictionary has American flaps (thirty as "thirdy", twenty as "twenny").
  twenty: "T W EH1 N T IY0",
  thirty: "TH ER1 T IY0",
  forty: "F AO1 T IY0",
  fifty: "F IH1 F T IY0",
  sixty: "S IH1 K S T IY0",
  seventy: "S EH1 V AH0 N T IY0",
  eighty: "EY1 T IY0",
  ninety: "N AY1 N T IY0",
  into: "IH1 N T UW0",
};

/** Letter rules for what's left: [letters, phones], longest first within a letter. */
const LETTERS = [
  ["tch", "CH"],
  ["sch", "S K"],
  ["ght", "T"],
  ["igh", "AY1"],
  ["ough", "AH1 F"],
  ["th", "TH"],
  ["sh", "SH"],
  ["ch", "CH"],
  ["ph", "F"],
  ["ck", "K"],
  ["ng", "NG"],
  ["qu", "K W"],
  ["wh", "W"],
  ["gh", "G"],
  ["ee", "IY1"],
  ["ea", "IY1"],
  ["oo", "UW1"],
  ["ou", "AW1"],
  ["ow", "OW1"],
  ["ai", "EY1"],
  ["ay", "EY1"],
  ["ey", "IY0"],
  ["ie", "IY1"],
  ["oa", "OW1"],
  ["oi", "OY1"],
  ["oy", "OY1"],
  ["au", "AO1"],
  ["aw", "AO1"],
  ["ew", "UW1"],
  ["ue", "UW1"],
  ["ar", "AA1 R"],
  ["er", "ER0"],
  ["ir", "ER1"],
  ["or", "AO1 R"],
  ["ur", "ER1"],
  ["a", "AE1"],
  ["e", "EH1"],
  ["i", "IH1"],
  ["o", "AA1"],
  ["u", "AH1"],
  ["y", "IY0"],
  ["b", "B"],
  ["c", "K"],
  ["d", "D"],
  ["f", "F"],
  ["g", "G"],
  ["h", "HH"],
  ["j", "JH"],
  ["k", "K"],
  ["l", "L"],
  ["m", "M"],
  ["n", "N"],
  ["p", "P"],
  ["q", "K"],
  ["r", "R"],
  ["s", "S"],
  ["t", "T"],
  ["v", "V"],
  ["w", "W"],
  ["x", "K S"],
  ["z", "Z"],
];

/** Endings that names are often built from, said as in names. */
const ENDINGS = {
  ley: "L IY0",
  ly: "L IY0",
  ton: "T AH0 N",
  son: "S AH0 N",
  sen: "S AH0 N",
  man: "M AH0 N",
  ham: "AH0 M",
  ford: "F ER0 D",
  field: "F IY2 L D",
  well: "W EH2 L",
  by: "B IY0",
  er: "ER0",
  y: "IY0",
  ie: "IY0",
  ey: "IY0",
  ow: "OW0",
  ick: "IH0 K",
  an: "AH0 N",
  en: "AH0 N",
  in: "IH0 N",
  on: "AH0 N",
  el: "AH0 L",
  le: "AH0 L",
  ett: "IH0 T",
  et: "IH0 T",
  ers: "ER0 Z",
  es: "Z",
  s: "Z",
  e: "",
};

function lettersToPhones(part) {
  // A silent final e makes the vowel before it long: "smote", "lane".
  let word = part;
  let magic = null;
  const m = word.match(/([aeiou])([^aeiouwy])e$/);
  if (m && word.length > 3) {
    magic = m[1];
    word = word.slice(0, -1);
  }
  const out = [];
  for (let i = 0; i < word.length; ) {
    const rule = LETTERS.find(([l]) => word.startsWith(l, i));
    if (!rule) {
      i += 1;
      continue;
    }
    let phones = rule[1];
    if (magic && i === word.length - 2 && rule[0] === magic) phones = { a: "EY1", e: "IY1", i: "AY1", o: "OW1", u: "UW1" }[magic];
    // c and g are soft before e, i, y.
    if ((rule[0] === "c" || rule[0] === "g") && /[eiy]/.test(word[i + 1] ?? "")) phones = rule[0] === "c" ? "S" : "JH";
    out.push(...phones.split(" "));
    i += rule[0].length;
  }
  return out;
}

/** A word the dictionary lacks: the fewest dictionary words that spell it, then endings, then letter rules. */
function guessPhones(word, dict) {
  const n = word.length;
  // best[i]: the cheapest way to spell word.slice(0, i): { cost, parts }.
  const best = Array(n + 1).fill(null);
  best[0] = { cost: 0, parts: [] };
  for (let i = 0; i < n; i++) {
    if (!best[i]) continue;
    for (let j = i + 1; j <= n; j++) {
      const piece = word.slice(i, j);
      let phones = null;
      let cost = 0;
      if (piece.length >= 3 && dict.has(piece)) {
        phones = dict.get(piece);
        cost = 1;
      } else if (j === n && ENDINGS[piece] !== undefined && i > 0) {
        phones = ENDINGS[piece] ? ENDINGS[piece].split(" ") : [];
        cost = 1.2;
      } else if (piece.length <= 3) {
        phones = lettersToPhones(piece);
        cost = 1.5 + piece.length;
      }
      if (!phones) continue;
      const total = best[i].cost + cost;
      if (!best[j] || total < best[j].cost) best[j] = { cost: total, parts: [...best[i].parts, phones] };
    }
  }
  const parts = best[n]?.parts ?? [lettersToPhones(word)];
  // One main stress, on the first part with a stressed vowel; the rest drop to secondary or none.
  let stressed = false;
  return parts.flat().map((p) => {
    if (!/\d$/.test(p)) return p;
    if (p.endsWith("1") || p.endsWith("2")) {
      if (!stressed) {
        stressed = true;
        return p.slice(0, -1) + "1";
      }
      return p.slice(0, -1) + "2";
    }
    return p;
  });
}

const SIBILANT = new Set(["S", "Z", "SH", "ZH", "CH", "JH"]);
const VOICELESS = new Set(["P", "T", "K", "F", "TH"]);

/** One word to ARPAbet phones. */
export function wordPhones(word, dict, { weak = true } = {}) {
  const w = word.toLowerCase();
  if (NAMES[w]) return NAMES[w].split(" ");
  if (weak && WEAK[w]) return WEAK[w].split(" ");
  if (dict.has(w)) return dict.get(w);
  // British spellings the American dictionary has another way: metre, colour, realise, travelled.
  const us = w
    .replace(/tre(s?)$/, "ter$1")
    .replace(/our(s?|ed|ing)$/, "or$1")
    .replace(/is(e|es|ed|ing)$/, "iz$1")
    .replace(/ll(ed|ing)$/, "l$1");
  if (us !== w && dict.has(us)) return dict.get(us);
  // A possessive or plural of a word we know: add s, z or iz.
  const base = w.endsWith("'s") ? w.slice(0, -2) : w.endsWith("s") ? w.slice(0, -1) : null;
  if (base && (NAMES[base] || dict.has(base))) {
    const phones = NAMES[base] ? NAMES[base].split(" ") : dict.get(base);
    const last = phones[phones.length - 1];
    return [...phones, ...(SIBILANT.has(last) ? ["IH0", "Z"] : VOICELESS.has(last) ? ["S"] : ["Z"])];
  }
  return guessPhones(w.replace(/[^a-z]/g, ""), dict);
}

// ---------- 3. ARPAbet to RP ----------

const CONSONANT = {
  B: "b",
  CH: "tʃ",
  D: "d",
  DH: "ð",
  F: "f",
  G: "ɡ",
  HH: "h",
  JH: "dʒ",
  K: "k",
  L: "l",
  M: "m",
  N: "n",
  NG: "ŋ",
  P: "p",
  R: "ɹ",
  S: "s",
  SH: "ʃ",
  T: "t",
  TH: "θ",
  V: "v",
  W: "w",
  Y: "j",
  Z: "z",
  ZH: "ʒ",
};
/** RP's "bath" words: the American æ is ɑː here. */
const BATH = new Set(
  "after ask asked fast faster last past class glass grass pass passed path bath half halves can't chance dance answer plant castle rather laugh staff draft craft graft master plaster vast".split(
    " ",
  ),
);

/**
 * A word's ARPAbet as RP segments: [{ ipa, stress (0, 1, 2), vowel }]. `spelling` picks ɒ or ɑː, and
 * `nextVowel` keeps a final r when the next word starts with a vowel (linking r).
 */
export function toRP(phones, spelling = "", nextVowel = false) {
  const out = [];
  for (let i = 0; i < phones.length; i++) {
    const p = phones[i];
    const base = p.replace(/\d$/, "");
    let stress = /\d$/.test(p) ? +p.slice(-1) : null;
    const next = phones[i + 1]?.replace(/\d$/, "");
    const afterNext = phones[i + 2];
    // An r after a vowel and before no vowel is silent in RP: it lengthens or colours the vowel instead.
    const rAfter = next === "R" && !(afterNext && /\d$/.test(afterNext)) && !(i + 2 >= phones.length && nextVowel);
    if (stress === null) {
      if (base === "R" && out.length && out[out.length - 1].vowel && out[out.length - 1].ate) continue;
      out.push({ ipa: CONSONANT[base] ?? "", stress: 0, vowel: false });
      continue;
    }
    let ipa;
    switch (base) {
      case "AA":
        ipa = rAfter ? "ɑː" : /o/.test(spelling) && !/a/.test(spelling) ? "ɒ" : "ɑː";
        break;
      case "AE":
        ipa = BATH.has(spelling) ? "ɑː" : "a";
        break;
      case "AH":
        ipa = stress === 0 ? "ə" : /^wh?a/.test(spelling) ? "ɒ" : "ʌ";
        break;
      case "AO":
        ipa = rAfter || /au|aw|al|ough|augh|our|oar|ore|oor/.test(spelling) || !/o/.test(spelling) ? "ɔː" : "ɒ";
        break;
      case "AW":
        ipa = rAfter ? "aʊə" : "aʊ";
        break;
      case "AY":
        ipa = rAfter ? "aɪə" : "aɪ";
        break;
      case "EH":
        ipa = rAfter || (next === "R" && /ear|are|air|ere/.test(spelling)) ? "eə" : "ɛ";
        break;
      case "ER":
        ipa = stress === 0 ? "ə" : "ɜː";
        if (i + 1 < phones.length && /\d$/.test(phones[i + 1] ?? "")) ipa += "ɹ";
        else if (i + 1 >= phones.length && nextVowel) ipa += "ɹ";
        break;
      case "EY":
        ipa = rAfter ? "eə" : "eɪ";
        break;
      case "IH":
        ipa = rAfter ? "ɪə" : "ɪ";
        break;
      case "IY":
        ipa = rAfter ? "ɪə" : stress === 0 || (stress === 2 && i === phones.length - 1) ? "i" : "iː";
        if (ipa === "i") stress = 0;
        break;
      case "OW":
        ipa = rAfter ? "ɔː" : "əʊ";
        break;
      case "OY":
        ipa = "ɔɪ";
        break;
      case "UH":
        ipa = rAfter ? "ʊə" : "ʊ";
        break;
      case "UW":
        ipa = rAfter ? "ʊə" : stress === 0 ? "ʊ" : "uː";
        break;
      default:
        ipa = "ə";
    }
    out.push({ ipa, stress, vowel: true, ate: rAfter });
  }
  return out;
}

// ---------- 4. Out to a model's symbols ----------

/** eSpeak's IPA for British English (Piper, Kitten): stress marks just before the stressed vowel. */
function espeakWord(segments) {
  return segments.map((s) => (s.vowel && s.stress === 1 ? "ˈ" : s.vowel && s.stress === 2 ? "ˌ" : "") + s.ipa).join("");
}

/** Kokoro's symbols: single letters for the diphthongs and affricates. */
const KOKORO = [
  ["aɪə", "Iə"],
  ["aʊə", "Wə"],
  ["eɪ", "A"],
  ["aɪ", "I"],
  ["ɔɪ", "Y"],
  ["əʊ", "Q"],
  ["aʊ", "W"],
  ["tʃ", "ʧ"],
  ["dʒ", "ʤ"],
  ["ɛ", "ɛ"],
  ["eə", "ɛː"],
  ["a", "æ"],
];
function kokoroWord(segments) {
  return espeakWord(segments)
    .split("")
    .join("")
    .replace(/aɪə|aʊə|eɪ|aɪ|ɔɪ|əʊ|aʊ|tʃ|dʒ|eə|a(?![ɪʊː])/g, (m) => KOKORO.find(([k]) => k === m)?.[1] ?? m);
}

const STARTS_VOWEL = /^[aeiouAEIOU]/;

/**
 * Text to a phoneme string for a model: words separated by spaces, with , . ! ? kept.
 * `style`: "espeak" (Piper, Kitten) or "kokoro".
 */
export function phonemize(text, dict, style = "espeak") {
  const tokens = normalise(text).match(/[a-z'/]+|[,.!?]/gi) ?? [];
  const words = [];
  tokens.forEach((t, i) => {
    if (/^[,.!?]$/.test(t)) {
      words.push(t);
      return;
    }
    const phones = wordPhones(t, dict, { weak: tokens.length > 1 });
    const nextVowel = STARTS_VOWEL.test(tokens[i + 1] ?? "") && !/[,.!?]/.test(tokens[i + 1]);
    const seg = toRP(phones, t.toLowerCase(), nextVowel);
    words.push(style === "kokoro" ? kokoroWord(seg) : espeakWord(seg));
  });
  return words.join(" ").replace(/ ([,.!?])/g, "$1");
}

/** eSpeak's IPA (as Piper and Kitten take it) in Kokoro's symbols, for the listening test's reference. */
export function espeakToKokoro(ipa) {
  return ipa.replace(/aɪə|aʊə|eɪ|aɪ|ɔɪ|əʊ|aʊ|tʃ|dʒ|eə|a(?![ɪʊː])/g, (m) => KOKORO.find(([k]) => k === m)?.[1] ?? m);
}
