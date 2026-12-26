import { darken, makeKit } from "./kit.js";

/**
 * Skins as data: how a team turns out, beyond its two colours (sim/teams.js), so a new team or player is a
 * data entry. Each team's entry is laid over its plain kit (render/kit.js makeKit); players add their own
 * look on top (playerKit): skin, hair, beard, height, build and extras.
 *
 *   pads, padShade   batting pads          grip      the bat handle's grip
 *   gloves, gloveTrim batting gloves      shirt, pants, shade  whites (cream by default)
 *   pantsShade       the trousers' shade (the shirt's by default)
 *   numberColour     the shirt number (the cap colour by default)
 *   odi              the coloured kit worn for anything but a Test: { shirt, shade, pants, pantsShade, numberColour }
 *   change           the same, for when that clashes with the home side's (render/match-kits.js)
 */
export const TEAM_SKINS = {
  AUS: {
    grip: "#1f5a32",
    gloveTrim: "#f2c230",
    odi: { shirt: "#f4c430", shade: "#c79a1c", pants: "#1f6b3a", pantsShade: "#154a28", numberColour: "#1f6b3a" },
    change: { shirt: "#1f6b3a", shade: "#154a28", pants: "#f4c430", pantsShade: "#c79a1c", numberColour: "#f4c430" },
  },
  ENG: {
    grip: "#1d2f6b",
    gloveTrim: "#c8302e",
    odi: { shirt: "#2a64c4", shade: "#1c4a96", pants: "#1a3d7a", pantsShade: "#122c5a", numberColour: "#f4f4f0" },
    change: { shirt: "#d0342c", shade: "#9c2420", pants: "#1a3d7a", pantsShade: "#122c5a", numberColour: "#f4f4f0" },
  },
  NZ: {
    grip: "#141414",
    gloveTrim: "#b8bcc2",
    odi: { shirt: "#1b1b1b", shade: "#0b0b0b", pants: "#1b1b1b", pantsShade: "#050505", numberColour: "#e8e8e8" },
    change: { shirt: "#7cc4d4", shade: "#5796a6", pants: "#1b1b1b", pantsShade: "#050505", numberColour: "#141414" },
  },
  SA: {
    grip: "#0b6b3a",
    gloveTrim: "#f2b81c",
    odi: { shirt: "#128a48", shade: "#0b6436", pants: "#0b6b3a", pantsShade: "#064a28", numberColour: "#f2b81c" },
    change: { shirt: "#f2c230", shade: "#c08c12", pants: "#0b6b3a", pantsShade: "#064a28", numberColour: "#0b6b3a" },
  },
  IND: {
    grip: "#1a3f8f",
    gloveTrim: "#f28c28",
    odi: { shirt: "#2563c9", shade: "#1a4a9c", pants: "#1a3f8f", pantsShade: "#122d68", numberColour: "#f28c28" },
    change: { shirt: "#f28c28", shade: "#bd6717", pants: "#1a3f8f", pantsShade: "#122d68", numberColour: "#1a3f8f" },
  },
  PAK: {
    grip: "#0b5d2a",
    gloveTrim: "#f4f4f0",
    odi: { shirt: "#1d8a4a", shade: "#146637", pants: "#0b5d2a", pantsShade: "#07401d", numberColour: "#f4f4f0" },
    change: { shirt: "#b4dc5a", shade: "#86aa3c", pants: "#0b5d2a", pantsShade: "#07401d", numberColour: "#0b5d2a" },
  },
  SL: {
    grip: "#1c2f7a",
    gloveTrim: "#f4c430",
    odi: { shirt: "#2350a8", shade: "#193c82", pants: "#1c2f7a", pantsShade: "#132158", numberColour: "#f4c430" },
    change: { shirt: "#f4c430", shade: "#c79a1c", pants: "#1c2f7a", pantsShade: "#132158", numberColour: "#1c2f7a" },
  },
  WI: {
    grip: "#7b1b30",
    gloveTrim: "#f2b51c",
    odi: { shirt: "#8a1f3a", shade: "#661629", pants: "#6e1a2e", pantsShade: "#4c1020", numberColour: "#f2b51c" },
    change: { shirt: "#f2b51c", shade: "#c08a12", pants: "#6e1a2e", pantsShade: "#4c1020", numberColour: "#7b1b30" },
  },
  BAN: {
    grip: "#0b5a3c",
    gloveTrim: "#d8343c",
    odi: { shirt: "#0c6a4a", shade: "#074a34", pants: "#0b5a3c", pantsShade: "#063a26", numberColour: "#d8343c" },
    change: { shirt: "#d8343c", shade: "#a0242c", pants: "#0b5a3c", pantsShade: "#063a26", numberColour: "#f4f4f0" },
  },
  AFG: {
    grip: "#1c4fa0",
    gloveTrim: "#d23a3a",
    odi: { shirt: "#1f5fc0", shade: "#16458c", pants: "#1c3f86", pantsShade: "#122a5c", numberColour: "#d23a3a" },
    change: { shirt: "#d23a3a", shade: "#9c2828", pants: "#1c3f86", pantsShade: "#122a5c", numberColour: "#f4f4f0" },
  },
  IRE: {
    grip: "#1f8a4c",
    gloveTrim: "#1c2f5c",
    odi: { shirt: "#3cb45c", shade: "#2a8844", pants: "#1c2f5c", pantsShade: "#121f40", numberColour: "#1c2f5c" },
    change: { shirt: "#1c2f5c", shade: "#121f40", pants: "#1c2f5c", pantsShade: "#121f40", numberColour: "#3cb45c" },
  },
  ZIM: {
    grip: "#c8232c",
    gloveTrim: "#f4c81e",
    odi: { shirt: "#d0282e", shade: "#9a1c22", pants: "#a81e26", pantsShade: "#74141a", numberColour: "#f4c81e" },
    change: { shirt: "#f4c81e", shade: "#c09a12", pants: "#a81e26", pantsShade: "#74141a", numberColour: "#c8232c" },
  },
};

/** A coloured kit from two colours alone, for a team with none written out (the season's clubs). */
const plainColours = (shirt, pants) => ({ shirt, shade: darken(shirt, 34), pants, pantsShade: darken(pants, 24) });

/** A team's kit: its colours as a plain kit, its skin laid over, and its coloured kit when `coloured` ("change": its other one). */
export function teamKit(team, coloured = false) {
  const skin = TEAM_SKINS[team.abbr] ?? {};
  const own = { ...makeKit(team.colour, team.colour2), ...skin };
  if (!coloured) return own;
  const colours =
    coloured === "change"
      ? (skin.change ?? plainColours(team.colour2, team.colour))
      : (skin.odi ?? plainColours(team.colour, team.colour));
  return { ...own, ...colours };
}

/** Limb thickness for each build: slim, average or stocky. */
export const BUILDS = { slim: 0.88, average: 1, stocky: 1.14 };
