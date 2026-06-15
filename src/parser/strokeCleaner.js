// Light smoothing + minimum-length filtering before geometry analysis.
// A [0.25, 0.5, 0.25] kernel removes pointer jitter without distorting shape.

import { pathLength, boundsForPoints } from "../utils/geometry.js";

function smoothOnce(points) {
  if (points.length < 3) return points;
  const result = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const cur = points[i];
    const next = points[i + 1];
    result.push({
      ...cur,
      x: prev.x * 0.25 + cur.x * 0.5 + next.x * 0.25,
      y: prev.y * 0.25 + cur.y * 0.5 + next.y * 0.25
    });
  }
  result.push(points[points.length - 1]);
  return result;
}

export function cleanStrokes(rawStrokes, config) {
  const passes = config.input.smoothingPasses;
  const minLength = config.input.minStrokeLength;
  const cleaned = [];

  for (const stroke of rawStrokes) {
    let points = stroke.points || [];
    for (let pass = 0; pass < passes; pass += 1) {
      points = smoothOnce(points);
    }
    const length = pathLength(points);
    if (length < minLength) continue;
    cleaned.push({
      id: stroke.id,
      points,
      length,
      bounds: boundsForPoints(points)
    });
  }

  return cleaned;
}
