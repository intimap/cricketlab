// Authored poses on the current Cricket Lab rig.
export function extendSpecialShots({ clip, stance, clips }) {
  const out = {};
  function sweep(id, name, { reverse = false, paddle = false } = {}) {
    const contact = reverse
      ? { px: 21, py: -29, angle: 85, plane: 0, batFace: 1, shoulderTurn: 79 }
      : paddle
        ? { px: 9, py: -28, angle: 278, plane: 0.2, batFace: 0.8, shoulderTurn: 41 }
        : { px: 11, py: -25, angle: 275, plane: 0, batFace: 1, shoulderTurn: 8 };
    const load = reverse ? { px: 20, py: -47, angle: 192, plane: 0 } : { px: 24, py: -32, angle: 145, plane: 0.15 };
    const follow = reverse
      ? { px: 24, py: -38, angle: 111, shoulderTurn: 86 }
      : paddle
        ? { px: 4, py: -30, angle: 265, shoulderTurn: 28 }
        : { px: -2, py: -35, angle: 245, shoulderTurn: -11 };
    const finish = reverse
      ? { px: 15, py: -48, angle: 143, batFace: 0.4 }
      : paddle
        ? { px: 1, py: -33, angle: 255, batFace: 0.4 }
        : { px: -12, py: -43, angle: 230, batFace: 0.4 };
    return (out[id] = clip(
      name,
      reverse ? 0.1 : 0.09,
      { front: [-0.11, 0.27], back: [-0.11, 0.27] },
      [
        [-0.34, "Stance", stance()],
        [
          -0.25,
          "Get low",
          {
            frontFootX: 12,
            frontFootY: -13,
            frontLift: 3,
            backFootX: -11,
            backFootY: -2,
            pelvisX: -4,
            pelvisY: -31,
            crouch: 12,
            chestX: 7,
            chestY: -58,
            headX: 12,
            headY: -71,
            px: 18,
            py: -48,
            angle: reverse ? 132 : 105,
            plane: reverse ? 0.12 : 0.3,
            hipTurn: 70,
            shoulderTurn: 73,
            bowlerGripLift: 3,
          },
        ],
        [
          -0.11,
          "Plant",
          {
            frontFootX: 17,
            frontFootY: -16,
            frontLift: 0,
            backFootX: -14,
            backFootY: -2,
            pelvisX: -5,
            pelvisY: -19,
            crouch: 24,
            chestX: 9,
            chestY: -44,
            headX: 15,
            headY: -57,
            hipTurn: 52,
            ...load,
          },
        ],
        [reverse ? -0.1 : -0.09, "Set the bat", load, "in"],
        [0, "Contact", contact],
        [0.08, "Sweep through", { ...follow, plane: paddle ? 0.12 : 0, batFace: 0.65 }, "out"],
        [0.2, "Finish", finish],
        [0.27, "Hold", {}],
        [
          0.45,
          "Rise",
          {
            frontFootX: 15,
            frontFootY: -10,
            frontLift: 2,
            backFootX: -11,
            backFootY: -2,
            pelvisX: -3,
            pelvisY: -31,
            crouch: 12,
            chestX: 7,
            chestY: -58,
            headX: 11,
            headY: -71,
            px: 12,
            py: -43,
            angle: reverse ? 100 : 150,
            plane: 0.3,
            hipTurn: 74,
            shoulderTurn: 73,
          },
        ],
        [0.78, "Ready", stance()],
      ],
      { group: "Sweeps" },
    ));
  }
  sweep("sweep", "Sweep");
  sweep("paddleSweep", "Paddle sweep", { paddle: true });
  sweep("reverseSweep", "Reverse sweep", { reverse: true });

  function ramp(id, name, contact, finish, load = { px: 14, py: -50, angle: 105 }, open = { angle: 120 }) {
    return (out[id] = clip(
      name,
      0.07,
      { front: [-0.105, 0.23], back: [-0.105, 0.23] },
      [
        [-0.28, "Stance", stance()],
        [
          -0.19,
          "Set the base",
          {
            frontFootX: 8,
            frontFootY: -10,
            frontLift: 1.5,
            backFootX: -9,
            backFootY: -2,
            pelvisX: -2,
            pelvisY: -38,
            crouch: 5,
            chestX: 7,
            chestY: -66,
            headX: 11,
            headY: -79,
            px: 13,
            py: -48,
            angle: 52,
            plane: 0.65,
            hipTurn: 76,
            shoulderTurn: 73,
            bowlerGripLift: 4,
          },
        ],
        [-0.105, "Plant", { frontLift: 0, pelvisY: -36, crouch: 7, chestY: -64, headY: -77, ...load }],
        [-0.07, "Open the face", { ...open, batFace: 0.65 }, "in"],
        [0, "Contact", contact],
        [0.08, "Guide up", { ...finish, batFace: 0.7 }, "out"],
        [0.23, "Hold", { ...finish, batFace: 0.45 }],
        [
          0.43,
          "Recover",
          {
            frontFootX: 7,
            frontFootY: -10,
            pelvisY: -40,
            crouch: 3,
            chestY: -69,
            headY: -82,
            px: 12,
            py: -47,
            angle: 63,
            plane: 0.6,
            hipTurn: 80,
            shoulderTurn: 75,
          },
        ],
        [0.67, "Ready", stance()],
      ],
      { group: "Ramps and scoops" },
    ));
  }
  ramp(
    "rampKeeper",
    "Ramp over the keeper",
    { px: 13, py: -51, angle: 150, plane: 0.94, batFace: 1 },
    { px: 9, py: -67, angle: 169, plane: 0.9, shoulderTurn: 63 },
  );
  ramp(
    "rampSlips",
    "Ramp over the slips",
    { px: 20, py: -52, angle: 125, plane: 0.6, batFace: 1, shoulderTurn: 84 },
    { px: 20, py: -65, angle: 142, plane: 0.55, shoulderTurn: 87 },
  );
  ramp(
    "scoopFineLeg",
    "Scoop over fine leg",
    // The bat held out low towards the bowler, face up, then flicked up over the front shoulder.
    { px: 12, py: -42, angle: -70, plane: 0.75, batFace: 1, shoulderTurn: 36 },
    { px: -7, py: -62, angle: -154, plane: 0.45, shoulderTurn: 2 },
    { px: 15, py: -45, angle: 34 },
    { px: 15, py: -43, angle: 18 },
  );

  return out;
}
