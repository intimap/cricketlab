// Authored poses on the current Cricket Lab rig.
export function extendRamps({ clip, stance, clips }) {
  const out = {};
  function ramp(id, name, contact, finish) {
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
        [-0.105, "Plant", { frontLift: 0, pelvisY: -36, crouch: 7, chestY: -64, headY: -77, px: 14, py: -50, angle: 105 }],
        [-0.07, "Open the face", { angle: 120, batFace: 0.65 }, "in"],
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
  return out;
}
