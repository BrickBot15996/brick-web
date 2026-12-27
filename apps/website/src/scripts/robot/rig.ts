// Measurements shared by the scene (scene.ts) and the model build (scripts/robot-model.mjs, which runs this file in Node: no imports here).
// Metres in the CAD frame: y up, the intake points to +z.

/** Roller shafts (all along x) as [y, z], and which way each turns to carry a ball inwards. */
export const SHAFTS: [number, number, number][] = [[0.1377, 0.2304, 1], [0.1656, 0.1592, 1], [0.181, 0.0865, 1], [0.1946, 0.0544, 1], [0.1616, -0.103, 1], [0.1318, -0.0887, -1], [0.1946, -0.1019, -1]];
/** The front of the intake, with the first shaft, tilts about the second shaft. This is the turn about +x that lifts the first row of wheels by `mm`. */
export const intakeTilt = (mm: number) => -mm / 1000 / (SHAFTS[0]![1] - SHAFTS[1]![1]);
/** Drive wheels: the middle of each, with its gear and axle turning along x. */
export const WHEELS: [number, number, number][] = [[-0.146, 0.044, 0.1106], [0.146, 0.044, 0.1106], [-0.146, 0.044, -0.1136], [0.146, 0.044, -0.1136]];
export const WHEEL_R = 0.0515;
/** How far a wheel turns about +x for each turn of the robot on the spot (counted like view angles). Mecanum wheels cover their distance to the side and to the front added up. */
export const wheelRatio = ([x, , z]: readonly number[]) => (-Math.sign(x!) * (Math.abs(x!) + Math.abs(z!))) / WHEEL_R;
export const TURRET = [0, 0, -0.021] as const;
/** The axis is 0.4° off the CAD's ([0.5541, 0, 0.8324]), which makes the flywheel wobble a little, like a real one. */
export const FLYWHEEL = [0.0789, 0.274, -0.0734] as const;
export const FLYWHEEL_AXIS = [0.5478, 0, 0.8366] as const;
/** Heading (atan2(x, z)) the turret shoots at in the CAD pose. */
export const CAD_HEADING = Math.atan2(0.8407, -0.5415);

/** View angles in degrees (0 = the robot's side, intake on the left) the turret can still face the viewer at: 270°, centred opposite the intake. */
export const ANGLE_MIN = -225, ANGLE_MAX = 45;
export const TARGET = [0, 0.2, 0.01] as const;
const LIFT = 0.17;
/** Where the viewer's eye is at a view angle. */
export function eyeAt(angle: number, dist: number): [number, number, number] {
  const a = (angle * Math.PI) / 180;
  return [Math.cos(a) * Math.cos(LIFT) * dist + TARGET[0], Math.sin(LIFT) * dist + TARGET[1], Math.sin(a) * Math.cos(LIFT) * dist + TARGET[2]];
}
/** Heading that points the turret at a viewer at `angle`. */
export function headingAt(angle: number, dist: number) {
  const eye = eyeAt(angle, dist);
  return Math.atan2(eye[0] - TURRET[0], eye[2] - TURRET[2]);
}

/** The key light keeps its place around the viewer: this is where it stands at ANGLE_LIT. */
export const KEY_LIGHT = [1.5, 2.1, 1.35] as const;
export const ANGLE_LIT = 18;
export const lightTurn = (angle: number) => ((ANGLE_LIT - angle) * Math.PI) / 180;

/** Wide screens: how far away the viewer stands, and how far up the picture is moved (as a share of its height) to make room under the robot. */
export const WIDE = { dist: 1.72, shift: 0.07 };
/** Narrow screens: the same two, so that the robot fits the screen's width and the gap between `top` and `bottom` (px from the top of the picture). */
export function fitBetween(width: number, height: number, top: number, bottom: number) {
  // at distance d the robot is 1.32 / d × height wide and 1.1 / d × height tall, its middle 0.045 / d below the target
  const dist = Math.max((1.32 * height) / width, (1.1 * height) / (bottom - top));
  return { dist, shift: 0.5 + 0.045 / dist - (top + bottom) / 2 / height };
}

/** Top of the field's tiles, where the wheels stand. */
export const FLOOR = -0.0075;
/** Width of the square under the robot that its contact shadow covers. */
export const GROUND = 0.9;
/** The field stands still like the lights. This turn puts its far corner behind the robot, a little to the left. */
export const FIELD_TURN = (27 * Math.PI) / 180;
