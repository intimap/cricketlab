import { COLORS } from "../engine/screen.js";
import { deepLimit, inPowerplay, powerplayOvers, countOutside, allowedSpot } from "../sim/powerplay.js";
import { SHARPNESS } from "../sim/captain.js";

/**
 * The captaincy as the player sees it (sim/captain.js, sim/powerplay.js): how sharp the computer's captain is
 * for the level played at, the notices when the ring's limits change or a fielder is moved for the batter, and
 * the limits when the player sets a field of their own.
 */

/** The computer captain is as sharp as the level says. */
export function setCaptain(scene) {
  scene.match.sharp = SHARPNESS[scene.assist] ?? SHARPNESS.normal;
}

const limited = (inn) => Number.isFinite(deepLimit(inn));

/** Before each ball: say so if the limit on men outside the ring has changed, or the captain has moved someone for you. */
export function noteCaptain(scene) {
  const inn = scene.inn;
  if (limited(inn) && (scene.ringSaid?.inn !== inn || scene.ringSaid.limit !== deepLimit(inn))) {
    const before = scene.ringSaid?.inn === inn ? scene.ringSaid.limit : null;
    const limit = deepLimit(inn);
    scene.ringSaid = { inn, limit };
    if (inPowerplay(inn)) scene.flash("POWERPLAY: ONLY 2 OUTSIDE THE RING", COLORS.gold);
    else if (before === 2) scene.flash(`POWERPLAY OVER: ${limit} CAN GO OUT`, COLORS.gold);
  }
  const moved = inn.fieldChange;
  inn.fieldChange = null;
  if (moved && scene.human === "bat") scene.flash(`${moved.from} GOES TO ${moved.to}`.toUpperCase(), COLORS.gold);
  return scene.human === "bat" ? moved : null;
}

/** The score bar's lower line in the powerplay (a chase shows what's needed instead). */
export function powerplayLine(inn) {
  if (!inPowerplay(inn) || inn.target !== null) return null;
  return `POWERPLAY: OVER ${inn.overNo + 1} OF ${powerplayOvers(inn.oversLimit)}`;
}

/** Setting the field: how many are out, of how many allowed, or null where there's no limit. */
export function ringLine(inn) {
  return limited(inn) ? `OUTSIDE THE RING: ${countOutside(inn.placements)} OF ${deepLimit(inn)}` : null;
}

/** Where the player may put fielder `idx`: brought in to the ring, and told why, if too many are out already. */
export function placeWithin(scene, idx, pos) {
  const spot = allowedSpot(scene.inn, idx, pos);
  if (spot !== pos && scene.ringTold !== idx) {
    scene.ringTold = idx;
    scene.flash(`ONLY ${deepLimit(scene.inn)} OUTSIDE THE RING${inPowerplay(scene.inn) ? " IN THE POWERPLAY" : ""}`, COLORS.red);
  } else if (spot === pos) scene.ringTold = null;
  return spot;
}
