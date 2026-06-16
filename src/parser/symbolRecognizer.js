// Matches every candidate against every dictionary entry, blends the ink score
// with layer/size/neatness fit, and produces a recognition verdict with status:
//   valid | valid_messy | ambiguous | contaminated | unknown
// Internal scoreboards are hidden; only `diagnostics` is exposed.

import { normalizeStrokesForTemplate } from "./templateNormalizer.js";
import { scoreStrokeTemplate } from "./templateMatcher.js";
import { recognitionPlanForSymbol } from "./signRotation.js";
import { clamp } from "../utils/geometry.js";

function normalizeTemplate(template, config) {
  const strokes = (template.strokes || []).map((points) => ({ points }));
  return normalizeStrokesForTemplate(strokes, {
    samplesPerStroke: config.template.templateSamplesPerStroke
  });
}

function flattenDictionary(dictionary, config) {
  const wrap = (entry, kind) => ({
    ...entry,
    kind,
    normTemplate: normalizeTemplate(entry.strokeTemplate, config)
  });
  const sigils = (dictionary.sigils || []).map((entry) => wrap(entry, "sigil"));
  const signs = (dictionary.signs || []).map((entry) => wrap(entry, "sign"));
  return [...sigils, ...signs];
}

function layerFit(entry, candidate) {
  if (!entry.allowedLayers || !entry.allowedLayers.length) return 1;
  return entry.allowedLayers.includes(candidate.layer) ? 1 : 0.3;
}

function sizeFit(candidate, config) {
  const { sizeNormMin, sizeNormMax } = config.recognition;
  if (candidate.sizeNorm < sizeNormMin) {
    return clamp(1 - (sizeNormMin - candidate.sizeNorm) / sizeNormMin);
  }
  if (candidate.sizeNorm > sizeNormMax) {
    return clamp(1 - (candidate.sizeNorm - sizeNormMax) / sizeNormMax);
  }
  return 1;
}

function scoreEntry(entry, candidate, normalized, config) {
  const plan = recognitionPlanForSymbol(entry.kind, entry, candidate, config);
  const match = scoreStrokeTemplate(normalized.strokes, entry.normTemplate, {
    rotations: plan.rotations
  });
  if (!match.available) return null;

  const blend = config.recognition.blend;
  const lFit = layerFit(entry, candidate);
  const sFit = sizeFit(candidate, config);
  const layerAllowed =
    !entry.allowedLayers ||
    !entry.allowedLayers.length ||
    entry.allowedLayers.includes(candidate.layer);
  let confidence =
    match.inkScore * blend.ink +
    match.cellCoverage * blend.structural +
    lFit * blend.layer +
    sFit * blend.size +
    candidate.neatness * blend.neatness;

  // Hard layer gate: signs never occupy the center, sigils never the outer ring.
  if (!layerAllowed) confidence *= 0.4;

  if (match.unexplainedInkRatio >= config.recognition.unexplainedInkContamination) {
    confidence *= config.recognition.incompleteInkPenalty;
  }
  if (match.forbiddenCellInkRatio >= config.recognition.forbiddenInkContamination) {
    confidence *= config.recognition.contaminationPenalty;
  }
  // A clean template match drawn as a jittery blob still shouldn't read as a
  // confident sigil — taper confidence by how cleanly it was drawn.
  confidence *= 0.78 + 0.22 * (candidate.neatness ?? 1);

  const reportedRotation =
    entry.kind === "sign"
      ? plan.reportDeg
      : plan.reportDeg !== null
        ? plan.reportDeg
        : match.rotationDeg;

  return {
    entry,
    confidence: clamp(confidence),
    rotationDeg: reportedRotation,
    match
  };
}

function classifyStatus(best, second, candidate, recognized, config) {
  const heavyUnexplained = best.match.unexplainedInkRatio >= 0.6;
  const contaminated =
    best.match.forbiddenCellInkRatio >= config.recognition.forbiddenInkContamination ||
    best.match.unexplainedInkRatio >= config.recognition.unexplainedInkContamination;

  if (heavyUnexplained) return { status: "contaminated", recognized: false };
  if (!recognized) return { status: "unknown", recognized: false };
  if (contaminated) return { status: "contaminated", recognized: true };
  if (
    second &&
    second.entry.id !== best.entry.id &&
    best.confidence - second.confidence < config.recognition.ambiguityGap
  ) {
    return { status: "ambiguous", recognized: true };
  }
  if (candidate.neatness < config.recognition.messyNeatnessFloor) {
    return { status: "valid_messy", recognized: true };
  }
  return { status: "valid", recognized: true };
}

export function recognizeCandidates(candidates, dictionary, config) {
  const entries = flattenDictionary(dictionary, config);

  return candidates.map((candidate) => {
    const normalized = normalizeStrokesForTemplate(candidate.strokes, {
      samplesPerStroke: config.template.candidateSamplesPerStroke
    });

    const scored = [];
    for (const entry of entries) {
      const result = scoreEntry(entry, candidate, normalized, config);
      if (result) scored.push(result);
    }
    scored.sort((a, b) => b.confidence - a.confidence);

    const elongation =
      Math.max(candidate.bounds.width, candidate.bounds.height) /
      (Math.min(candidate.bounds.width, candidate.bounds.height) || 0.0001);

    const baseShape = {
      candidateId: candidate.candidateId,
      strokeIds: candidate.strokeIds,
      layer: candidate.layer,
      radiusNorm: candidate.radiusNorm,
      angleDeg: candidate.angleDeg,
      sizeNorm: candidate.sizeNorm,
      lengthNorm: candidate.lengthNorm,
      neatness: candidate.neatness,
      nearBoundary: candidate.nearBoundary,
      orientationDeg: candidate.orientationDeg,
      directedOrientationDeg: candidate.directedOrientationDeg,
      shape: {
        sizeNorm: candidate.sizeNorm,
        neatness: candidate.neatness,
        overdrawAmount: candidate.overdrawAmount,
        elongation,
        closedness: candidate.closedness
      }
    };

    if (!scored.length) {
      return {
        ...baseShape,
        recognized: false,
        kind: null,
        id: null,
        displayName: null,
        confidence: 0,
        recognitionStatus: "unknown",
        recognitionRotationDeg: 0,
        semantic: null,
        diagnostics: { topMatches: [] }
      };
    }

    const best = scored[0];
    const second = scored[1] || null;
    const recognized = best.confidence >= config.recognition.minConfidence;
    const verdict = classifyStatus(best, second, candidate, recognized, config);

    return {
      ...baseShape,
      recognized: verdict.recognized,
      kind: verdict.recognized ? best.entry.kind : best.entry.kind,
      id: verdict.recognized ? best.entry.id : null,
      displayName: verdict.recognized ? best.entry.displayName : null,
      confidence: best.confidence,
      recognitionStatus: verdict.status,
      recognitionRotationDeg: best.rotationDeg,
      element: verdict.recognized && best.entry.kind === "sigil" ? best.entry.element ?? null : null,
      semantic: verdict.recognized ? best.entry.semantic || null : null,
      unexplainedInkRatio: best.match.unexplainedInkRatio,
      diagnostics: {
        template: best.entry.id,
        topMatches: scored.slice(0, 3).map((s) => ({
          id: s.entry.id,
          displayName: s.entry.displayName,
          kind: s.entry.kind,
          confidence: s.confidence,
          rotationDeg: s.rotationDeg
        }))
      }
    };
  });
}
