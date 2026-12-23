// The cameras the 3D options can use. The two pixel-art looks only have the game's own, behind the striker.
import { STRIKER, CONTACT } from "./play.js";

export const CAMERAS = {
  bat: "Behind the bat",
  tv: "Television",
  stump: "Stump cam",
  ball: "Ball's eye",
  square: "Side on",
  orbit: "Orbit (drag)",
};

/** { eye, at, fov } for camera `id` at this moment of the play. `lightFrom` -1 puts the poster's light on the camera's side. */
export function cameraAt(id, play, orbit) {
  const b = play.ball;
  if (id === "tv") {
    // High behind the bowler's arm, tightening as the ball goes and following it out.
    const k = Math.max(0, Math.min(1, (play.t - CONTACT) / 0.8));
    const e = k * k * (3 - 2 * k);
    return { eye: [2, 11, 58], at: [b.x * 0.75 * e, 0.8, 8 + (b.z * 0.8 - 8) * e], fov: 13 + 13 * e };
  }
  if (id === "stump") return { eye: [0.62, 0.42, -1.5], at: [0.1, 1.05, 9], fov: 50 };
  if (id === "ball") {
    if (play.inHand) return { eye: [b.x, b.y + 0.35, b.z + 1.5], at: [STRIKER.x, 0.7, STRIKER.z], fov: 50 };
    if (play.t < CONTACT) return { eye: [b.x + 0.1, b.y + 0.22, b.z + 0.8], at: [STRIKER.x + 0.1, 0.75, STRIKER.z], fov: 62 };
    const d = Math.hypot(b.x - STRIKER.x, b.z - STRIKER.z) || 1;
    const back = Math.min(2.6, d);
    return {
      eye: [b.x - ((b.x - STRIKER.x) / d) * back, b.y + 0.7, b.z - ((b.z - STRIKER.z) / d) * back],
      at: [b.x + ((b.x - STRIKER.x) / d) * 5, b.y + 0.35, b.z + ((b.z - STRIKER.z) / d) * 5],
      fov: 58,
    };
  }
  if (id === "square") return { eye: [-9, 1.7, 3.4], at: [0, 1.0, 2.6], fov: 32, lightFrom: -1 };
  if (id === "orbit") {
    const c = Math.cos(orbit.up) * orbit.far;
    return {
      eye: [
        STRIKER.x + Math.sin(orbit.round) * c,
        0.7 + Math.sin(orbit.up) * orbit.far,
        STRIKER.z + 0.4 + Math.cos(orbit.round) * c,
      ],
      at: [0.1, 0.9, 1.6],
      fov: 34,
    };
  }
  return { eye: [0, 2.5, -6.6], at: [0.12, 1.75, 5], fov: 31 };
}
