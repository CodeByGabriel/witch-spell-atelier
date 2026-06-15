// Maps drawing neatness into spell quality, stability and duration.
// Clean spells sustain; messy-but-recognizable spells burst briefly.

import { CONFIG } from "../config.js";
import { GLYPH_WARNINGS } from "../parser/glyphWarnings.js";
import { clamp } from "../utils/geometry.js";

export function calculateSpellQuality(glyphAST) {
  const ringNeatness = glyphAST.ring.neatness || 0;
  const globalNeatness = glyphAST.globalMetrics.neatness || 0;
  const primary = glyphAST.primarySigil;
  const primaryQuality = primary
    ? clamp(0.5 * primary.confidence + 0.5 * (primary.neatness ?? globalNeatness))
    : globalNeatness;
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
