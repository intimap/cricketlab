/**
 * The big ball: one that could be a hat-trick, the last of a chase that can still be won or tied, or the first that a
 * single hit could win near the end. Rare on purpose, two or three in a match at most. It reads the match and changes
 * nothing; scenes/big-ball.js makes the most of it.
 */

/** The end of a chase, for the winning hit: this few balls left, or this many wickets down. */
const LAST_BALLS = 12;
const LAST_WICKETS = 8;

const runs = (n) => `${n} RUN${n === 1 ? "" : "S"}`;

/** Is the bowler on a hat-trick? `tracker`: sim/moments.js. */
export function onHatTrick(inn, tracker) {
  const last = tracker.lastBalls.get(inn.currentBowler) ?? [];
  return last.length === 2 && last[0] && last[1];
}

/** The ball about to be bowled, if it's a big one: { kind, line }. `hitSeen`: the winning hit has had its moment. */
export function bigBall(inn, tracker, hitSeen = false) {
  const need = inn.runsNeeded;
  if (need !== null && inn.ballsLeft === 1 && need > 0 && need <= 7) {
    const line =
      need === 7 ? "LAST BALL. SIX TO TIE." : `LAST BALL. ${runs(need)} TO WIN${need > 1 ? `, ${need - 1} TO TIE` : ""}.`;
    return { kind: "lastBall", line };
  }
  if (onHatTrick(inn, tracker)) return { kind: "hatTrick", line: "TWO OUT IN TWO BALLS. ONE MORE IS A HAT-TRICK." };
  const late = inn.ballsLeft <= LAST_BALLS || inn.wkts >= LAST_WICKETS;
  if (need !== null && need > 0 && need <= 6 && late && !hitSeen)
    return { kind: "winningHit", line: `${runs(need)} TO WIN. ONE HIT COULD DO IT.` };
  return null;
}

/** What came of it, in a line, once it's in the book: null if it wants none. */
export function bigBallResult(big, rec, inn) {
  if (big.kind === "hatTrick") {
    if (rec.wicket && rec.wicket.how !== "runout" && rec.legal) return "HAT-TRICK! THREE WICKETS IN THREE BALLS.";
    return rec.legal ? "NO HAT-TRICK THIS TIME." : "NOT A FAIR BALL. THE HAT-TRICK'S STILL ON.";
  }
  if (inn.chaseWon) return big.kind === "lastBall" ? "WON OFF THE LAST BALL!" : "THAT'S THE WINNING HIT!";
  if (big.kind !== "lastBall") return null;
  if (!inn.isOver) return "THE LAST BALL'S STILL TO COME.";
  if (inn.runsNeeded === 1) return "TIED OFF THE LAST BALL!";
  return `${inn.bowlTeam.name.toUpperCase()} HOLD ON OFF THE LAST BALL!`;
}
