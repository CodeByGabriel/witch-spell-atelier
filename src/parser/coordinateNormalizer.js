// Re-expresses strokes in ring-relative polar coordinates and classifies each
// stroke as ring / inside / outside / boundary so the grouper only clusters the
// marks that actually belong to the spell.

import { distance, angleDegFromCenter } from "../utils/geometry.js";
import { mapRadiusToLayer } from "./layerMapper.js";

export function summarizePolar(point, ring, config) {
  const radiusNorm = ring.radius > 0 ? distance(point, ring.center) / ring.radius : 0;
  const angleDeg = angleDegFromCenter(point, ring.center);
  const { layer, nearBoundary } = mapRadiusToLayer(radiusNorm, config);
  return {
    radiusNorm,
    angleDeg,
    layer,
    nearBoundary,
    centeredX: point.x - ring.center.x,
    centeredY: point.y - ring.center.y
  };
}

export function classifyStrokesAgainstRing(strokes, ring, config) {
  const ringStrokeIds = new Set(ring && ring.found ? ring.strokeIds : []);
  const { outerMax, boundaryMax, boundaryTolerance } = config.layers;

  return strokes.map((stroke) => {
    if (!ring || !ring.found) {
      return {
        strokeId: stroke.id,
        classification: "unbounded",
        insideRatio: 0,
        outsideRatio: 0,
        boundaryRatio: 0,
        usedByParser: false,
        canJoinSymbol: false
      };
    }

    if (ringStrokeIds.has(stroke.id)) {
      return {
        strokeId: stroke.id,
        classification: "ring",
        insideRatio: 0,
        outsideRatio: 0,
        boundaryRatio: 0,
        usedByParser: false,
        canJoinSymbol: false
      };
    }

    const points = stroke.points;
    let inside = 0;
    let outside = 0;
    let boundary = 0;
    for (const point of points) {
      const radiusNorm = ring.radius > 0 ? distance(point, ring.center) / ring.radius : 0;
      if (radiusNorm < outerMax) inside += 1;
      if (radiusNorm > boundaryMax) outside += 1;
      if (radiusNorm >= outerMax - boundaryTolerance && radiusNorm <= boundaryMax) boundary += 1;
    }
    const total = points.length || 1;
    const insideRatio = inside / total;
    const outsideRatio = outside / total;
    const boundaryRatio = boundary / total;

    let classification;
    if (outsideRatio > 0.62) classification = "outside";
    else if (insideRatio > 0.12 && outsideRatio > 0.18) classification = "boundary-crossing";
    else if (boundaryRatio > 0.55 && insideRatio < 0.45) classification = "boundary-near";
    else classification = "inside";

    const usedByParser = classification === "inside" || classification === "boundary-near";
    const canJoinSymbol = usedByParser && insideRatio >= 0.08;

    return {
      strokeId: stroke.id,
      classification,
      insideRatio,
      outsideRatio,
      boundaryRatio,
      usedByParser,
      canJoinSymbol
    };
  });
}
