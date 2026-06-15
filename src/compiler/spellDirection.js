// The paper-local 3D direction model. z points out of the paper; x/y tilt across
// the surface. Force increases the tilt away from straight-up.

import { CONFIG } from "../config.js";
import { clamp, clampSigned, degreesToRadians, radiansToDegrees } from "../utils/geometry.js";

const STRAIGHT_UP = Object.freeze({
  x: 0,
  y: 0,
  z: 1,
  xTiltDeg: 0,
  yTiltDeg: 0,
  tiltFromZDeg: 0
});

export function straightUpDirection() {
  return { ...STRAIGHT_UP };
}

function finishDirection(x, y, z, config) {
  const maxTilt = config.compiler.direction.maxComponentTiltDeg;
  return {
    x,
    y,
    z,
    xTiltDeg: clampSigned(radiansToDegrees(Math.atan2(x, z)), maxTilt),
    yTiltDeg: clampSigned(radiansToDegrees(Math.atan2(y, z)), maxTilt),
    tiltFromZDeg: radiansToDegrees(Math.acos(clamp(z, -1, 1)))
  };
}

export function directionFromSurfaceVector(surfaceX, surfaceY, force, config = CONFIG) {
  const magnitude = Math.hypot(surfaceX, surfaceY);
  if (magnitude < config.compiler.direction.minSurfaceMagnitude) {
    return straightUpDirection();
  }
  const tiltDeg = clamp(force, 0, 1) * config.compiler.direction.forceTiltMaxDeg;
  const tiltRad = degreesToRadians(tiltDeg);
  const sin = Math.sin(tiltRad);
  const nx = surfaceX / magnitude;
  const ny = surfaceY / magnitude;
  const x = nx * sin;
  const y = ny * sin;
  const z = Math.cos(tiltRad);
  return finishDirection(x, y, z, config);
}

export function directionFromTiltAngles(xTiltDeg, yTiltDeg, config = CONFIG) {
  const maxTilt = config.compiler.direction.maxComponentTiltDeg;
  const xSlope = Math.tan(degreesToRadians(clampSigned(xTiltDeg, maxTilt)));
  const ySlope = Math.tan(degreesToRadians(clampSigned(yTiltDeg, maxTilt)));
  const magnitude = Math.sqrt(xSlope * xSlope + ySlope * ySlope + 1);
  return finishDirection(xSlope / magnitude, ySlope / magnitude, 1 / magnitude, config);
}
