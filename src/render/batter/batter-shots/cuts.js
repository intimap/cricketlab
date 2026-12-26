// The cuts, posed from footage of real ones: the bat comes down from up behind his back shoulder, the arms throw it at
// the ball square of him, and it carries on round in front of him and up over his front shoulder.

/** Back and across, side-on to the ball. */
const BACK = {
  backFootX: -11,
  backFootY: 0,
  frontFootX: 4,
  frontFootY: -6,
  pelvisX: -5,
  pelvisY: -42,
  chestX: 4,
  chestY: -70,
  headX: 7,
  headY: -84,
};

/** One of them: where the hands and blade meet the ball, go through it, come round him and end up, and his body as they do. */
function cutShot(clip, stance, name, { load, contact, through, round, finish }) {
  const frames = [
    [-0.3, "Stance", stance()],
    [
      -0.22,
      "Move back",
      { ...BACK, backLift: 2, px: 14, py: -58, angle: 118, plane: 0.5, hipTurn: 85, shoulderTurn: 92, bowlerGripLift: 2 },
    ],
    [-0.13, "Plant", { backLift: 0, px: 12, py: -64, angle: 142, plane: 0.45, batFace: 0.6 }],
    [-0.075, "Load", { px: 13, py: -65, angle: 146, plane: 0.4, shoulderTurn: 96, ...load }, "in"],
    [0, "Contact", { px: 25, py: -53, angle: 80, plane: 0, batFace: 1, hipTurn: 82, shoulderTurn: 92, ...contact }],
    // Both arms out straight after it, the blade still flat.
    [0.045, "Cut through", { px: 23, py: -57, angle: 88, toOff: -48, batFace: 0.9, shoulderTurn: 84, ...through }],
    [0.11, "Round the front", { px: 12, py: -66, angle: 112, toOff: -105, batFace: 0.6, shoulderTurn: 72, ...round }],
    [0.22, "Finish", { px: 0, py: -74, angle: 146, toOff: -145, batFace: 0.45, hipTurn: 74, shoulderTurn: 58, ...finish }],
    [0.36, "Hold", {}],
    [
      0.6,
      "Recover",
      {
        ...BACK,
        px: 12,
        py: -53,
        angle: 58,
        toOff: -45,
        plane: 0.4,
        frontFootX: 6,
        frontFootY: -9,
        frontHeel: 0,
        backFootX: -9,
        backFootY: -1,
        backLift: 1,
        backHeel: 0,
        pelvisX: -3,
        pelvisY: -43,
        chestX: 6,
        chestY: -72,
        headX: 9,
        headY: -85,
        hipTurn: 82,
        shoulderTurn: 79,
      },
    ],
    [0.88, "Ready", stance()],
  ];
  return clip(name, 0.075, { front: [-0.13, 0.36], back: [-0.13, 0.36] }, frames, { group: "Back-foot shots" });
}

/** Up on his toes, throwing everything at it. */
const TOES = { pelvisY: -47, chestY: -76, headY: -89, backHeel: 5, frontHeel: 5 };
/** Leaning back from under it, to get it up over the slips. */
const UNDER = { chestX: 0, headX: 1, pelvisY: -44, chestY: -73, headY: -86 };

export function extendCuts({ clip, stance }) {
  const make = (name, parts) => cutShot(clip, stance, name, parts);
  return {
    cut: make("Cut", {}),
    // Hit hard: both heels off the ground and the bat right round over his shoulder.
    cutFull: make("Cut, hit hard", {
      load: { py: -69, angle: 154 },
      contact: { px: 27, py: -55, pelvisY: -45, chestY: -74, headY: -87, backHeel: 2 },
      through: { px: 24, py: -61, ...TOES },
      round: { px: 11, py: -76, angle: 118, shoulderTurn: 62 },
      finish: { px: -6, py: -86, angle: 128, toOff: -168, shoulderTurn: 40, hipTurn: 64 },
    }),
    upperCut: make("Upper cut", {
      load: { py: -68, angle: 142 },
      contact: { ...UNDER, px: 23, py: -71, angle: 96, batFace: 0.95 },
      through: { px: 22, py: -80, angle: 116, toOff: -25 },
      round: { px: 15, py: -90, angle: 138, toOff: -65, pelvisY: -47, chestY: -76, headY: -89, frontHeel: 3 },
      finish: { px: 6, py: -94, angle: 158, toOff: -100, shoulderTurn: 70 },
    }),
  };
}
