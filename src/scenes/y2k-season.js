import { HEIGHT, WIDTH } from "../engine/screen.js";
import { tapZone } from "../engine/taps.js";
import { BACK_KEYS, PICK_KEYS } from "../render/foot-keys.js";
import { drawHeading, drawKeys } from "../render/y2k/y2k-parts.js";
import {
  drawY2kButtons,
  drawY2kEmpty,
  drawY2kLadder,
  drawY2kLeaders,
  drawY2kNext,
  drawY2kResults,
} from "../render/y2k/y2k-season.js";
import { battingFirst, FINALISTS, ladder, lastRound, leaders, playerFixture, roundName } from "../sim/season.js";
import { CLUB_NAMES, CLUBS, clubPlace } from "../sim/season-clubs.js";

/** The season's pages in the Y2K look: what scenes/season-scene.js shows, laid out by render/y2k/y2k-season.js. */

/** Each club's colour, looked up once: building a squad to ask is slow. */
const colours = new Map();
function side(club) {
  if (!colours.has(club)) colours.set(club, CLUBS[club]?.().colour);
  return { name: clubPlace(club), colour: colours.get(club) };
}

export function drawY2kSeason(scene) {
  const { season: s, page } = scene;
  drawHeading({ results: "RESULTS", stats: "SEASON STATS" }[page] ?? "SEASON", `YOU: ${CLUB_NAMES[s.club] ?? s.club}`);
  if (page === "results") drawResults(s);
  else if (page === "stats") drawStats(s);
  else return drawHub(scene);
  drawKeys(BACK_KEYS);
  // (Anywhere will do: there's nothing else to press.)
  tapZone(0, 0, WIDTH, HEIGHT, { dir: 0 });
}

function drawHub({ season: s, buttons, sel }) {
  const title =
    s.round === 0 ? "THE LADDER" : s.round <= s.rounds.length ? `LADDER AFTER ${roundName(s, s.round - 1)}` : "FINAL LADDER";
  const rows = ladder(s).map((r) => ({ ...r, ...side(r.club), mine: r.club === s.club }));
  drawY2kLadder(title, rows, FINALISTS);
  const fixture = playerFixture(s);
  if (s.champion) {
    const words = s.champion === s.club ? "WHAT A SEASON!" : "THERE'S ALWAYS NEXT SEASON";
    drawY2kNext("CHAMPIONS", [side(s.champion)], [words]);
  } else if (fixture) {
    const where = fixture.home === s.club ? "AT HOME" : "AWAY";
    const first = battingFirst(s, fixture) === s.club ? "BAT" : "BOWL";
    drawY2kNext(`NEXT: ${roundName(s)}`, [side(fixture.home), side(fixture.away)], [`${where}. YOU ${first} FIRST, 20 OVERS`]);
  }
  drawY2kButtons(
    buttons.map(([, label]) => label),
    sel,
  );
  drawKeys(PICK_KEYS);
}

function drawResults(s) {
  const last = lastRound(s);
  if (!last) return drawY2kEmpty("NO RESULTS YET");
  drawY2kResults(
    last.map((f) => {
      const { totals, text, top, winner } = s.results[f.id];
      const best = [];
      if (top?.bat) best.push(`${top.bat.name.toUpperCase()} ${top.bat.runs}${top.bat.out ? "" : "*"}`);
      if (top?.bowl) best.push(`${top.bowl.name.toUpperCase()} ${top.bowl.wkts}/${top.bowl.runs}`);
      return {
        sides: totals.map((t) => ({ ...side(t.club), score: `${t.runs}/${t.wkts}`, won: t.club === winner })),
        text: text.toUpperCase(),
        best,
        mine: f.home === s.club || f.away === s.club,
      };
    }),
  );
}

function drawStats(s) {
  const { bat, bowl } = leaders(s);
  if (!bat.length) return drawY2kEmpty("NO MATCHES PLAYED YET");
  const row = (b, value, more) => ({ name: b.name.toUpperCase(), club: clubPlace(b.club), value, more });
  drawY2kLeaders([
    {
      title: "MOST RUNS",
      color: "#5fe0ff",
      rows: bat.map((b) => row(b, b.runs, `HS ${b.best}   AVE ${b.outs ? (b.runs / b.outs).toFixed(1) : "-"}`)),
    },
    {
      title: "MOST WICKETS",
      color: "#b6ff3a",
      rows: bowl.map((b) => row(b, b.wkts, `ECON ${b.balls ? ((b.runs * 6) / b.balls).toFixed(2) : "-"}`)),
    },
  ]);
}
