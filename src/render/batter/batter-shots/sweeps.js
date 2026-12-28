// The sweeps, posed from footage of real ones: a long stride out to the pitch of it, his back knee down on the turf and
// his head over the front one, the bat coming round flat in front of him and, for the full ones, right round his neck.

/** Down on his back knee: his thigh upright over it, never sitting on the ground. */
const KNEELING = {
  frontFootX: 13,
  frontFootY: -15,
  frontLift: 0,
  backFootX: -10,
  backFootY: -1,
  pelvisX: -3,
  pelvisY: -34,
  crouch: 24,
  chestX: 7,
  chestY: -61,
  headX: 12,
  headY: -74,
};

function sweepShot(clip, stance, name, { low, load, contact, through, finish, unwind = {}, rise }) {
  const frames = [
    [-0.34, "Stance", stance()],
    [
      -0.24,
      "Get low",
      {
        frontFootX: 11,
        frontFootY: -13,
        frontLift: 3,
        backFootX: -10,
        backFootY: -2,
        pelvisX: -3,
        pelvisY: -39,
        crouch: 12,
        chestX: 7,
        chestY: -67,
        headX: 11,
        headY: -80,
        px: 17,
        py: -56,
        angle: 112,
        plane: 0.5,
        hipTurn: 74,
        shoulderTurn: 82,
        bowlerGripLift: 3,
        ...low,
      },
    ],
    [-0.11, "Plant", { ...KNEELING, hipTurn: 56, ...load }],
    [-0.09, "Set the bat", load, "in"],
    [0, "Contact", contact],
    [0.07, "Sweep through", through],
    [0.18, "Finish", finish],
    [0.32, "Hold", {}],
    [0.45, "Unwind", unwind],
    [
      0.6,
      "Rise",
      {
        frontFootX: 13,
        frontFootY: -11,
        frontLift: 2,
        backFootX: -10,
        backFootY: -2,
        pelvisX: -3,
        pelvisY: -40,
        crouch: 8,
        chestX: 6,
        chestY: -68,
        headX: 10,
        headY: -81,
        px: 12,
        py: -50,
        handZ: 26,
        angle: 60,
        plane: 0.4,
        toOff: -45,
        hipTurn: 74,
        shoulderTurn: 68,
        ...rise,
      },
    ],
    [0.9, "Ready", { ...stance(), handZ: undefined }],
  ];
  return clip(name, 0.09, { front: [-0.11, 0.34], back: [-0.11, 0.34] }, frames, { group: "Sweeps" });
}

/** The bat up behind his back shoulder, and out in front of him to meet it, the blade level. */
const BEHIND = { px: 15, py: -57, angle: 140, plane: 0.5, batFace: 0.6, shoulderTurn: 84 };
const MEET = { px: 12, py: -37, handZ: 40, angle: 78, plane: 0, toOff: -62, batFace: 0.2, hipTurn: 40, shoulderTurn: 34 };
/** Wrapped round his neck, his hands by his front ear. */
const NECK = { px: -8, py: -62, handZ: 26, angle: 138, toOff: -238, batFace: 0.45, hipTurn: 18, shoulderTurn: -30 };
/** Back out of it the way it went. */
const UNWIND = { px: 2, py: -60, handZ: 36, angle: 112, toOff: -130, shoulderTurn: 14, hipTurn: 40 };

export function extendSweeps({ clip, stance }) {
  const make = (name, parts) => sweepShot(clip, stance, name, parts);
  return {
    sweep: make("Sweep", {
      load: BEHIND,
      contact: MEET,
      through: { px: -4, py: -42, handZ: 42, angle: 92, toOff: -140, batFace: 0.35, hipTurn: 24, shoulderTurn: -4 },
      finish: NECK,
      unwind: UNWIND,
    }),
    // Swung up under it, and over midwicket: his chest right round and the bat high.
    slogSweep: make("Slog-sweep", {
      load: { ...BEHIND, py: -60, angle: 146 },
      contact: { ...MEET, py: -38, angle: 66, toOff: -76, batFace: 0.3, shoulderTurn: 26 },
      through: {
        px: -4,
        py: -54,
        handZ: 44,
        angle: 104,
        toOff: -138,
        batFace: 0.4,
        hipTurn: 12,
        shoulderTurn: -14,
        chestY: -66,
        headY: -79,
      },
      finish: { ...NECK, py: -78, angle: 150, toOff: -222, hipTurn: 4, shoulderTurn: -38, pelvisY: -39, chestY: -68, headY: -80 },
      unwind: UNWIND,
    }),
    // Only dabbed round the corner, the blade laid down in the ball's way.
    paddleSweep: make("Paddle sweep", {
      load: { px: 13, py: -48, angle: 92, plane: 0.5, batFace: 0.7, shoulderTurn: 72 },
      contact: { ...MEET, px: 10, angle: 64, toOff: -84, batFace: 0.3, shoulderTurn: 48 },
      through: { px: 4, py: -34, angle: 74, toOff: -128, batFace: 0.4, shoulderTurn: 34 },
      finish: { px: 0, py: -37, handZ: 42, angle: 82, toOff: -150, shoulderTurn: 26 },
    }),
    // The hands turned over and the bat swung the other way, from over his front shoulder round to the off side.
    reverseSweep: make("Reverse sweep", {
      low: { px: 18, py: -48, angle: 132, plane: 0.12, shoulderTurn: 73 },
      load: { px: 20, py: -52, angle: 192, plane: 0 },
      contact: { px: 21, py: -34, angle: 85, plane: 0, batFace: 1, shoulderTurn: 79 },
      through: { px: 24, py: -43, angle: 111, plane: 0, batFace: 0.65, shoulderTurn: 86 },
      finish: { px: 15, py: -55, angle: 143, batFace: 0.4 },
      rise: { handZ: undefined, angle: 100, plane: 0.3, toOff: 0, shoulderTurn: 73 },
    }),
  };
}
