/**
 * What every player is drawn with: kit colours, a player's own looks (skin, hair, beard, height),
 * facial hair, and the shared drawing helpers (mirroring for the front view, sun-stretched shadows).
 */

export const HAIR = "#3b2a1e";

/** A player's own kit: the team's, with his skin, hair, beard, shirt number and height (see teams.js looks). */
export function playerKit(teamKit, player) {
  const look = player?.look ?? {};
  return {
    ...teamKit,
    // Whose habits he runs with (render/rig/figure-gait.js).
    name: player?.name,
    skin: look.skin ?? teamKit.skin,
    hair: look.hair ?? HAIR,
    hairStyle: look.hairStyle ?? "short",
    beard: look.beard ?? "none",
    number: look.number ?? 0,
    extras: look.extras ?? [],
    height: look.height ?? 1.82,
    // Slim, average or stocky (render/skins.js BUILDS); a left-hander is drawn mirrored.
    build: look.build ?? "average",
    hand: player?.hand ?? look.hand ?? "right",
  };
}

/** Test whites with team-coloured cap and accents. */
export function makeKit(cap, cap2, skin = "#d8a27a") {
  return { cap, cap2, shirt: "#f7f2e2", shade: "#cdc4a5", pants: "#eee6cf", skin };
}

export function darken(hex, amount = 40) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - amount);
  const g = Math.max(0, ((n >> 8) & 255) - amount);
  const b = Math.max(0, (n & 255) - amount);
  return `rgb(${r},${g},${b})`;
}
