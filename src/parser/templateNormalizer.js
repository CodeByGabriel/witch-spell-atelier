// Normalizes a set of strokes into the canonical 0..1 template space: resampled
// to a fixed point count, centered, and uniformly scaled by the largest side.
// Used both to author dictionary templates and to prepare candidates for match.

import { boundsForPoints, pathLength, formatNumber } from "../utils/geometry.js";

function resamplePolyline(points, count) {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return Array.from({ length: count }, () => ({ x: points[0].x, y: points[0].y }));
  }
  const total = pathLength(points);
  if (total === 0) {
    return Array.from({ length: count }, () => ({ x: points[0].x, y: points[0].y }));
  }
  const result = [{ x: points[0].x, y: points[0].y }];
  const step = total / (count - 1);
  let segIndex = 0;
  let segStart = points[0];
  let segEnd = points[1];
  let segLen = Math.hypot(segEnd.x - segStart.x, segEnd.y - segStart.y);
  let consumed = 0;
  for (let i = 1; i < count - 1; i += 1) {
    let target = step * i;
    while (target > consumed + segLen && segIndex < points.length - 2) {
      consumed += segLen;
      segIndex += 1;
      segStart = points[segIndex];
      segEnd = points[segIndex + 1];
      segLen = Math.hypot(segEnd.x - segStart.x, segEnd.y - segStart.y);
    }
    const t = segLen > 0 ? (target - consumed) / segLen : 0;
    result.push({
      x: segStart.x + (segEnd.x - segStart.x) * t,
      y: segStart.y + (segEnd.y - segStart.y) * t
    });
  }
  result.push({ x: points[points.length - 1].x, y: points[points.length - 1].y });
  return result;
}

export function normalizeStrokesForTemplate(strokes, options = {}) {
  const samples = options.samplesPerStroke || 32;
  const digits = options.digits ?? 4;
  const strokePoints = strokes.map((s) => s.points || s);
  const all = strokePoints.flat();
  const bounds = boundsForPoints(all);
  const scale = Math.max(bounds.width, bounds.height) || 0.0001;
  const cx = bounds.minX + bounds.width / 2;
  const cy = bounds.minY + bounds.height / 2;

  const normalized = strokePoints.map((points) =>
    resamplePolyline(points, samples).map((p) => ({
      x: formatNumber((p.x - cx) / scale + 0.5, digits),
      y: formatNumber((p.y - cy) / scale + 0.5, digits)
    }))
  );

  return {
    sourceAspectRatio: formatNumber(bounds.width / (bounds.height || 0.0001), 3),
    strokes: normalized
  };
}
