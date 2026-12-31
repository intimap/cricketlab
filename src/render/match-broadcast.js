import { WIDTH, COLORS, ctx, fillRect, drawPanel, drawBar } from "../engine/screen.js";
import { drawText } from "../engine/text.js";
import { clamp } from "../math.js";
import { reviewOutcome, trackingChecks } from "../sim/ball-tracking.js";
import { PLAIN, SHOW } from "./review/review-times.js";
import { projectClose } from "./camera.js";
import { drawBroadcastBanner, drawDisplayBanner } from "./hud.js";
import { dropStory } from "../sim/drops.js";
import { playerKit } from "./kit.js";
import { playerBust } from "./y2k/y2k-busts.js";
import { drawReplayTag } from "./replay-overlay.js";
import { TEXT } from "./text-styles.js";
import { drawChip } from "./chips.js";

/** How long the on-field call's up before it can be reviewed (s). A review's own times are in render/review/review-times.js. */
export const ON_FIELD_TIME = 0.9;
/** A wicket or boundary's celebration holds this long (s) before it can be skipped. */
export const CELEBRATION_HOLD = 2;

const SAFE = COLORS.mint;

/** Why a ball that was hitting the stumps is still not out, for the verdict card. */
const SAVED_BY = {
  "PITCHING: OUTSIDE LEG": "PITCHED OUTSIDE LEG",
  "IMPACT: OUTSIDE OFF": "IMPACT OUTSIDE THE LINE",
  "IMPACT: TOO FAR DOWN": "STRUCK TOO FAR DOWN THE PITCH",
};

/** Four wides or byes to the rope aren't the batter's FOUR. */
const EXTRAS = { wd: "WIDES", b: "BYES", lb: "LEG BYES" };
const byExtras = (rec) => !rec.wicket && EXTRAS[rec.extra?.type];

export function drawMatchBroadcast(scene) {
  const cur = scene.cur;
  if (scene.phase === "decision") {
    drawBroadcastBanner(`ON-FIELD: ${cur.onField ? "OUT" : "NOT OUT"}`, cur.onField ? COLORS.red : SAFE, "", 1);
    const side = cur.onField ? "bat" : "bowl";
    const left = scene.inn.reviews[side];
    if (scene.phaseT >= ON_FIELD_TIME && side === (scene.human === "bowl" ? "bowl" : "bat") && left > 0) {
      const secs = scene.reviewTimeLeft;
      drawPanel(150, 165, 340, 74, "rgba(10,28,18,0.96)", COLORS.gold);
      drawChip({ x: 162, y: 175, w: 154, h: 34, label: "REVIEW", letter: "R", on: true, does: { key: "KeyR" } });
      drawChip({ x: 324, y: 175, w: 154, h: 34, label: "ACCEPT IT", letter: "SPACE", does: { key: "Space" } });
      drawText(`${left} LEFT`, WIDTH / 2, 215, { align: "center", ...TEXT.body });
      drawBar(162, 228, 316, 4, secs / 10, secs < 3 ? COLORS.red : COLORS.gold);
    }
  }
  if (scene.phase === "review") {
    // The full show has pictures for all but the words at the end (scenes/review-show.js).
    const times = cur.show ? SHOW : PLAIN;
    if (scene.phaseT < PLAIN.replay && !cur.show) {
      drawReplayTag(WIDTH / 2, 46, "center");
      drawText("BALL TRACKING", WIDTH / 2, 69, { align: "center", ...TEXT.secondary, ...TEXT.overPlay });
    } else if (scene.phaseT < PLAIN.verdict && !cur.show) drawReview(scene, scene.phaseT - PLAIN.replay);
    else if (scene.phaseT >= (cur.show ? SHOW.words : PLAIN.verdict)) drawVerdict(cur, scene.phaseT - times.words);
  }
  const rec = cur?.done?.rec;
  if (scene.phase === "after" && rec?.boundary && byExtras(rec))
    drawBroadcastBanner(`${rec.extra.runs === 5 ? "FIVE" : "FOUR"} ${byExtras(rec)}`, COLORS.gold, "", 1);
  else if (scene.phase === "after" && (rec?.wicket || rec?.boundary)) {
    const batter = scene.inn.bat[rec.wicket ? rec.wicket.batter : rec.striker];
    // An LBW says so (in white); any other wicket is a WICKET! (red).
    const lbw = rec.wicket?.how === "lbw";
    const title = lbw ? "LBW!" : rec.wicket ? "WICKET!" : rec.boundary === 6 ? "SIX!" : "FOUR!";
    const palette = lbw ? "lbw" : rec.wicket ? "out" : rec.boundary === 6 ? "six" : "four";
    const how = rec.wicket
      ? (rec.wicket.how === "runout" ? "RUN OUT" : rec.wicket.caughtBehind ? "CAUGHT BEHIND" : rec.wicket.how.toUpperCase()) +
        "  -  "
      : "";
    drawDisplayBanner(
      title,
      palette,
      [`${how}${batter.p.short.toUpperCase()} ${batter.runs} (${batter.balls})`, rec.wicket && dropStory(batter)]
        .filter(Boolean)
        .join("  -  "),
      Math.min(1, scene.phaseT / 0.15),
      scene.phaseT >= CELEBRATION_HOLD,
      { t: scene.phaseT, bust: playerBust(batter.p.name, playerKit(scene.kitBat, batter.p), "helmet") },
    );
  }
}

