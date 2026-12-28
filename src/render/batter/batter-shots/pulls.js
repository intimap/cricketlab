// The pulls and the hook, posed from footage of real ones: coiled low with the bat straight up behind his ear, then the
// arms throw it round flat in front of him as his hips whip open, his front leg swings clear and he leans back off it.
// The bat goes round him level (`toOff`, from behind him past the off side to the bowler and on to leg), never under.

/** Coiled on his back foot, his weight low. */
const COILED = {
  backFootX: -3,
  backFootY: 0,
  frontFootX: 4,
  frontFootY: -8,
  pelvisX: -4,
  pelvisY: -39,
  chestX: 5,
  chestY: -66,
  headX: 8,
  headY: -79,
};
/** Tall over his back foot, leaning away from it, his front leg out to leg. */
const CLEAR = {
  pelvisX: -5,
  pelvisY: -46,
  pelvisZ: -13,
  chestX: 4,
  chestY: -75,
  headX: 8,
  headY: -87,
  frontFootX: -11,
  frontFootY: -6,
};

/** Down again and back to his guard. */
const GUARD = {
  px: 12,
  py: -52,
  handZ: 26,
  angle: 40,
  toOff: 0,
  plane: 0.6,
  batFace: 0.8,
  backFootX: -8,
  backFootY: -1,
  frontFootX: 6,
  frontFootY: -9,
  frontLift: 0,
  frontHeel: 0,
  backHeel: 0,
  pelvisX: -2,
  pelvisY: -43,
  pelvisZ: undefined,
  chestX: 5,
  chestY: -72,
  headX: 8,
  headY: -85,
  hipTurn: 72,
  shoulderTurn: 70,
};

function pullShot(clip, stance, name, parts = {}, plant = { front: [-0.15, 0], back: [-0.15, 0.4] }) {
  const { load, contact, through, round, finish, hold } = parts;
  const frames = [
    [-0.32, "Stance", stance()],
    [
      -0.22,
      "Load back",
      {
        ...COILED,
        backLift: 2,
        frontLift: 2,
        px: 15,
        py: -61,
        angle: 128,
        plane: 0.6,
        batFace: 0.7,
        hipTurn: 88,
        shoulderTurn: 94,
        bowlerGripLift: 0,
        ...load,
      },
    ],
    [-0.15, "Plant", { backLift: 0, frontLift: 0, px: 14, py: -68, angle: 154, shoulderTurn: 98 }],
    [-0.1, "Coil", { px: 15, py: -68, angle: 150, toOff: 0, batFace: 0.5, hipTurn: 80, shoulderTurn: 96 }, "in"],
    // Arms out straight at the bowler, the blade level and coming round with its face to leg.
    [
      0,
      "Contact",
      {
        px: 11,
        py: -60,
        handZ: 32,
        angle: 90,
        plane: 0,
        toOff: -72,
        batFace: 0.15,
        pelvisY: -43,
        chestY: -72,
        headY: -85,
        hipTurn: 34,
        shoulderTurn: 30,
        frontHeel: 2,
        pelvisZ: -4,
        frontFootY: -7,
        ...contact,
      },
    ],
    [
      0.06,
      "Rotate through",
      { ...CLEAR, px: -6, py: -63, handZ: 32, angle: 96, toOff: -140, batFace: 0.35, hipTurn: 4, shoulderTurn: -8, ...through },
    ],
    [0.13, "Round", { px: -16, py: -70, handZ: 22, angle: 116, toOff: -190, batFace: 0.45, shoulderTurn: -26, ...round }],
    // The bat up over his front shoulder, watching it go.
    [0.24, "Finish", { px: -17, py: -80, handZ: 14, angle: 146, toOff: -214, hipTurn: -6, shoulderTurn: -34, ...finish }],
    [0.4, "Hold", { ...hold }],
    [
      0.56,
      "Unwind",
      {
        px: -4,
        py: -62,
        handZ: 25,
        angle: 100,
        toOff: -120,
        frontFootX: -2,
        frontFootY: -8,
        frontLift: 2,
        pelvisZ: -3,
        shoulderTurn: 14,
        hipTurn: 24,
      },
    ],
    [0.72, "Recover", GUARD],
    [0.96, "Ready", stance()],
  ];
  return clip(name, 0.1, plant, frames, { group: "Back-foot shots" });
}

export function extendPulls({ clip, stance }) {
  return {
    pull: pullShot(clip, stance, "Pull"),
    // Hit hard: spun right round on his back foot, the front leg off the ground and out straight.
    pullFull: pullShot(clip, stance, "Pull, hit hard", {
      load: { pelvisY: -37, chestY: -64, headY: -77 },
      contact: { frontLift: 2, px: 12 },
      through: { frontFootX: -13, frontFootY: -7, frontLift: 9, pelvisZ: -15, chestX: 6, headX: 10 },
      round: { frontFootX: -20, frontFootY: -6, frontLift: 12, pelvisZ: -17, chestX: 9, headX: 15 },
      finish: { frontFootX: -21, frontFootY: -5, frontLift: 6, py: -86, angle: 152, toOff: -232, shoulderTurn: -42 },
      hold: { frontLift: 0 },
    }),
    // Up by his face: the bat comes round higher, and he sways inside it.
    hook: pullShot(clip, stance, "Hook", {
      load: { pelvisY: -41, chestY: -69, headY: -82 },
      contact: { px: 9, py: -75, angle: 104, pelvisY: -45, chestX: 1, chestY: -74, headX: 7, headY: -87 },
      through: { py: -79, angle: 112, headX: 10 },
      round: { py: -86, angle: 130 },
      finish: { px: -14, py: -92, angle: 152, toOff: -222 },
    }),
  };
}
