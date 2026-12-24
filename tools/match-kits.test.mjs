import test from "node:test";
import assert from "node:assert/strict";
import { colourGap, homeSide, kitsFor, TOO_ALIKE } from "../src/render/match-kits.js";
import { homeGroundOf } from "../src/render/home-grounds.js";
import { teamKit } from "../src/render/skins.js";
import { CLUBS } from "../src/sim/season-clubs.js";
import { TEAMS } from "../src/sim/team-list.js";

const nations = Object.values(TEAMS).map((make) => make());
const clubs = Object.values(CLUBS).map((make) => make());

test("whoever's at home, the two sides never look alike, and the home side keeps its own kit", () => {
  for (const teams of [nations, clubs])
    for (const home of teams)
      for (const away of teams.filter((t) => t !== home)) {
        const kits = kitsFor({ format: "t20", home: home.abbr, team: away.abbr }, away, home);
        assert.deepEqual(kits[home.abbr], teamKit(home, true));
        const gap = colourGap(kits[home.abbr].shirt, kits[away.abbr].shirt);
        assert.ok(gap >= TOO_ALIKE, `${away.abbr} at ${home.abbr}: ${gap.toFixed(0)}`);
      }
});

test("visitors only change when they have to", () => {
  const [eng, ind, aus] = [TEAMS.ENG(), TEAMS.IND(), TEAMS.AUS()];
  const at = (home) => ({ format: "odi", ground: homeGroundOf(home), team: "ENG" });
  assert.deepEqual(kitsFor(at("IND"), eng, ind).ENG, teamKit(eng, "change"));
  assert.deepEqual(kitsFor(at("ENG"), eng, ind).IND, teamKit(ind, "change"));
  assert.deepEqual(kitsFor(at("AUS"), eng, aus).ENG, teamKit(eng, true));
  // Whites for both in a Test.
  assert.deepEqual(kitsFor({ ...at("IND"), format: "test" }, eng, ind).ENG, teamKit(eng));
});

test("home is the season's fixture, then whose ground it is, then your side; the innings doesn't matter", () => {
  const [eng, ind] = [TEAMS.ENG(), TEAMS.IND()];
  for (const [a, b] of [
    [eng, ind],
    [ind, eng],
  ]) {
    assert.equal(homeSide({ home: "ENG", ground: homeGroundOf("IND"), team: "IND" }, a, b), "ENG");
    assert.equal(homeSide({ ground: homeGroundOf("IND"), team: "ENG" }, a, b), "IND");
    assert.equal(homeSide({ ground: "parklands", team: "ENG" }, a, b), "ENG");
  }
});
