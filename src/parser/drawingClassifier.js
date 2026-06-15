// Top-level parser: runs the whole recognition pipeline and assembles the
// GlyphAST plus the intermediate pipeline data used by the diagnostics panels.

import { cleanStrokes } from "./strokeCleaner.js";
import { detectRing } from "./ringDetector.js";
import { classifyStrokesAgainstRing } from "./coordinateNormalizer.js";
import { buildSymbolCandidates } from "./strokeGrouper.js";
import { recognizeCandidates } from "./symbolRecognizer.js";
import { GLYPH_WARNINGS, makeWarning } from "./glyphWarnings.js";
import { vectorFromAngleDeg, mean, clamp } from "../utils/geometry.js";

function lightCandidate(candidate) {
  return {
    candidateId: candidate.candidateId,
    strokeIds: candidate.strokeIds,
    bounds: candidate.bounds,
    center: candidate.center,
    radiusNorm: candidate.radiusNorm,
    angleDeg: candidate.angleDeg,
    sizeNorm: candidate.sizeNorm,
    lengthNorm: candidate.lengthNorm,
    closedness: candidate.closedness,
    neatness: candidate.neatness,
    layer: candidate.layer,
    nearBoundary: candidate.nearBoundary
  };
}

function recognitionView(rec) {
  return {
    candidateId: rec.candidateId,
    strokeIds: rec.strokeIds,
    id: rec.id,
    kind: rec.kind,
    displayName: rec.displayName,
    recognized: rec.recognized,
    confidence: rec.confidence,
    recognitionStatus: rec.recognitionStatus,
    recognitionRotationDeg: rec.recognitionRotationDeg,
    element: rec.element ?? null,
    semantic: rec.semantic,
    layer: rec.layer,
    radiusNorm: rec.radiusNorm,
    angleDeg: rec.angleDeg,
    sizeNorm: rec.sizeNorm,
    lengthNorm: rec.lengthNorm,
    neatness: rec.neatness,
    nearBoundary: rec.nearBoundary,
    orientationDeg: rec.orientationDeg,
    directedOrientationDeg: rec.directedOrientationDeg,
    shape: rec.shape,
    diagnostics: rec.diagnostics
  };
}

function computeGlobalMetrics(ring, recognized, unknowns) {
  const symbolNeatness = recognized.length ? mean(recognized.map((r) => r.neatness)) : ring.neatness;
  const neatnessParts = [ring.neatness, ...recognized.map((r) => r.neatness)];
  const neatness = clamp(mean(neatnessParts) - unknowns.length * 0.06);

  const signs = recognized.filter((r) => r.kind === "sign");
  let radialSymmetry = 1;
  if (signs.length >= 2) {
    let sx = 0;
    let sy = 0;
    for (const sign of signs) {
      const v = vectorFromAngleDeg(sign.angleDeg);
      sx += v.x;
      sy += v.y;
    }
    radialSymmetry = clamp(1 - Math.hypot(sx, sy) / signs.length);
  }

  const ambiguous = recognized.filter((r) => r.recognitionStatus === "ambiguous").length;
  const contaminated = recognized.filter((r) => r.recognitionStatus === "contaminated").length;
  const messy = recognized.filter((r) => r.recognitionStatus === "valid_messy").length;
  const instability = clamp(
    0.36 * (1 - ring.neatness) +
      0.34 * (1 - symbolNeatness) +
      ambiguous / 5 +
      contaminated / 4 +
      messy / 8 +
      unknowns.length / 6
  );

  return { neatness, radialSymmetry, instability };
}

function emptyAst(config, ring) {
  return {
    type: "GlyphAST",
    version: config.astVersion,
    ring,
    candidates: [],
    primarySigil: null,
    unsupportedMultipleSigils: [],
    signs: [],
    unknowns: [],
    globalMetrics: { neatness: ring.neatness || 0, radialSymmetry: 1, instability: 1 },
    warnings: [makeWarning(GLYPH_WARNINGS.noRingDetected)]
  };
}

