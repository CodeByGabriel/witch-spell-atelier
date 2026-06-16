// Clusters the strokes that belong inside the ring into symbol candidates using
// breadth-first proximity grouping, then measures each candidate's geometry so
// the recognizer and compiler have ring-relative features to work with.

import {
  boundsForStrokes,
  centerOfBounds,
  expandBounds,
  boundsOverlap,
  distance,
  pathLength,
  angleDegFromCenter,
  angularDifference,
  dominantAxisOrientationDeg,
  directedStrokeAngle,
  endpointClosedness,
  strokesSmoothness,
  allPoints,
  clamp
} from "../utils/geometry.js";
import { mapRadiusToLayer } from "./layerMapper.js";

function endpointsOf(stroke) {
  const pts = stroke.points;
  return [pts[0], pts[pts.length - 1]];
}

function minEndpointGap(a, b) {
  const ea = endpointsOf(a);
  const eb = endpointsOf(b);
  let min = Infinity;
  for (const pa of ea) {
    for (const pb of eb) {
      const d = distance(pa, pb);
      if (d < min) min = d;
    }
  }
  return min;
}

function shouldGroup(a, b, ringDiameter, config) {
  const pad = config.symbols.bboxPaddingNorm * ringDiameter;
  if (boundsOverlap(expandBounds(a.bounds, pad), expandBounds(b.bounds, pad))) return true;
  if (distance(a.center, b.center) <= config.symbols.centerDistanceNorm * ringDiameter) return true;
  if (minEndpointGap(a, b) <= config.symbols.endpointDistanceNorm * ringDiameter) return true;
  return false;
}

export function buildSymbolCandidates(strokes, classifications, ring, config) {
  if (!ring || !ring.found) return [];
  const classById = new Map(classifications.map((c) => [c.strokeId, c]));

  const usable = strokes
    .filter((s) => {
      const c = classById.get(s.id);
      return c && c.usedByParser;
    })
    .map((s) => ({
      id: s.id,
      points: s.points,
      bounds: boundsForStrokes([s]),
      center: centerOfBounds(boundsForStrokes([s])),
      canJoin: classById.get(s.id).canJoinSymbol
    }));

  const ringDiameter = ring.radius * 2 || 1;
  const visited = new Set();
  const groups = [];

  for (const seed of usable) {
    if (visited.has(seed.id)) continue;
    const group = [seed];
    visited.add(seed.id);
    const queue = [seed];
    while (queue.length) {
      const current = queue.shift();
      for (const other of usable) {
        if (visited.has(other.id)) continue;
        if (!current.canJoin || !other.canJoin) continue;
        if (shouldGroup(current, other, ringDiameter, config)) {
          visited.add(other.id);
          group.push(other);
          queue.push(other);
        }
      }
    }
    groups.push(group);
  }

  const candidates = [];
  let counter = 1;
  for (const group of groups) {
    const strokeObjs = group.map((s) => ({ id: s.id, points: s.points }));
    const bounds = boundsForStrokes(strokeObjs);
    const center = centerOfBounds(bounds);
    const points = allPoints(strokeObjs);
    const radiusNorm = ring.radius > 0 ? distance(center, ring.center) / ring.radius : 0;
    const angleDeg = angleDegFromCenter(center, ring.center);
    const maxDim = Math.max(bounds.width, bounds.height);
    const sizeNorm = maxDim / ringDiameter;
    const totalLength = strokeObjs.reduce((sum, s) => sum + pathLength(s.points), 0);
    const lengthNorm = totalLength / (2 * Math.PI * ring.radius || 1);
    const orientationDeg = dominantAxisOrientationDeg(points);
    const directedOrientationDeg = directedStrokeAngle(strokeObjs);

    const diffOut = angularDifference(directedOrientationDeg, angleDeg);
    const diffIn = angularDifference(directedOrientationDeg, angleDeg + 180);
    let radialFacing = "tangential";
    if (Math.min(diffOut, diffIn) <= config.symbols.radialFacingThresholdDeg) {
      radialFacing = diffIn < diffOut ? "inward" : "outward";
    }

    const closedness = endpointClosedness(strokeObjs, maxDim);
    const perimeter = 2 * (bounds.width + bounds.height) || 1;
    const overdrawAmount = clamp(totalLength / perimeter - 0.5, 0, 3);
    const { layer, nearBoundary } = mapRadiusToLayer(radiusNorm, config);
    const strokeCount = strokeObjs.length;
    const smoothness = strokesSmoothness(strokeObjs);
    const neatness = clamp(
      0.92 -
        overdrawAmount * 0.28 -
        Math.log(strokeCount) * 0.16 -
        (nearBoundary ? 1 : 0) * 0.04 -
        (1 - smoothness) * 0.55
    );

    if (sizeNorm > config.symbols.maxSymbolSizeNorm) continue;

    candidates.push({
      candidateId: `c${counter}`,
      strokeIds: strokeObjs.map((s) => s.id),
      strokes: strokeObjs,
      rawStrokeCount: strokeCount,
      cleanedStrokeCount: strokeCount,
      bounds,
      center,
      radiusNorm,
      angleDeg,
      sizeNorm,
      lengthNorm,
      orientationDeg,
      directedOrientationDeg,
      radialFacing,
      closedness,
      overdrawAmount,
      smoothness,
      neatness,
      layer,
      nearBoundary
    });
    counter += 1;
  }

  return candidates;
}
