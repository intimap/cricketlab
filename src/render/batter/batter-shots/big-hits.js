// The big hits to leg, posed from footage of real ones: his front leg clears out of the way and the bat goes right round him.

/** Down off the hit and back to his guard. */
const settled = {
  px: 11,
  py: -50,
  plane: 0.45,
  frontFootX: 9,
  frontFootY: -10,
  backFootX: -9,
  backFootY: -1,
  frontHeel: 0,
  backHeel: 0,
  pelvisX: -2,
  pelvisY: -43,
  chestX: 5,
  chestY: -72,
  headX: 8,
  headY: -85,
  hipTurn: 74,
  shoulderTurn: 66,
};

export function extendBigHits({ clip, stance, clips }) {
  const out = {};

  out.slogMidwicket = clip(
    "Slog over midwicket",
    0.1,
    { front: [-0.12, 0.5], back: [-0.12, 0.5] },
    [
      [-0.35, "Stance", stance()],
      [
        -0.25,
        "Clear the front leg",
        {
          frontFootX: 1,
          frontFootY: -13,
          frontLift: 4,
          backFootX: -9,
          backFootY: -1,
          pelvisX: -3,
          pelvisY: -42,
          chestX: 5,
          headX: 9,
          px: 15,
          py: -60,
          angle: 108,
          plane: 0.35,
          hipTurn: 78,
          shoulderTurn: 86,
        },
      ],
      [-0.12, "Plant", { frontFootX: -4, frontFootY: -15, frontLift: 0, px: 15, py: -65, angle: 126 }],
      [-0.1, "Coil", { hipTurn: 64, shoulderTurn: 84 }, "in"],
      [
        0,
        "Contact",
        { px: 16, py: -46, angle: -28, plane: 0.3, batFace: 1, hipTurn: 22, shoulderTurn: 14, pelvisX: -4, chestX: 3, headX: 8 },
      ],
      [
        0.07,
        "Through the line",
        {
          px: 6,
          py: -60,
          angle: -100,
          plane: 0.15,
          hipTurn: 2,
          shoulderTurn: -10,
          chestX: 1,
          headX: 5,
          batFace: 0.8,
          backHeel: 3,
        },
      ],
      [0.16, "Round", { px: -6, py: -80, angle: -172, hipTurn: -6, shoulderTurn: -24, pelvisY: -45, chestY: -75, headY: -88 }],
      // Round behind his head, hands up over his front shoulder, his chest at the bowler as he watches it go.
      [0.29, "Finish", { px: -13, py: -85, angle: -236, plane: 0.45, batFace: 0.4, shoulderTurn: -32, chestX: -1, headX: 2 }],
      [0.5, "Hold", {}],
      [0.68, "Unwind", { px: -7, py: -68, angle: -160, plane: 0.3, shoulderTurn: 0, hipTurn: 24, backHeel: 1 }],
      [0.88, "Recover", { ...settled, angle: -44 }],
      [1.14, "Ready", stance()],
    ],
    { group: "Lofted shots" },
  );

  // A yorker dug out with the bottom hand: the wrists whip the blade up off his toes to leg, and round over his head.
  out.helicopter = clip(
    "Helicopter",
    0.09,
    { front: [-0.12, 0.52], back: [-0.12, 0.52] },
    [
      [-0.35, "Stance", stance()],
      [
        -0.24,
        "Clear the front leg",
        {
          frontFootX: 0,
          frontFootY: -11,
          frontLift: 3,
          backFootX: -10,
          backFootY: 0,
          pelvisX: -5,
          pelvisY: -40,
          chestX: 6,
          chestY: -68,
          headX: 12,
          headY: -80,
          px: 17,
          py: -56,
          angle: 118,
          plane: 0.4,
          hipTurn: 74,
          shoulderTurn: 82,
        },
      ],
      [-0.12, "Plant", { frontFootX: -5, frontFootY: -12, frontLift: 0, px: 18, py: -60, angle: 140, headX: 14 }],
      [-0.09, "Coil", { hipTurn: 60, shoulderTurn: 78 }, "in"],
      [
        0,
        "Contact",
        { px: 17, py: -36, angle: -2, plane: 0.5, batFace: 1, hipTurn: 34, shoulderTurn: 34, chestX: 8, headX: 14, pelvisY: -40 },
      ],
      [0.055, "Wrists whip", { px: 13, py: -45, angle: -72, plane: 0.15, hipTurn: 18, shoulderTurn: 14, batFace: 0.8 }],
      [
        0.12,
        "Up to leg",
        {
          px: 6,
          py: -61,
          angle: -148,
          plane: 0.05,
          hipTurn: 6,
          shoulderTurn: 2,
          pelvisY: -44,
          chestY: -73,
          headY: -86,
          headX: 9,
        },
      ],
      [0.19, "Over his head", { px: 6, py: -72, angle: -208, plane: 0.15, shoulderTurn: 6, chestX: 3, headX: 5, backHeel: 3 }],
      // The blade pointing up and away over the off side, his weight fallen away from it to leg.
      [0.27, "Finish", { px: 13, py: -72, angle: -228, plane: 0.2, batFace: 0.5, shoulderTurn: 14, chestX: 2, headX: 4 }],
      [0.52, "Hold", {}],
      // Round the rest of the way to his guard, the way it was going.
      [0.7, "Come down", { px: 15, py: -60, angle: -276, plane: 0.3, hipTurn: 40, shoulderTurn: 44 }],
      [0.9, "Recover", { ...settled, angle: -322 }],
      [1.14, "Ready", { ...stance(), angle: stance().angle - 360 }],
    ],
    { group: "Lofted shots" },
  );

  // The clip off his pads, hit hard: the same wrists, but the bat whips on up over his front shoulder and his back foot
  // hops through after it, all his weight up on the front leg.
  const { frames, downswing } = clips.clipOffPads;
  const before = frames.filter((f) => f.time <= 0).map((f) => [f.time, f.phase, f.pose, f.ease]);
  out.clipOffPadsFull = clip(
    "Clip off the pads, whipped",
    downswing,
    { front: [-0.12, 0.42], back: [-0.12, 0] },
    [
      ...before,
      [
        0.06,
        "Whip through",
        { px: 4, py: -52, angle: -82, plane: 0.05, batFace: 0.75, hipTurn: 46, shoulderTurn: 18, backLift: 3, pelvisZ: 24 },
      ],
      [
        0.13,
        "Up over leg",
        {
          px: -4,
          py: -68,
          angle: -138,
          batFace: 0.6,
          shoulderTurn: 4,
          hipTurn: 24,
          backLift: 11,
          backFootX: -6,
          backFootY: -5,
          pelvisZ: 33,
          pelvisY: -50,
          chestX: 5,
          chestY: -74,
          headX: 9,
          headY: -87,
        },
      ],
      [
        0.23,
        "Finish",
        {
          px: -5,
          py: -82,
          angle: -176,
          plane: 0.3,
          batFace: 0.4,
          hipTurn: 14,
          shoulderTurn: -4,
          backLift: 10,
          backFootX: -9,
          backFootY: -8,
        },
      ],
      [0.42, "Land", { backLift: 0, pelvisZ: 27, pelvisY: -47 }],
      [0.62, "Recover", { ...settled, angle: -40, pelvisZ: undefined, backLift: 1 }],
      [0.9, "Ready", stance()],
    ],
    { group: "Front-foot drives" },
  );
  return out;
}
