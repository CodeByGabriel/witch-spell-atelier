// Signs are authored in a canonical pose at the bottom of the ring (270 deg).
// A sign drawn elsewhere on the ring is the canonical sign rotated by its
// ring-relative offset, so to recognize it we rotate the candidate back.
//
//   reportDeg = ring-relative offset = normalizeAngleDeg(angleDeg - 270)
//   applied rotations (passed to the matcher) undo that offset, with tolerance.

import { normalizeAngleDeg } from "../utils/geometry.js";

export function recognitionPlanForSymbol(kind, entry, candidate, config) {
  if (kind === "sign") {
    const base = normalizeAngleDeg(candidate.angleDeg - config.sign.canonicalAngleDeg);
    const apply = -base;
    const tol = config.sign.rotationToleranceDeg;
    return { rotations: [apply - tol, apply, apply + tol], reportDeg: base };
  }

  if (entry.recognitionRotationInvariant) {
    const steps = config.template.rotationStepsInvariant;
    const rotations = Array.from({ length: steps }, (_, i) => (360 / steps) * i);
    return { rotations, reportDeg: null }; // report the applied rotation that wins
  }

  return { rotations: [0], reportDeg: 0 };
}
