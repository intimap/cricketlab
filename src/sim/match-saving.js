import { Match } from "./match.js";
import { Innings } from "./innings.js";
import { Pitch, Ball } from "./conditions.js";
import { Rng } from "./rng.js";
import { Commentary } from "./commentary.js";
import { BoothEditor } from "./booth-editor.js";
import { BoothCaller } from "./booth-caller.js";
import { PackVoice } from "./pack-voice.js";
import { MomentTracker } from "./moments.js";
import { TestClock } from "./test-match.js";

/**
 * A match between balls as plain data that JSON can hold, and back again exactly: the same score, pitch, dice and
 * booth, so it goes on as if it had never stopped. Everything in it is kept (what's shared stays shared), which
 * means a new kind of object in a match has to be named here; tools/match-saving.test.mjs fails until it is.
 *
 * Change SAVE_VERSION when a match's insides change so that an old one wouldn't work: old saves are then ignored.
 */
export const SAVE_VERSION = 2;

/** The kinds of object a match is made of, by the names they're saved under. */
const KINDS = { Match, Innings, Pitch, Ball, Rng, Commentary, BoothEditor, BoothCaller, PackVoice, MomentTracker, TestClock };
const NAMES = new Map(Object.entries(KINDS).map(([name, kind]) => [kind.prototype, name]));

/** What JSON has no way to write. */
const ODD = { undefined, inf: Infinity, "-inf": -Infinity, nan: NaN };
const oddName = (v) => Object.keys(ODD).find((k) => Object.is(ODD[k], v));

/** `root` as { version, nodes }: each object once, and [its number] wherever it's used. */
export function freeze(root) {
  const numbers = new Map();
  const nodes = [];
  const value = (v) => {
    if (v === null || typeof v === "string" || typeof v === "boolean") return v;
    if (v === undefined || (typeof v === "number" && !Number.isFinite(v))) return [oddName(v)];
    if (typeof v === "number") return v;
    if (typeof v !== "object") throw new Error(`A match can't keep a ${typeof v}`);
    if (!numbers.has(v)) {
      numbers.set(v, nodes.length);
      const node = [];
      nodes.push(node);
      node.push(...contents(v));
    }
    return [numbers.get(v)];
  };
  const contents = (o) => {
    if (Array.isArray(o)) return ["[]", ...o.map(value)];
    if (o instanceof Map) return ["Map", ...[...o].flatMap(([k, v]) => [value(k), value(v)])];
    if (o instanceof Set) return ["Set", ...[...o].map(value)];
    // (What's been said already: nothing can list a WeakSet, and an empty one only risks a repeat.)
    if (o instanceof WeakSet) return ["WeakSet"];
    const proto = Object.getPrototypeOf(o);
    const name = proto === Object.prototype || proto === null ? "{}" : NAMES.get(proto);
    if (!name) throw new Error(`Name ${o.constructor?.name} in sim/match-saving.js to save it`);
    return [name, ...Object.keys(o).flatMap((k) => [k, value(o[k])])];
  };
  value(root);
  return { version: SAVE_VERSION, nodes };
}

/** What was frozen, or null if it's from another version of the game. */
export function thaw(saved) {
  if (saved?.version !== SAVE_VERSION || !Array.isArray(saved.nodes)) return null;
  const made = saved.nodes.map(([kind]) => {
    if (kind === "[]") return [];
    if (kind === "Map") return new Map();
    if (kind === "Set") return new Set();
    if (kind === "WeakSet") return new WeakSet();
    return kind === "{}" ? {} : Object.create(KINDS[kind].prototype);
  });
  const value = (v) => (!Array.isArray(v) ? v : typeof v[0] === "number" ? made[v[0]] : ODD[v[0]]);
  saved.nodes.forEach(([kind, ...rest], i) => {
    const o = made[i];
    if (kind === "[]") for (const v of rest) o.push(value(v));
    else if (kind === "Set") for (const v of rest) o.add(value(v));
    else if (kind === "Map") for (let k = 0; k < rest.length; k += 2) o.set(value(rest[k]), value(rest[k + 1]));
    else for (let k = 0; k < rest.length; k += 2) o[rest[k]] = value(rest[k + 1]);
  });
  return made[0];
}
