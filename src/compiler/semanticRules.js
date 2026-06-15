// Aggregates recognized signs into the spell's manifestations, direction and
// numeric parameter deltas. Each sign's contribution is weighted by how
// confidently and cleanly it was drawn (signInfluence).

import { vectorFromAngleDeg, clamp } from "../utils/geometry.js";

export const DELTA_TARGETS = ["force", "focus", "spread", "range", "lifetimeBias"];
export const INWARD_DIRECTION_OFFSET_DEG = 180;

const CONVERGENCE_TUNING = {
  radiusBase: 0.1,
  radiusStrengthScale: 0.2,
  radiusMin: 0.04,
  radiusMax: 0.3,
  rigidityBase: 0.58,
  rigidityStrengthScale: 0.2
};

export function signInfluence(sign) {
  const confidence = sign.confidence ?? 0;
  const neatness = sign.neatness ?? 0;
  return clamp(confidence * (0.45 + 0.55 * neatness));
}

export function aggregateSemanticDeltas(signs, primarySemantic = {}) {
  const deltas = {};
  for (const key of DELTA_TARGETS) deltas[key] = primarySemantic[key] || 0;
  for (const sign of signs) {
    const semantic = sign.semantic || {};
    const inf = signInfluence(sign);
    for (const key of DELTA_TARGETS) {
      if (typeof semantic[key] === "number") deltas[key] += semantic[key] * inf;
    }
  }
  return deltas;
}

export function aggregateManifestations(signs) {
  const accum = new Map();
  const drive = new Map();

  for (const sign of signs) {
    const manifestation = sign.semantic && sign.semantic.manifestation;
    if (!manifestation) continue;
    const inf = signInfluence(sign);
    drive.set(manifestation, (drive.get(manifestation) || 0) + inf);
    const current = accum.get(manifestation) || { strength: 0, count: 0 };
    current.strength += inf;
    current.count += 1;
    accum.set(manifestation, current);
  }

  if (!accum.size) {
    return {
      manifestations: { aura: { strength: 1 } },
      primaryManifestation: "aura",
      drive: {}
    };
  }

  const manifestations = {};
  let primaryManifestation = "aura";
  let bestStrength = -1;
  for (const [id, data] of accum) {
    const strength = clamp(data.strength);
    const entry = { strength };
    if (id === "convergence") {
      entry.point = { x: 0, y: 0 };
      entry.radius = clamp(
        CONVERGENCE_TUNING.radiusBase + strength * CONVERGENCE_TUNING.radiusStrengthScale,
        CONVERGENCE_TUNING.radiusMin,
        CONVERGENCE_TUNING.radiusMax
      );
      entry.rigidity = clamp(
        CONVERGENCE_TUNING.rigidityBase + strength * CONVERGENCE_TUNING.rigidityStrengthScale
      );
    }
    manifestations[id] = entry;
    if (data.strength > bestStrength) {
      bestStrength = data.strength;
      primaryManifestation = id;
    }
  }

  return { manifestations, primaryManifestation, drive: Object.fromEntries(drive) };
}

export function combineSignDirection(signs) {
  let surfaceX = 0;
  let surfaceY = 0;
  let totalInfluence = 0;

  for (const sign of signs) {
    const inf = signInfluence(sign);
    if (inf <= 0) continue;
    const mode = (sign.semantic && sign.semantic.directionMode) || "position";
    let vector;
    if (mode === "orientation") {
      const angle = sign.directedOrientationDeg ?? sign.orientationDeg ?? sign.angleDeg;
      vector = vectorFromAngleDeg(angle);
    } else {
      // inward and position both push the effect toward the opposite side.
      vector = vectorFromAngleDeg(sign.angleDeg + INWARD_DIRECTION_OFFSET_DEG);
    }
    surfaceX += vector.x * inf;
    surfaceY += vector.y * inf;
    totalInfluence += inf;
  }

  const coherence = totalInfluence > 0 ? clamp(Math.hypot(surfaceX, surfaceY) / totalInfluence) : 0;
  return { surfaceX, surfaceY, coherence };
}
