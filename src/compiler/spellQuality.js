// Maps drawing neatness into spell quality, stability and duration.
// Clean spells sustain; messy-but-recognizable spells burst briefly.

import { CONFIG } from "../config.js";
import { GLYPH_WARNINGS } from "../parser/glyphWarnings.js";
import { clamp } from "../utils/geometry.js";

// How much a recognition status erodes quality — a clean "valid" keeps it all,
// a messy/ambiguous/contaminated symbol shouldn't read as high quality.
const STATUS_QUALITY = {
  valid: 1,
  valid_messy: 0.78,
  ambiguous: 0.84,
  contaminated: 0.55
};

export function calculateSpellQuality(glyphAST) {
  const ringNeatness = glyphAST.ring.neatness || 0;
  const globalNeatness = glyphAST.globalMetrics.neatness || 0;
  const primary = glyphAST.primarySigil;
  let primaryQuality = globalNeatness;
  if (primary) {
    // Lean on neatness, not raw confidence — a blob can match a template well
    // yet be drawn terribly.
    primaryQuality = clamp(0.35 * primary.confidence + 0.65 * (primary.neatness ?? globalNeatness));
    primaryQuality *= STATUS_QUALITY[primary.recognitionStatus] ?? 1;
  }
  return clamp(0.25 * ringNeatness + 0.15 * globalNeatness + 0.6 * primaryQuality);
}

export function calculateSpellStability(glyphAST, warnings) {
  const ringNeatness = glyphAST.ring.neatness || 0;
  const symbolNeatness = glyphAST.globalMetrics.neatness || 0;
  const instability = glyphAST.globalMetrics.instability || 0;
  let stability =
    0.36 * ringNeatness + 0.34 * symbolNeatness + 0.3 * (1 - instability);
  if (warnings.includes(GLYPH_WARNINGS.centerUnknownContamination)) stability -= 0.16;
  if (warnings.includes(GLYPH_WARNINGS.symbolNearLayerBoundary)) stability -= 0.08;
  return clamp(stability);
}

export function calculateSpellDuration({ quality, neatness, lifetimeBias = 0 }, config = CONFIG) {
  const d = config.compiler.duration;
  const blend = clamp(d.qualityWeight * quality + d.neatnessWeight * neatness);
  const lifetimeFactor = 1 + clamp(lifetimeBias, -0.5, 0.5);
  const raw = blend ** d.curve * d.secondsScale * lifetimeFactor;
  return clamp(raw, d.minSeconds, d.maxSeconds);
}
