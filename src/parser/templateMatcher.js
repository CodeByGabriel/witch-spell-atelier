// Rasterizes a normalized candidate and a template onto an NxN ink grid (three
// thickness layers: core/soft/loose) and scores their overlap. Rotations are
// supplied by the caller; the best-scoring rotation wins.

import { CONFIG } from "../config.js";
import { clamp } from "../utils/geometry.js";

function rotatePoint(point, angleDeg) {
  if (!angleDeg) return point;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.x - 0.5;
  const dy = point.y - 0.5;
  return { x: 0.5 + dx * cos - dy * sin, y: 0.5 + dx * sin + dy * cos };
}

function stampDisk(mask, size, gx, gy, radius) {
  for (let y = gy - radius; y <= gy + radius; y += 1) {
    if (y < 0 || y >= size) continue;
    for (let x = gx - radius; x <= gx + radius; x += 1) {
      if (x < 0 || x >= size) continue;
      const ddx = x - gx;
      const ddy = y - gy;
      if (ddx * ddx + ddy * ddy <= radius * radius) mask[y * size + x] = 1;
    }
  }
}

function rasterize(strokes, angleDeg) {
  const t = CONFIG.template;
  const size = t.inkSize;
  const core = new Uint8Array(size * size);
  const soft = new Uint8Array(size * size);
  const loose = new Uint8Array(size * size);

  const stamp = (px, py) => {
    const rotated = rotatePoint({ x: px, y: py }, angleDeg);
    const gx = Math.round(rotated.x * (size - 1));
    const gy = Math.round(rotated.y * (size - 1));
    stampDisk(core, size, gx, gy, t.coreRadius);
    stampDisk(soft, size, gx, gy, t.softRadius);
    stampDisk(loose, size, gx, gy, t.looseRadius);
  };

  for (const stroke of strokes) {
    const pts = stroke.points || stroke;
    for (let i = 0; i < pts.length; i += 1) {
      stamp(pts[i].x, pts[i].y);
      const next = pts[i + 1];
      if (!next) continue;
      const dist = Math.hypot(next.x - pts[i].x, next.y - pts[i].y);
      const steps = Math.max(1, Math.ceil(dist * size));
      for (let s = 1; s < steps; s += 1) {
        const f = s / steps;
        stamp(pts[i].x + (next.x - pts[i].x) * f, pts[i].y + (next.y - pts[i].y) * f);
      }
    }
  }

  let coreCount = 0;
  let softCount = 0;
  for (let i = 0; i < core.length; i += 1) {
    coreCount += core[i];
    softCount += soft[i];
  }
  return { core, soft, loose, coreCount, softCount, size };
}

function regionMasks(raster) {
  const grid = CONFIG.template.regionGridSize;
  const size = raster.size;
  const per = size / grid;
  const looseRegions = new Uint8Array(grid * grid);
  const coreRegionInk = new Float32Array(grid * grid);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const rx = Math.min(grid - 1, Math.floor(x / per));
      const ry = Math.min(grid - 1, Math.floor(y / per));
      const r = ry * grid + rx;
      if (raster.loose[i]) looseRegions[r] = 1;
      if (raster.core[i]) coreRegionInk[r] += 1;
    }
  }
  return { looseRegions, coreRegionInk, grid };
}

function compareInk(cand, tmpl) {
  const weights = CONFIG.template.weights;
  let explainedHits = 0;
  let coverageHits = 0;
  let softOverlap = 0;
  for (let i = 0; i < cand.core.length; i += 1) {
    if (cand.core[i] && tmpl.loose[i]) explainedHits += 1;
    if (tmpl.core[i] && cand.loose[i]) coverageHits += 1;
    if (cand.soft[i] && tmpl.soft[i]) softOverlap += 1;
  }
  const explained = cand.coreCount ? explainedHits / cand.coreCount : 0;
  const coverage = tmpl.coreCount ? coverageHits / tmpl.coreCount : 0;
  const softDice =
    cand.softCount + tmpl.softCount > 0
      ? (2 * softOverlap) / (cand.softCount + tmpl.softCount)
      : 0;

  const tmplRegions = regionMasks(tmpl);
  const candRegions = regionMasks(cand);
  let requiredRegions = 0;
  let coveredRegions = 0;
  let forbiddenInk = 0;
  let totalCandInk = 0;
  for (let r = 0; r < tmplRegions.looseRegions.length; r += 1) {
    const candInk = candRegions.coreRegionInk[r];
    totalCandInk += candInk;
    if (tmplRegions.looseRegions[r]) {
      requiredRegions += 1;
      if (candInk > 0) coveredRegions += 1;
    } else {
      forbiddenInk += candInk;
    }
  }
  const cellCoverage = requiredRegions ? coveredRegions / requiredRegions : 0;
  const forbidden = totalCandInk ? forbiddenInk / totalCandInk : 0;

  const inkScore = clamp(
    explained * weights.explained +
      coverage * weights.coverage +
      softDice * weights.softDice +
      cellCoverage * weights.cellCoverage +
      (1 - forbidden) * weights.forbidden
  );

  return {
    inkScore,
    explained,
    coverage,
    softDice,
    cellCoverage,
    unexplainedInkRatio: 1 - explained,
    missingInkRatio: 1 - coverage,
    forbiddenCellInkRatio: forbidden
  };
}

export function scoreStrokeTemplate(candidateStrokes, strokeTemplate, options = {}) {
  if (!strokeTemplate || !strokeTemplate.strokes || !strokeTemplate.strokes.length) {
    return { available: false, confidence: 0, rotationDeg: 0 };
  }
  const rotations = options.rotations && options.rotations.length ? options.rotations : [0];
  const templateRaster = rasterize(strokeTemplate.strokes, 0);

  let best = null;
  for (const rotation of rotations) {
    const candidateRaster = rasterize(candidateStrokes, rotation);
    const metrics = compareInk(candidateRaster, templateRaster);
    if (!best || metrics.inkScore > best.inkScore) {
      best = { ...metrics, rotationDeg: rotation };
    }
  }

  return {
    available: true,
    confidence: best.inkScore,
    rotationDeg: best.rotationDeg,
    inkScore: best.inkScore,
    explained: best.explained,
    coverage: best.coverage,
    softDice: best.softDice,
    cellCoverage: best.cellCoverage,
    unexplainedInkRatio: best.unexplainedInkRatio,
    missingInkRatio: best.missingInkRatio,
    forbiddenCellInkRatio: best.forbiddenCellInkRatio
  };
}
