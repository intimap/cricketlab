// The teams' home grounds (render/home-grounds.js): one for every team, on the menu, drawn from maps the
// kit can draw, with hills and walls low enough to leave sky over them, their own commentary and their own weather.
import test from "node:test";
import assert from "node:assert/strict";
import { HOME_GROUNDS, homeGroundOf } from "../src/render/home-grounds.js";
import { GROUNDS, GROUND_CHOICES } from "../src/render/grounds.js";
import { TEAM_IDS } from "../src/sim/team-list.js";
import { PART_KINDS } from "../src/render/venue/venue-parts.js";
import { ridgeHeight } from "../src/render/venue/venue-landmarks.js";
import { venuePicture, clearVenueCache } from "../src/render/venue/venue-build.js";
import { polar } from "../src/render/venue/venue-map.js";
import { venueCall } from "../src/sim/booth-venue-lines.js";
import { rollWeather } from "../src/sim/weather.js";
import { Rng } from "../src/sim/rng.js";
import { playAtHome } from "../src/scenes/menu-teams.js";

const pitch = { type: { id: "green" }, wear: 0, roughPatches: [] };

test("every team has its own home ground, on the menu, built from a map the kit can draw", () => {
  const names = new Set();
  for (const team of TEAM_IDS) {
    const id = homeGroundOf(team);
    assert.ok(id && GROUND_CHOICES.includes(id), `${team}'s home ground is on the menu`);
    const map = GROUNDS[id].venue;
    assert.equal(map, HOME_GROUNDS[team].map);
    assert.equal(map.ends.length, 2);
    for (const p of map.parts) assert.ok(PART_KINDS.includes(p.kind), `${id}: ${p.kind}`);
    names.add(map.name);
  }
  assert.equal(names.size, TEAM_IDS.length, "every ground has its own name");
});

test("choosing your team takes the match to its home ground and its usual pitch", () => {
  const cfg = { team: "IND", ground: "parklands", pitch: "green" };
  playAtHome(cfg);
  assert.deepEqual([cfg.ground, cfg.pitch], ["gulmohar", "dust"]);
  cfg.team = "ENG";
  playAtHome(cfg);
  assert.deepEqual([cfg.ground, cfg.pitch], ["abbeyfield", "green"]);
});

test("the commentary knows every home ground, and each has its own weather", () => {
  for (const team of TEAM_IDS) {
    const id = homeGroundOf(team);
    assert.ok(venueCall(id, "green", "afternoon", false, (list) => list[0]).length > 10, `${id} has its scene-setters`);
  }
  // Over many days it rains more at Abbeyfield than at Five Rivers, and is hot more often at Gulmohar.
  const count = (ground, kind) => {
    const rng = new Rng(7);
    let n = 0;
    for (let i = 0; i < 3000; i++) if (rollWeather(rng, ground).id === kind) n++;
    return n;
  };
  assert.ok(count("abbeyfield", "rain") > count("fiveRivers", "rain") + 300);
  assert.ok(count("gulmohar", "hot") > count("abbeyfield", "hot") + 600);
});

test("hills and walls stay under the top of the close view, so there's sky over them", () => {
  // The close view shows about 0.065 m up for every metre out above the horizon (render/camera.js).
  for (const team of TEAM_IDS) {
    const map = GROUNDS[homeGroundOf(team)].venue;
    for (const p of map.parts.filter((q) => q.kind === "ridge")) {
      const steps = 90;
      for (let i = 0; i <= steps; i++) {
        const b = p.from + (((p.to - p.from + 360) % 360 || 360) * i) / steps;
        assert.ok(ridgeHeight(p, b) / p.radius < 0.055, `${map.name}: the ridge at ${b.toFixed(0)} is too tall`);
      }
    }
    for (const p of map.parts.filter((q) => q.kind === "rampart")) assert.ok(p.height / p.radius < 0.06, map.name);
  }
  // And the pictures agree: from the mountain end at Kloof and the hills end at Tussock, sky over the hills.
  clearVenueCache();
  const row = 24 + 6;
  for (const id of ["kloof", "tussock"]) {
    const ground = GROUNDS[id];
    const pic = venuePicture(ground.venue, ground, pitch, "close", 1);
    let sky = 0;
    for (let x = 0; x < pic.w; x++) if (pic.depth[row * pic.w + x] === Infinity) sky++;
    assert.ok(sky > pic.w * 0.3, `${ground.name}: ${sky} px of sky`);
  }
});

test("by the sea, nothing that stands on land is in the water", () => {
  const afloat = ["shore", "pier", "yachts", "path", "ridge", "lighthouse"];
  for (const id of ["fortGreen", "tradewinds"]) {
    const map = GROUNDS[id].venue;
    const shore = map.parts.find((p) => p.kind === "shore");
    for (const p of map.parts.filter((q) => !afloat.includes(q.kind))) {
      const reach = p.top ?? p.r1 ?? (p.radius ?? 0) + (p.depth ?? 4);
      for (const b of p.bearing !== undefined ? [p.bearing] : [p.from, p.to]) {
        const out = -polar(b, reach).z;
        const between = p.from !== undefined && (180 - p.from + 360) % 360 < (p.to - p.from + 360) % 360;
        assert.ok(out < shore.sand && !between, `${id}: ${p.kind} at ${b} is ${out.toFixed(0)} m towards the sea`);
      }
    }
  }
});
