// Stable warning identifiers surfaced in the GlyphAST and carried into SpellIR.
// Kept as a frozen map so the UI and tests reference one source of truth.

export const GLYPH_WARNINGS = Object.freeze({
  noRingDetected: "noRingDetected",
  ringIncomplete: "ringIncomplete",
  unsupportedNestedRing: "unsupportedNestedRing",
  unsupportedMultipleRings: "unsupportedMultipleRings",
  unsupportedMultipleSigils: "unsupportedMultipleSigils",
  missingPrimarySigil: "missingPrimarySigil",
  primarySigilConfidenceLow: "primarySigilConfidenceLow",
  primarySigilAmbiguous: "primarySigilAmbiguous",
  primaryElementMissing: "primaryElementMissing",
  primaryElementUnsupported: "primaryElementUnsupported",
  centerUnknownContamination: "centerUnknownContamination",
  symbolNearLayerBoundary: "symbolNearLayerBoundary",
  symbolContaminated: "symbolContaminated",
  symbolAmbiguous: "symbolAmbiguous",
  symbolMessy: "symbolMessy"
});

export const WARNING_SEVERITY = Object.freeze({
  [GLYPH_WARNINGS.noRingDetected]: "info",
  [GLYPH_WARNINGS.ringIncomplete]: "info",
  [GLYPH_WARNINGS.unsupportedNestedRing]: "error",
  [GLYPH_WARNINGS.unsupportedMultipleRings]: "error",
  [GLYPH_WARNINGS.unsupportedMultipleSigils]: "error",
  [GLYPH_WARNINGS.missingPrimarySigil]: "warning",
  [GLYPH_WARNINGS.primarySigilConfidenceLow]: "warning",
  [GLYPH_WARNINGS.primarySigilAmbiguous]: "warning",
  [GLYPH_WARNINGS.primaryElementMissing]: "warning",
  [GLYPH_WARNINGS.primaryElementUnsupported]: "error",
  [GLYPH_WARNINGS.centerUnknownContamination]: "warning",
  [GLYPH_WARNINGS.symbolNearLayerBoundary]: "info",
  [GLYPH_WARNINGS.symbolContaminated]: "warning",
  [GLYPH_WARNINGS.symbolAmbiguous]: "warning",
  [GLYPH_WARNINGS.symbolMessy]: "info"
});

export function makeWarning(type) {
  return { type, severity: WARNING_SEVERITY[type] || "info" };
}
