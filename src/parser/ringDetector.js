// Ring detection in two cooperating phases:
//   1. Geometric: fit a circle to long strokes, measure angular coverage.
//   2. Topological: flood-fill to decide whether the ring is actually sealed.
// Also surfaces multiple / nested rings (unsupported) and the open->closed
// activation event.

import {
  distance,
  pathLength,
  angleDegFromCenter,
  normalizeAngleDeg,
  strokesSmoothness,
  mean,
  clamp
} from "../utils/geometry.js";
import { analyzeTopologicalClosure } from "./topologicalFloodFill.js";

const NOT_FOUND = Object.freeze({
  found: false,
  complete: false,
  center: { x: 0, y: 0 },
  radius: 0,
  completeness: 0,
  roundness: 0,
  coverageRatio: 0,
  gap: { startAngle: 0, endAngle: 0, sizeDegrees: 360 },
  gapArcLength: 0,
  lineSmoothness: 0,
  neatness: 0,
  overdrawAmount: 0,
  strokeIds: [],
  activationEvent: false,
  unsupportedMultipleRings: [],
  unsupportedNestedRings: []
});

export function fitCircle(points) {
  if (points.length < 3) return null;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  let sxz = 0;
  let syz = 0;
  let sz = 0;
  const n = points.length;
  for (const p of points) {
    const z = p.x * p.x + p.y * p.y;
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    syy += p.y * p.y;
    sxy += p.x * p.y;
    sxz += p.x * z;
    syz += p.y * z;
    sz += z;
  }
  // Solve [sxx sxy sx; sxy syy sy; sx sy n] [a b c]^T = [sxz syz sz]^T
  const m = [
    [sxx, sxy, sx, sxz],
    [sxy, syy, sy, syz],
    [sx, sy, n, sz]
  ];
  const solution = solve3(m);
  if (!solution) return null;
  const [a, b, c] = solution;
  const cx = a / 2;
  const cy = b / 2;
  const rsq = c + cx * cx + cy * cy;
  if (rsq <= 0) return null;
  return { center: { x: cx, y: cy }, radius: Math.sqrt(rsq) };
}

function solve3(m) {
  // Gaussian elimination with partial pivoting on a 3x4 augmented matrix.
  const a = m.map((row) => row.slice());
  for (let col = 0; col < 3; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < 3; row += 1) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    }
    if (Math.abs(a[pivot][col]) < 1e-9) return null;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    for (let row = 0; row < 3; row += 1) {
      if (row === col) continue;
      const factor = a[row][col] / a[col][col];
      for (let k = col; k < 4; k += 1) a[row][k] -= factor * a[col][k];
    }
  }
  return [a[0][3] / a[0][0], a[1][3] / a[1][1], a[2][3] / a[2][2]];
}

function nearRatioForStroke(stroke, circle, tolerance) {
  const points = stroke.points || [];
  if (!points.length) return 0;
  let near = 0;
  for (const p of points) {
    if (Math.abs(distance(p, circle.center) - circle.radius) <= tolerance) near += 1;
  }
  return near / points.length;
}

function attachStrokes(circle, strokes, config) {
  const tolerance = Math.max(config.ring.openCoverageHalfWidthPx, circle.radius * 0.14);
  return strokes.filter((s) => nearRatioForStroke(s, circle, tolerance) >= config.ring.nearRatio);
}

export function measureRing(strokes, circle, config) {
  const binCount = config.ring.binCount;
  const bins = new Uint8Array(binCount);
  const tolerance = Math.max(config.ring.openCoverageHalfWidthPx, circle.radius * 0.14);
  const residuals = [];
  let nearLength = 0;

  for (const stroke of strokes) {
    const points = stroke.points || [];
    let strokeNear = 0;
    for (const p of points) {
      const d = distance(p, circle.center);
      if (Math.abs(d - circle.radius) <= tolerance) {
        strokeNear += 1;
        residuals.push(d - circle.radius);
        const bin = Math.floor((angleDegFromCenter(p, circle.center) / 360) * binCount) % binCount;
        bins[bin] = 1;
      }
    }
    if (points.length) nearLength += pathLength(points) * (strokeNear / points.length);
  }

  let covered = 0;
  for (const b of bins) covered += b;
  const coverageRatio = covered / binCount;

  // Largest circular run of empty bins -> gap.
  let bestRun = 0;
  let bestStart = 0;
  let run = 0;
  let runStart = 0;
  for (let i = 0; i < binCount * 2; i += 1) {
    const bin = i % binCount;
    if (!bins[bin]) {
      if (run === 0) runStart = bin;
      run += 1;
      if (run > bestRun && run <= binCount) {
        bestRun = run;
        bestStart = runStart;
      }
    } else {
      run = 0;
    }
  }
  const gapDeg = (bestRun / binCount) * 360;
  const gap = {
    startAngle: normalizeAngleDeg((bestStart / binCount) * 360),
    endAngle: normalizeAngleDeg(((bestStart + bestRun) / binCount) * 360),
    sizeDegrees: gapDeg
  };
  const gapArcLength = (gapDeg / 360) * 2 * Math.PI * circle.radius;

  const rmse = residuals.length
    ? Math.sqrt(mean(residuals.map((r) => r * r)))
    : circle.radius;
  const roundness = clamp(1 - rmse / (circle.radius * 0.25));
  const lineSmoothness = strokesSmoothness(strokes);
  const circumference = 2 * Math.PI * circle.radius || 1;
  const overdrawAmount = clamp(nearLength / circumference - 1, 0, 3);
  const baseNeatness = 0.3 * roundness + 0.35 * coverageRatio + 0.35 * lineSmoothness;
  const neatness = clamp(baseNeatness - overdrawAmount * 0.15);

  return { coverageRatio, gap, gapArcLength, roundness, lineSmoothness, overdrawAmount, neatness };
}

