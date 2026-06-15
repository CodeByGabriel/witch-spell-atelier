// Maps a normalized radius (distance from ring center / ring radius) to one of
// the concentric layers. The center hosts the primary sigil; signs live in the
// middle/outer bands; the ringBoundary band hugs the ring itself.

import { clamp } from "../utils/geometry.js";

export function mapRadiusToLayer(radiusNorm, config) {
  const { centerMax, middleMax, outerMax, boundaryMax, boundaryTolerance } = config.layers;

  let layer;
  if (radiusNorm <= centerMax) layer = "center";
  else if (radiusNorm <= middleMax) layer = "middle";
  else if (radiusNorm <= outerMax) layer = "outer";
  else if (radiusNorm <= boundaryMax) layer = "ringBoundary";
  else layer = "outside";

  const thresholds = [centerMax, middleMax, outerMax, boundaryMax];
  let nearestDistance = Infinity;
  for (const threshold of thresholds) {
    const d = Math.abs(radiusNorm - threshold);
    if (d < nearestDistance) nearestDistance = d;
  }
  const boundaryDistanceScore = clamp(nearestDistance / (boundaryTolerance || 0.001));
  const nearBoundary = boundaryDistanceScore < 0.55;

  return { layer, nearBoundary };
}