/** The verdict, `t` s in: in the plain review the call comes first, in words. */
function drawVerdict(cur, t) {
  const { out, changed } = reviewOutcome({ onField: cur.onField, by: cur.reviewBy, verdict: cur.tracking.verdict });
  const call = changed ? "DECISION OVERTURNED" : "ORIGINAL DECISION STANDS";
  const sub =
    cur.tracking.verdict === "umpiresCall" ? "UMPIRE'S CALL - REVIEW RETAINED" : (!out && SAVED_BY[cur.tracking.reason]) || call;
  if (t < 0) drawBroadcastBanner(call, out ? COLORS.red : SAFE, sub === call ? "" : sub, 1);
  else if (cur.show) {
    // Across his belt, clear of the raised finger.
    ctx.save();
    ctx.translate(0, 148);
    drawDisplayBanner(out ? "OUT" : "NOT OUT", out ? "out" : "notOut", sub, 1, false, { t });
    ctx.restore();
  } else drawDisplayBanner(out ? "OUT" : "NOT OUT", out ? "out" : "notOut", sub, 1, false, { t });
}

function drawTrackingBoxes(lines, time) {
  drawText("BALL TRACKING", 510, 58, { align: "center", ...TEXT.section });
  lines.forEach(([label, value, tone], i) => {
    const ready = time >= 1 + i * 0.6;
    const color = !ready ? COLORS.dim : { call: COLORS.gold, safe: SAFE, out: COLORS.red }[tone];
    drawPanel(405, 73 + i * 43, 215, 37, "rgba(10,28,18,0.96)", color);
    drawText(label, 415, 79 + i * 43, { ...TEXT.secondary });
    drawText(ready ? value : "CHECKING...", 512, 92 + i * 43, { align: "center", color });
  });
}

/** The ball-tracking replay, `t` seconds in. */
function drawReview(scene, t) {
  const cur = scene.cur;
  const res = cur.play.res;
  const d = cur.delivery;
  const k = clamp(t / 1.6);
  const end = d.samples.findIndex((s) => s.z < 0);
  const last = Math.floor((end < 0 ? d.samples.length : end) * k);
  const impact = res.start.pos;
  for (let i = 0; i < last; i += 3) {
    const s = d.samples[i];
    const p = projectClose(s.x, s.y, s.z);
    // Real path up to the pad, projected path after it.
    fillRect(p.x - 1, p.y - 1, 3, 3, s.z > impact.z ? COLORS.blue : "#ff8a7a");
  }
  if (d.pitchedAt && k > 0.5) {
    const p = projectClose(d.pitchedAt.x, 0, d.pitchedAt.z);
    fillRect(p.x - 4, p.y - 1, 9, 3, COLORS.white);
  }
  const lines = trackingChecks(cur.play, cur.tracking).map(({ label, value, tone }) => [label, value, tone]);
  drawTrackingBoxes(lines, t);
}
