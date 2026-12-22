/**
 * Commentary text as it should be heard, before it's turned into sounds (phonemize.js): numbers as words,
 * scores ("4/1" four for one), overs ("0.3" nought point three), acronyms spelled out (LBW), dashes and
 * ellipses as pauses, everything lower case with only , . ! ? left.
 */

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

/** A number as a cricket commentator says it: nought, not zero. */
const spoken = (n) => (n === 0 ? "nought" : numberWords(n));

/** Text as it should be heard: words, and , . ! ? for pauses. */
export function normalise(text) {
  let s = ` ${text} `
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d"]/g, "")
    .replace(/\s*(--|—|–)\s*/g, ", ")
    .replace(/\.{3}|…/g, ", ")
    .replace(/\bkm\/h\b/gi, " km/h ")
    .replace(/(\d+)\s*\/\s*(\d+)/g, (_, a, b) => `${spoken(+a)} for ${spoken(+b)}`)
    .replace(
      /(\d+)\.(\d+)/g,
      (_, a, b) =>
        `${+a === 0 ? "nought" : numberWords(+a)} point ${[...b].map((d) => (d === "0" ? "nought" : ONES[+d])).join(" ")}`,
    )
    .replace(/(\d+)(st|nd|rd|th)\b/gi, (_, n) => ordinalWords(+n))
    .replace(/(\d+)%/g, (_, n) => `${numberWords(+n)} per cent`)
    .replace(/\d+/g, (n) => ` ${spoken(+n)} `)
    .replace(/[()[\]{}]/g, ", ")
    .replace(/[:;]/g, ",");
  s = s.replace(/[A-Za-z][A-Za-z/']*/g, (w) => ACRONYMS[w.toLowerCase()] ?? w.toLowerCase());
  return s
    .replace(/\s*([,.!?])[\s,.!?]*/g, (m, p) => `${/[.!?]/.test(m) ? m.match(/[.!?]/)[0] : p} `)
    .replace(/\s+/g, " ")
    .trim();
}