function dedupeCircles(circles, config) {
  const kept = [];
  for (const circle of circles) {
    const duplicate = kept.find((other) => {
      const avgRadius = (circle.radius + other.radius) / 2 || 1;
      const centerClose =
        distance(circle.center, other.center) <= avgRadius * config.ring.dedupeCenterDistanceRatio;
      const radiusClose =
        Math.abs(circle.radius - other.radius) / avgRadius <= config.ring.dedupeRadiusRatio;
      return centerClose && radiusClose;
    });
    if (!duplicate) kept.push(circle);
  }
  return kept;
}

function buildCandidate(circle, strokes, config) {
  let attached = attachStrokes(circle, strokes, config);
  if (attached.length < 1) return null;

  // Refit once using all attached points, then re-attach.
  const refit = fitCircle(attached.flatMap((s) => s.points)) || circle;
  attached = attachStrokes(refit, strokes, config);
  if (attached.length < 1) return null;

  const metrics = measureRing(attached, refit, config);
  if (refit.radius < config.ring.minRadius) return null;
  if (metrics.coverageRatio < 0.3 && metrics.roundness < config.ring.minRoundness) return null;

  const topology = analyzeTopologicalClosure(attached, config);
  const center = topology.closed ? topology.center : refit.center;
  const radius = topology.closed && topology.radius > config.ring.minRadius ? topology.radius : refit.radius;

  return {
    center,
    radius,
    closed: topology.closed,
    perfection: topology.perfection,
    strokeIds: attached.map((s) => s.id),
    metrics,
    score: metrics.coverageRatio * 0.6 + metrics.roundness * 0.4 + (topology.closed ? 1 : 0)
  };
}

function summarizeCandidate(candidate) {
  return {
    center: candidate.center,
    radius: candidate.radius,
    complete: candidate.closed,
    coverageRatio: candidate.metrics.coverageRatio
  };
}

export function detectRing(strokes, previousRing, config) {
  if (!strokes.length) return { ...NOT_FOUND };

  // Seed circles from long strokes, plus an all-points fit as a fallback.
  const seeds = strokes.filter((s) => pathLength(s.points) >= config.ring.minSeedLengthPx);
  const seedCircles = [];
  for (const seed of seeds) {
    const circle = fitCircle(seed.points);
    if (circle && circle.radius >= config.ring.minRadius && circle.radius < 4000) {
      seedCircles.push(circle);
    }
  }
  const allFit = fitCircle(strokes.flatMap((s) => s.points));
  if (allFit && allFit.radius >= config.ring.minRadius && allFit.radius < 4000) {
    seedCircles.push(allFit);
  }
  if (!seedCircles.length) return { ...NOT_FOUND };

  const candidates = [];
  for (const circle of dedupeCircles(seedCircles, config)) {
    const candidate = buildCandidate(circle, strokes, config);
    if (candidate) candidates.push(candidate);
  }
  if (!candidates.length) return { ...NOT_FOUND };

  // Merge candidates that ended up describing the same ring.
  const merged = [];
  for (const candidate of candidates) {
    const duplicate = merged.find((other) => {
      const avgRadius = (candidate.radius + other.radius) / 2 || 1;
      return (
        distance(candidate.center, other.center) <= avgRadius * config.ring.dedupeCenterDistanceRatio &&
        Math.abs(candidate.radius - other.radius) / avgRadius <= config.ring.dedupeRadiusRatio
      );
    });
    if (!duplicate) merged.push(candidate);
    else if (candidate.score > duplicate.score) {
      merged[merged.indexOf(duplicate)] = candidate;
    }
  }

  merged.sort((a, b) => b.score - a.score);
  const primary = merged[0];
  // A small, concentric closed shape (e.g. a square/hexagon sigil) is NOT a
  // nested ring — it's the primary sigil. Only treat sizeable candidates as
  // unsupported rings; smaller ones fall through to symbol recognition.
  const others = merged.slice(1).filter((other) => other.radius >= primary.radius * 0.45);

  const nested = others.filter(
    (other) =>
      distance(other.center, primary.center) < primary.radius &&
      other.radius < primary.radius * 0.85
  );
  const separate = others.filter((other) => !nested.includes(other));

  const usable =
    primary.radius >= config.ring.minRadius &&
    (primary.metrics.coverageRatio >= config.ring.foundCompleteness || primary.closed);
  if (!usable) return { ...NOT_FOUND };

  const complete = primary.closed;
  const completeness = complete
    ? Math.max(primary.metrics.coverageRatio, primary.perfection)
    : primary.metrics.coverageRatio;

  const armedBefore =
    !!previousRing &&
    previousRing.found === true &&
    previousRing.complete === false &&
    (previousRing.completeness ?? 0) >= config.ring.activationCompletenessFloor;
  const activationEvent = complete && armedBefore && separate.length === 0;

  return {
    found: true,
    complete,
    center: primary.center,
    radius: primary.radius,
    completeness,
    roundness: primary.metrics.roundness,
    coverageRatio: primary.metrics.coverageRatio,
    gap: primary.metrics.gap,
    gapArcLength: primary.metrics.gapArcLength,
    lineSmoothness: primary.metrics.lineSmoothness,
    neatness: primary.metrics.neatness,
    overdrawAmount: primary.metrics.overdrawAmount,
    strokeIds: primary.strokeIds,
    activationEvent,
    unsupportedMultipleRings: separate.map(summarizeCandidate),
    unsupportedNestedRings: nested.map(summarizeCandidate)
  };
}
