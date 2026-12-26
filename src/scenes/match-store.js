import { forget, load, save } from "../engine/storage.js";
import { matchTypeOf } from "../sim/formats.js";
import { playerFixture } from "../sim/season.js";
import { loadSeason } from "./season-store.js";
import { freeze, SAVE_VERSION, thaw } from "../sim/match-saving.js";

/**
 * The match in progress, kept in this browser after every ball (sim/match-saving.js is how a match is written
 * down): one ordinary match and one season match, so neither replaces the other. A ball that was in the air when
 * the page closed is bowled again. Practice and the lessons aren't kept.
 */

const KEYS = { match: "matchSaved", season: "seasonMatchSaved" };
/** This visit's saves, for a browser that won't store them. */
const here = {};

const slotOf = (cfg) => (cfg.format === "season" ? "season" : "match");

/** What the scene knows that the match doesn't. */
const sceneState = (scene) => ({
  teamWalked: scene.teamWalked,
  walkStats: [...scene.walkStats],
  target: scene.target,
  deliveryType: scene.deliveryType,
  effort: scene.effort,
  sides: [...(scene.bowlingSides ?? [])],
  rain: scene.cur?.done?.applied.rain ?? scene.pendingRain ?? null,
});

/** Put it back on a new scene. */
export function restoreScene(scene, { sides, walkStats, rain, ...rest }) {
  Object.assign(scene, rest, { walkStats: new Set(walkStats), bowlingSides: new Map(sides), pendingRain: rain });
}

/** Save the match as it stands between balls. */
export function keepMatch(scene) {
  const { match, cfg } = scene;
  if (scene.nets || cfg.lesson) return;
  const slot = slotOf(cfg);
  const kept = {
    version: SAVE_VERSION,
    at: Date.now(),
    cfg,
    about: about(match, cfg),
    match: freeze(match),
    scene: sceneState(scene),
  };
  here[slot] = kept;
  // Not a stale one in its place, if there's no room for this one.
  if (!save(KEYS[slot], kept)) forget(KEYS[slot]);
}

/** What the menu says of it without unpacking it. */
function about(match, cfg) {
  const { inn } = match;
  const score = `${inn.runs}${inn.wkts >= 10 ? "" : `/${inn.wkts}`}`;
  const [balls, need] = [inn.ballsLeft, inn.runsNeeded];
  return {
    fixture: cfg.fixture ?? null,
    season: cfg.seasonSeed ?? null,
    type: cfg.format === "season" ? "SEASON MATCH" : (matchTypeOf(cfg)?.title ?? "MATCH"),
    score: `${inn.batTeam.abbr} ${score} V ${inn.bowlTeam.abbr}`,
    state: match.result
      ? match.result.text
      : inn.target !== null && !match.clock
        ? `${inn.batTeam.name} need ${need} off ${balls} balls`
        : `${inn.batTeam.name} ${score} after ${Math.floor(inn.legal / 6)}.${inn.legal % 6} overs`,
  };
}

/** The kept match in a slot ("match" or "season"), or null. Its `about` is { type, score, state, fixture, season }. */
export function keptMatch(slot) {
  const kept = (here[slot] ??= load(KEYS[slot], null));
  return kept?.version === SAVE_VERSION ? kept : null;
}

/** The one the menu can offer to carry on with: a season's only if that season's still going. */
export function waitingMatch(slot) {
  const kept = keptMatch(slot);
  if (!kept || slot === "match") return kept;
  const season = loadSeason();
  return season && keptFixture(season, playerFixture(season));
}

export function dropMatch(slot) {
  here[slot] = null;
  forget(KEYS[slot]);
}
export const dropMatchOf = (cfg) => dropMatch(slotOf(cfg));

/** The match itself, ready to go on. */
export const unpack = (kept) => thaw(kept.match);

/** The kept season match, if it's this season's next one. */
export function keptFixture(season, fixture) {
  const kept = keptMatch("season");
  return fixture && kept?.about.fixture === fixture.id && kept.about.season === season.seed ? kept : null;
}
