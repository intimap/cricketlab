/** Chances put down: kept on the batter ({ on: his score when it went down, by: whose hands }), and what they've cost. */

/** Did a fielder drop a chance that would have been out? (Not off a no-ball or a free hit.) */
export const putDown = (rec) => !!rec.dropped && !rec.freeHit && rec.extra?.type !== "nb";

/** Remember one against this batter, who was `on` before the ball. (Run out off the same ball, it didn't matter.) */
export function noteDrop(batter, rec, on) {
  if (putDown(rec) && rec.wicket?.batter !== rec.striker) (batter.drops ??= []).push({ on, by: rec.dropped });
}

/** The runs he's made since he was first put down. */
export const dropCost = (batter) => (batter.drops?.length ? batter.runs - batter.drops[0].on : 0);

/** "DROPPED ON 5", "DROPPED ON 5 AND 40", or "" for a batter who's given no chance. */
export function dropWords(batter) {
  const ons = (batter.drops ?? []).map((d) => d.on);
  if (ons.length > 2) return `DROPPED ${ons.length} TIMES, FIRST ON ${ons[0]}`;
  return ons.length ? `DROPPED ON ${ons.join(" AND ")}` : "";
}

/** The same with what it cost, once that's worth saying. */
const DEAR = 10;
export function dropStory(batter) {
  const cost = dropCost(batter);
  return dropWords(batter) + (cost >= DEAR ? `, COST ${cost}` : "");
}
