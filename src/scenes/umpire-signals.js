/**
 * What the bowler's end umpire is signalling just now, for every view of him: { pose, phase } (render/figures.js), or
 * null. A no-ball is called as it's bowled and a wide as it goes by; the rest once the ball's dead.
 */

/** How long after the ball's dead he starts (s), and how long a signal lasts. */
const AFTER = 0.35;
const LASTS = 2.8;
/** He gives him out this long after the ball's dead. */
const FINGER = 0.5;

/** Has he given him out, or is he about to with a finger? Bowled, stumped and run out at the other end need none. */
const fingered = (how) => how === "lbw" || how === "caught" || how === "runout";

export function signalled(scene) {
  const { cur, phase, phaseT } = scene;
  // (A review says what he's doing: scenes/review-show.js.)
  if (scene.umpireSays) return scene.umpireSays;
  if (!cur) return null;
  if (phase === "decision") return cur.onField ? { pose: "outFinger", phase: phaseT } : null;
  const rec = cur.done?.rec;
  const res = cur.play?.res;
  // Given LBW, his finger's up from when he gave it (scenes/appeals.js).
  if (rec?.wicket?.how === "lbw" && phase === "after" && cur.fingerAt !== undefined)
    return { pose: "outFinger", phase: scene.now - cur.fingerAt };
  if (rec?.wicket)
    return phase === "after" && phaseT > FINGER && fingered(rec.wicket.how)
      ? { pose: "outFinger", phase: phaseT - FINGER }
      : null;
  const at = signalAt(cur, rec, res, phase, phaseT);
  return at && at.phase >= 0 && at.phase < LASTS ? at : null;
}

function signalAt(cur, rec, res, phase, phaseT) {
  const dead = phase === "after" ? phaseT - AFTER : phase === "return" ? phaseT + 0.7 : null;
  if (rec && dead !== null) {
    if (rec.boundary === 6) return { pose: "six", phase: dead };
    if (rec.boundary === 4) return { pose: "four", phase: dead };
    const extra = rec.extra?.type;
    if (extra === "b" && rec.extra.runs) return { pose: "bye", phase: dead };
    if (extra === "lb" && rec.extra.runs) return { pose: "legBye", phase: dead };
  }
  if (phase !== "flight" && phase !== "after") return null;
  if (cur.delivery?.noBall) return { pose: "noBall", phase: cur.t - 0.12 };
  if (res?.wide && cur.contactDone) return { pose: "wide", phase: cur.t - res.start.t - 0.25 };
  return null;
}
