// Shared geometry helpers. Pure functions, no DOM — safe for Node tests.
//
// Angle convention: angles are math-style (counter-clockwise, 0 deg = east)
// but computed against screen coordinates (y grows downward). We flip y while
// measuring so that the BOTTOM of the ring sits at 270 deg, matching the
// canonical sign pose (CONFIG.sign.canonicalAngleDeg).

export const FULL_CIRCLE_DEG = 360;
export const HALF_CIRCLE_DEG = 180;
const MIN_VECTOR_MAGNITUDE = 0.001;

export function clamp(value, min = 0, max = 1) {
  if (Number.isNaN(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function clampSigned(value, limit) {
  const bound = Math.abs(limit);
  return clamp(value, -bound, bound);
}

export function degreesToRadians(degrees) {
  return (degrees * Math.PI) / HALF_CIRCLE_DEG;
}

export function radiansToDegrees(radians) {
  return (radians * HALF_CIRCLE_DEG) / Math.PI;
}

export function normalizeAngleDeg(value) {
  return ((value % FULL_CIRCLE_DEG) + FULL_CIRCLE_DEG) % FULL_CIRCLE_DEG;
}

// Smallest unsigned separation between two angles, in [0, 180].
export function angularDifference(a, b) {
  const diff = Math.abs(normalizeAngleDeg(a) - normalizeAngleDeg(b)) % FULL_CIRCLE_DEG;
  return diff > HALF_CIRCLE_DEG ? FULL_CIRCLE_DEG - diff : diff;
}

export function angleDegFromCenter(point, center) {
  // Flip y so screen-down maps to 270 deg.
  const angle = radiansToDegrees(Math.atan2(-(point.y - center.y), point.x - center.x));
  return normalizeAngleDeg(angle);
}

// Unit vector in screen space for a given math-convention angle.
export function vectorFromAngleDeg(angleDeg) {
  const rad = degreesToRadians(angleDeg);
  return { x: Math.cos(rad), y: -Math.sin(rad) };
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distance(points[i - 1], points[i]);
  }
  return total;
}

export function strokeLength(stroke) {
  return pathLength(stroke.points || []);
}

// Smoothness in [0,1]: 1 = clean line/curve, lower = jittery/wobbly. Compares
// the raw path length to a heavily smoothed copy — jitter inflates the raw
// length, while legitimate corners survive smoothing, so true wobble is
// penalized without punishing sharp-but-clean shapes.
export function pathSmoothness(points) {
  if (points.length < 4) return 1;
  const raw = pathLength(points);
  if (raw < 1e-6) return 1;
  let smoothed = points.map((p) => ({ x: p.x, y: p.y }));
  for (let pass = 0; pass < 4; pass += 1) {
    const next = [smoothed[0]];
    for (let i = 1; i < smoothed.length - 1; i += 1) {
      next.push({
        x: smoothed[i - 1].x * 0.25 + smoothed[i].x * 0.5 + smoothed[i + 1].x * 0.25,
        y: smoothed[i - 1].y * 0.25 + smoothed[i].y * 0.5 + smoothed[i + 1].y * 0.25
      });
    }
    next.push(smoothed[smoothed.length - 1]);
    smoothed = next;
  }
  return clamp(pathLength(smoothed) / raw);
}

// Length-weighted smoothness across a candidate's strokes.
export function strokesSmoothness(strokes) {
  let weighted = 0;
  let totalLength = 0;
  for (const stroke of strokes) {
    const pts = stroke.points || stroke;
    const len = pathLength(pts);
    weighted += pathSmoothness(pts) * len;
    totalLength += len;
  }
  return totalLength > 0 ? weighted / totalLength : 1;
}

export function allPoints(strokes) {
  const points = [];
  for (const stroke of strokes) {
    const pts = stroke.points || stroke;
    for (const point of pts) points.push(point);
  }
  return points;
}

export function boundsForPoints(points) {
  if (!points.length) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function boundsForStrokes(strokes) {
  return boundsForPoints(allPoints(strokes));
}

export function expandBounds(bounds, amount) {
  return {
    minX: bounds.minX - amount,
    minY: bounds.minY - amount,
    maxX: bounds.maxX + amount,
    maxY: bounds.maxY + amount,
    width: bounds.width + amount * 2,
    height: bounds.height + amount * 2
  };
}

export function boundsOverlap(a, b) {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

export function centerOfBounds(bounds) {
  return { x: bounds.minX + bounds.width / 2, y: bounds.minY + bounds.height / 2 };
}

export function perpendicularVector(vector) {
  return { x: -vector.y, y: vector.x };
}

export function normalizeVector(vector, fallback = { x: 0, y: -1 }) {
  const magnitude = Math.hypot(vector.x, vector.y);
  if (magnitude < MIN_VECTOR_MAGNITUDE) return { ...fallback };
  return { x: vector.x / magnitude, y: vector.y / magnitude };
}

export function mean(values) {
  if (!values.length) return 0;
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}

export function stddev(values) {
  if (values.length < 2) return 0;
  const avg = mean(values);
  let variance = 0;
  for (const value of values) variance += (value - avg) ** 2;
  return Math.sqrt(variance / values.length);
}

// Undirected principal-axis orientation via 2x2 covariance eigenvector.
// Returns degrees in [0, 180).
export function dominantAxisOrientationDeg(points) {
  if (points.length < 2) return 0;
  const cx = mean(points.map((p) => p.x));
  const cy = mean(points.map((p) => p.y));
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const point of points) {
    const dx = point.x - cx;
    const dy = -(point.y - cy); // flip y to math convention
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const angle = radiansToDegrees(Math.atan2(2 * sxy, sxx - syy) / 2);
  return normalizeAngleDeg(angle) % HALF_CIRCLE_DEG;
}

// Directed first-point -> last-point heading across a candidate's strokes.
export function directedStrokeAngle(strokes) {
  const points = allPoints(strokes);
  if (points.length < 2) return 0;
  const first = points[0];
  const last = points[points.length - 1];
  return angleDegFromCenter(last, first);
}

// 0 = open, 1 = endpoints meet. `size` is the candidate's characteristic size.
export function endpointClosedness(strokes, size) {
  const endpoints = [];
  strokes.forEach((stroke, index) => {
    const pts = stroke.points || stroke;
    if (!pts.length) return;
    endpoints.push({ point: pts[0], index, role: "start" });
    endpoints.push({ point: pts[pts.length - 1], index, role: "end" });
  });
  if (endpoints.length < 2) return 0;

  let minDistance = Infinity;
  for (let i = 0; i < endpoints.length; i += 1) {
    for (let j = i + 1; j < endpoints.length; j += 1) {
      const a = endpoints[i];
      const b = endpoints[j];
      const differentStroke = a.index !== b.index;
      const sameStrokeEnds = a.index === b.index && a.role !== b.role;
      if (!differentStroke && !sameStrokeEnds) continue;
      const d = distance(a.point, b.point);
      if (d < minDistance) minDistance = d;
    }
  }
  if (!Number.isFinite(minDistance)) return 0;
  const tolerance = Math.max(8, size * 0.28);
  return clamp(1 - minDistance / tolerance);
}

export function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

export function formatNumber(value, digits = 3) {
  if (typeof value !== "number" || !Number.isFinite(value)) return value;
  return Number(value.toFixed(digits));
}
