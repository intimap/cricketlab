import test from "node:test";
import assert from "node:assert/strict";
import { TEAMS, TEAM_IDS } from "../src/sim/team-list.js";
import { TEAM_SKINS } from "../src/render/skins.js";
import { createMatch, MATCH_TYPES, matchTypeOf, sideFor } from "../src/sim/formats.js";
import { sentenceCase } from "../src/render/commentary-case.js";
import { Rng } from "../src/sim/rng.js";

const SIDES = MATCH_TYPES.map((t) => t.side);

test("the ICC's twelve full members are on the menu, each with its kit", () => {
  assert.deepEqual(TEAM_IDS, ["AUS", "ENG", "NZ", "SA", "IND", "PAK", "SL", "WI", "BAN", "AFG", "IRE", "ZIM"]);
  for (const id of TEAM_IDS) assert.ok(TEAM_SKINS[id]?.odi && TEAM_SKINS[id].change, `${id} kits`);
});

test("every team has an XI for each format, with a captain, a keeper and enough bowlers", () => {
  for (const id of TEAM_IDS)
    for (const side of SIDES) {
      const what = `${id} ${side}`;
      const team = TEAMS[id](side);
      assert.equal(team.abbr, id);
      assert.equal(team.players.length, 11, what);
      assert.equal(new Set(team.players.map((p) => p.name)).size, 11, `${what} names`);
      assert.equal(team.players.filter((p) => p.captain).length, 1, `${what} captain`);
      assert.equal(team.players.filter((p) => p.keeper).length, 1, `${what} keeper`);
      assert.ok(team.players.filter((p) => p.bowl).length >= 5, `${what} bowlers`);
      assert.ok(
        team.players.every((p) => p.name.length <= 20),
        `${what} names fit the team sheet`,
      );
    }
});

test("a team's side changes with the format, but a player is as good in all of them", () => {
  for (const id of TEAM_IDS) {
    const [t20, odi, five] = SIDES.map((side) => TEAMS[id](side).players);
    const names = (side) => side.map((p) => p.name).join();
    assert.equal(new Set([names(t20), names(odi), names(five)]).size, 3, `${id} has three sides`);
    for (const p of t20) {
      const same = five.find((q) => q.name === p.name);
      if (same) assert.deepEqual(same.bat, p.bat, p.name);
    }
  }
});

test("the menu's three kinds of match each send out the right side", () => {
  assert.deepEqual(
    MATCH_TYPES.map((t) => [t.title, t.overs]),
    [
      ["T20", 20],
      ["ODI", 50],
      ["TEST MATCH", undefined],
    ],
  );
  for (const { format, overs, side } of MATCH_TYPES) {
    const cfg = { format, overs, mode: "bowl", pitch: "green", ground: "parklands", team: "IRE", opponent: "BAN" };
    assert.equal(sideFor(cfg), side);
    const m = createMatch(cfg, new Rng(3));
    assert.deepEqual(
      m.inn.batTeam.players.map((p) => p.name),
      TEAMS.BAN(side).players.map((p) => p.name),
    );
  }
  assert.equal(matchTypeOf({ format: "match", overs: 10 }), null);
  assert.equal(matchTypeOf({ format: "classic", overs: 20 }), null);
});

test("every player in every side has a capital in the commentary", () => {
  for (const id of TEAM_IDS)
    for (const side of SIDES)
      for (const p of TEAMS[id](side).players) {
        const said = sentenceCase(`WELL PLAYED, ${p.short.toUpperCase()}.`);
        assert.match(said, /^Well played, (de )?[A-Z]/, `${p.name}: ${said}`);
      }
});
