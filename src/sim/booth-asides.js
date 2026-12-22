import { SITUATIONS } from "./situations.js";
import { exchangesFor, voiceLines } from "./lines.js";
import { boothWords, safeBoothCalls } from "./booth-policy.js";

/**
 * The box's asides (sim/lines/jokes.json and replies.json): running jokes that build through a match a stage at
 * a time between quiet overs, and a quick answer from the other voice to a remark just made. Presentation only:
 * the dice are the editor's presentation dice, and nothing here reads more than the remark and the ball.
 */

/** Chance a quiet over's end goes to the running joke rather than a one-off exchange. */
const JOKE_SHARE = 0.5;
/** Balls between one stage of a running joke and the next, so it builds rather than nags. */
const JOKE_GAP = 48;
/** Chance the other voice answers a remark. */
const REPLY = 0.18;
/** Which reply answers each voice (VOICES order: Ashby, Bramley, Hale). */
const ANSWERS = ["dry", "shout", "theory"];
/** Remarks too serious, or too much the caller's business, to answer with a quip. */
const NO_REPLY = new Set(["winning", "inningsEnd", "collapse", "wicket", "equation", "overSummary"]);

/** The running jokes' threads, each its stages in order, from the situation's cases (pigeon1, pigeon2...). */
const THREADS = (() => {
  const threads = new Map();
  for (const kase of SITUATIONS.runningJoke?.cases ?? []) {
    const name = kase.replace(/\d+$/, "");
    threads.set(name, [...(threads.get(name) ?? []), kase]);
  }
  return threads;
})();

/** The joke's notes through a match: which thread, how far along, when last told, which are done. */
export const jokeMemory = () => ({ thread: null, stage: 0, at: -Infinity, done: new Set() });

/**
 * The next stage of the match's running joke, as an exchange's calls, or [] when it isn't time (the editor
 * then has its one-off exchange). `editor` gives the ball count and the line memory.
 */
export function runningJoke(editor, memo, { caller, rng, fits, hpd, format }) {
  if (rng.random() >= JOKE_SHARE || editor.ball - memo.at < JOKE_GAP) return [];
  if (!memo.thread) {
    const open = [...THREADS.keys()].filter((t) => !memo.done.has(t));
    if (!open.length) return [];
    memo.thread = open[Math.floor(rng.random() * open.length)];
    memo.stage = 0;
  }
  const stages = THREADS.get(memo.thread);
  const kase = stages[memo.stage];
  const fresh = exchangesFor("runningJoke", kase, { format }).filter(
    (turns) => turns[0].who !== caller && safeBoothCalls(turns, hpd, fits).length === turns.length,
  );
  if (!fresh.length) return [];
  const turns = fresh[Math.floor(rng.random() * fresh.length)];
  editor.saidAt.set(boothWords(turns[0].text), editor.ball);
  memo.at = editor.ball;
  memo.stage++;
  if (memo.stage >= stages.length) {
    memo.done.add(memo.thread);
    memo.thread = null;
  }
  return turns.map(({ who, text }) => ({ who, text: text.toUpperCase(), topic: "runningJoke", priority: 10 }));
}

/** Now and then, the other voice in the box answers the remark just made: a dry word, a tactical one, a laugh. */
export function replyTo(editor, remark, rec, { caller, rng, fits, hpd, format }) {
  if (!remark || NO_REPLY.has(remark.topic) || rec.wicket || rec.moment?.kind === "winningRuns") return [];
  if (rng.random() >= REPLY) return [];
  // Bramley's shouting is answered only over a boundary off the bat, where the dry word is about the shot.
  if (remark.who === 1 && !(rec.boundary && rec.runsBat === rec.boundary)) return [];
  const who = 3 - caller - remark.who;
  if (who === caller || who === remark.who || who < 0 || who > 2) return [];
  const lines = voiceLines("reply", ANSWERS[remark.who], { format })[who] ?? [];
  const fresh = lines.filter((line) => !editor.saidAt.has(boothWords(line)));
  const pool = fresh.length ? fresh : [];
  if (!pool.length) return [];
  const line = pool[Math.floor(rng.random() * pool.length)];
  const call = { who, text: line.toUpperCase(), topic: "reply", priority: 10 };
  if (!safeBoothCalls([call], hpd, fits).length) return [];
  editor.saidAt.set(boothWords(line), editor.ball);
  return [call];
}