export function classifyDrawing({ strokes, previousRing = null, dictionary, config }) {
  const cleanedStrokes = cleanStrokes(strokes, config);
  const ring = detectRing(cleanedStrokes, previousRing, config);

  if (!ring.found) {
    return {
      cleanedStrokes,
      ring,
      classifications: [],
      candidates: [],
      recognitions: [],
      glyphAST: emptyAst(config, ring)
    };
  }

  const classifications = classifyStrokesAgainstRing(cleanedStrokes, ring, config);
  const candidates = buildSymbolCandidates(cleanedStrokes, classifications, ring, config);
  const recognitions = recognizeCandidates(candidates, dictionary, config);

  const recognized = recognitions.filter((r) => r.recognized);
  const unknowns = recognitions.filter((r) => !r.recognized);
  const sigilRecs = recognized.filter((r) => r.kind === "sigil");
  const signRecs = recognized.filter((r) => r.kind === "sign");

  // Pick the primary sigil with a bias toward the ring center.
  let primarySigil = null;
  let unsupportedMultipleSigils = [];
  if (sigilRecs.length) {
    const scoreOf = (r) =>
      r.confidence +
      (r.layer === "center" ? config.compiler.centerLayerSelectionBonus : 0) +
      (r.radiusNorm <= config.compiler.innerLayerRadiusNorm
        ? config.compiler.innerLayerSelectionBonus
        : 0);
    const sorted = [...sigilRecs].sort((a, b) => scoreOf(b) - scoreOf(a));
    primarySigil = recognitionView(sorted[0]);
    unsupportedMultipleSigils = sorted.slice(1).map(recognitionView);
  }

  const signs = signRecs.map(recognitionView);
  const unknownViews = unknowns.map(recognitionView);
  const globalMetrics = computeGlobalMetrics(ring, recognized, unknowns);

  const warnings = [];
  const add = (type) => warnings.push(makeWarning(type));
  if (!ring.complete) add(GLYPH_WARNINGS.ringIncomplete);
  if (ring.unsupportedMultipleRings.length) add(GLYPH_WARNINGS.unsupportedMultipleRings);
  if (ring.unsupportedNestedRings.length) add(GLYPH_WARNINGS.unsupportedNestedRing);
  if (!primarySigil) add(GLYPH_WARNINGS.missingPrimarySigil);
  if (unsupportedMultipleSigils.length) add(GLYPH_WARNINGS.unsupportedMultipleSigils);
  if (primarySigil && primarySigil.confidence < config.compiler.minimumPrimarySigilConfidence) {
    add(GLYPH_WARNINGS.primarySigilConfidenceLow);
  }
  if (primarySigil && primarySigil.recognitionStatus === "ambiguous") {
    add(GLYPH_WARNINGS.primarySigilAmbiguous);
  }
  if (unknowns.some((u) => u.radiusNorm <= 0.36)) add(GLYPH_WARNINGS.centerUnknownContamination);
  if (recognized.some((r) => r.recognitionStatus === "contaminated")) {
    add(GLYPH_WARNINGS.symbolContaminated);
  }
  if (recognized.some((r) => r.recognitionStatus === "ambiguous")) {
    add(GLYPH_WARNINGS.symbolAmbiguous);
  }
  if (recognized.some((r) => r.recognitionStatus === "valid_messy")) {
    add(GLYPH_WARNINGS.symbolMessy);
  }
  if (recognized.some((r) => r.nearBoundary)) add(GLYPH_WARNINGS.symbolNearLayerBoundary);

  const glyphAST = {
    type: "GlyphAST",
    version: config.astVersion,
    ring,
    candidates: candidates.map(lightCandidate),
    primarySigil,
    unsupportedMultipleSigils,
    signs,
    unknowns: unknownViews,
    globalMetrics,
    warnings
  };

  return { cleanedStrokes, ring, classifications, candidates, recognitions, glyphAST };
}
