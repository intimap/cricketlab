// The drives through the off side, and the one straight back past the bowler, posed from footage of real cover drives: the hands stay low behind him and lead
// the bat down, the blade goes on after the ball, and he finishes tall and side-on behind a high front elbow.

/** His feet in line down the pitch rather than sprawled across it, and his weight out over the front knee. */
const PLANTED = { frontFootX: 13, frontFootY: -16, frontLift: 0, backFootX: -6, backFootY: -2, pelvisX: 2, pelvisY: -46 };

/** For the square one: feet spread wide across the crease, his front knee well bent and his weight low between them. */
const WIDE = {
  frontFootX: 19,
  backFootX: -11,
  backFootY: -1,
  pelvisX: 3,
  pelvisY: -39,
  chestX: 16,
  chestY: -67,
  headX: 23,
  headY: -79,
  px: 20,
  py: -54,
};

/**
 * One of them. `contact` is where bat meets ball; `through` just after, and `finish` how he ends up, each saying how
 * far towards the off side the blade goes on (`toOff`, degrees round from the line its plane gives).
 */
function throughTheOffSide(clip, stance, name, { contact, through, finish, lead = {}, base = {}, turned = 0.9, recover = {} }) {
  // The blade has turned to the off side by the time it passes straight down, so it never dips to leg.
  const partWay = { toOff: through.toOff * turned };
  const met = { py: -46, plane: 0.35, ...contact };
  for (const key of ["px", "py", "angle", "plane"]) partWay[key] = met[key] + (through[key] - met[key]) * 0.33;
  const frames = [
    [-0.34, "Stance", stance()],
    [-0.25, "Load", { px: 13, py: -50, angle: 88, hipTurn: 86, shoulderTurn: 88, chestX: 5, headX: 9 }],
    [
      -0.16,
      "Stride",
      {
        frontFootX: 11,
        frontFootY: -13,
        frontLift: 4,
        backFootX: -6,
        px: 14,
        py: -54,
        angle: 118,
        pelvisX: -1,
        pelvisY: -44,
        chestX: 10,
        headX: 15,
        hipTurn: 82,
        shoulderTurn: 86,
      },
    ],
    [
      -0.085,
      "Plant / backswing",
      { ...PLANTED, px: 16, py: -52, angle: 118, chestX: 14, headX: 20, hipTurn: 78, shoulderTurn: 82, batFace: 0.6, ...base },
    ],
    // The hands lead: down by his front hip with the blade still trailing behind them.
    [-0.042, "Hands lead", { px: 20, py: -46, angle: 76, plane: 0.5, batFace: 0.8, shoulderTurn: 77, ...lead }],
    [0, "Contact", { ...met, batFace: 1, chestX: 15, headX: 21, hipTurn: 68, shoulderTurn: 70 }],
    [0.02, "Through the ball", partWay],
    [0.06, "Extension", { shoulderTurn: 64, chestX: 16, headX: 21, backHeel: 2, ...through }],
    // Up onto a firm front leg, face behind his gloves, and still as he watches it go.
    [
      0.17,
      "Finish",
      { hipTurn: 58, shoulderTurn: 58, pelvisX: 5, pelvisY: -49, chestY: -76, headY: -90, backHeel: 4, ...finish },
    ],
    [0.5, "Hold", {}],
    [
      0.72,
      "Recover",
      {
        px: 13,
        py: -54,
        angle: -28,
        plane: 0.6,
        toOff: 20,
        batFace: 0.7,
        handZ: undefined,
        frontFootX: 10,
        frontFootY: -13,
        frontLift: 3,
        backFootX: -7,
        backHeel: 0,
        pelvisX: -1,
        pelvisY: -44,
        chestX: 8,
        chestY: -72,
        headX: 12,
        headY: -85,
        hipTurn: 74,
        shoulderTurn: 70,
        ...recover,
      },
    ],
    [1, "Ready", stance()],
  ];
  return clip(name, 0.085, { front: [-0.06, 0.5], back: [-0.34, 0.5] }, frames, { group: "Front-foot drives" });
}

export function extendOffSideDrives({ clip, stance }) {
  const make = (name, parts) => throughTheOffSide(clip, stance, name, parts);
  const cover = { px: 24, angle: 14 };
  const off = { px: 21, py: -45, angle: 5, plane: 0.7 };
  return {
    // Timed straight back: the full face held up to it, his hands stopping under his chin.
    straightDrive: make("Straight drive", {
      lead: { angle: 66 },
      contact: { px: 19, py: -44, angle: 5, plane: 0.78 },
      through: { px: 18, py: -60, angle: -44, plane: 0.86, toOff: 6, batFace: 1 },
      finish: { px: 14, py: -78, handZ: 50, angle: -30, plane: 0.88, toOff: 8, batFace: 1 },
    }),
    offDrive: make("Off drive", {
      contact: off,
      through: { px: 23, py: -62, angle: -48, plane: 0.7, toOff: 40, batFace: 1 },
      finish: { px: 18, py: -89, handZ: 53, angle: -62, plane: 0.7, toOff: 45, batFace: 0.95 },
    }),
    // Timed rather than hit: the bat stops hanging from high hands.
    coverDrive: make("Cover drive", {
      contact: cover,
      through: { px: 27, py: -62, angle: -40, plane: 0.5, toOff: 85, batFace: 1 },
      finish: { px: 21, py: -88, handZ: 53, angle: -36, plane: 0.5, toOff: 95, batFace: 0.95 },
    }),
    // Hit hard: the blade carries on up, level over his head.
    coverDriveFull: make("Cover drive, full flourish", {
      contact: cover,
      through: { px: 27, py: -63, angle: -52, plane: 0.5, toOff: 80, batFace: 1 },
      finish: { px: 17, py: -93, handZ: 52, angle: -106, plane: 0.5, toOff: 95, batFace: 0.8 },
    }),
    // Out square of him with the arms thrown wide after it, and he stays down on that front knee.
    squareDrive: make("Square drive", {
      base: WIDE,
      lead: { px: 25, py: -47, angle: 84, plane: 0.3 },
      contact: { px: 31, py: -43, angle: 32, plane: 0.15 },
      // (Round in front of him like a cut, rather than under and up.)
      turned: 0.33,
      recover: { angle: 30, toOff: -20 },
      through: { px: 31, py: -55, angle: 74, plane: 0.15, toOff: -52, batFace: 0.9 },
      finish: {
        px: 17,
        py: -82,
        handZ: 46,
        angle: 134,
        plane: 0.2,
        toOff: -128,
        batFace: 0.6,
        pelvisX: 5,
        pelvisY: -42,
        chestX: 15,
        chestY: -70,
        headX: 21,
        headY: -82,
      },
    }),
  };
}
