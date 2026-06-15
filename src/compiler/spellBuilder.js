// Compiles a GlyphAST into a SpellIR: validates the spell, aggregates signs and
// produces every field the renderer needs. Invalid spells return a fully-formed
// but inert SpellIR so the UI can still show diagnostics.

import { CONFIG } from "../config.js";
import { GLYPH_WARNINGS } from "../parser/glyphWarnings.js";
import { clamp, formatNumber } from "../utils/geometry.js";
import {
  aggregateManifestations,
  aggregateSemanticDeltas,
  combineSignDirection
} from "./semanticRules.js";
import { directionFromSurfaceVector, straightUpDirection } from "./spellDirection.js";
import {
  calculateSpellQuality,
  calculateSpellStability,
  calculateSpellDuration
} from "./spellQuality.js";

const SPELL_PARAMETER_TUNING = {
  focusBase: 0.46,
  focusQuality: 0.2,
  spreadBase: 0.32,
  spreadInverseFocus: 0.28,
  forceBase: 0.34,
  forceQuality: 0.18,
  rangeBase: 0.42
};

function now() {
  return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
}

function warningTypes(glyphAST) {
  return (glyphAST.warnings || []).map((w) => (typeof w === "string" ? w : w.type));
}

function invalidSpell(status, glyphAST) {
  return {
    type: "SpellIR",
    valid: false,
    active: false,
    prepared: false,
    activatedAt: null,
    status,
    element: null,
    elementConfidence: 0,
    primarySizeNorm: 0,
    effectScale: 1,
    primaryManifestation: "none",
    manifestations: {},
    direction: straightUpDirection(),
    directionCoherence: 0,
    gravity: 1,
    force: 0,
    spread: 0,
    focus: 0,
    range: 0,
    duration: 0,
    stability: 0,
    quality: 0,
    neatness: glyphAST.globalMetrics ? glyphAST.globalMetrics.neatness || 0 : 0,
    warnings: warningTypes(glyphAST),
    signature: `invalid:${status}`
  };
}

function sameKindAlternateConfidence(recognition) {
  const matches = recognition.diagnostics && recognition.diagnostics.topMatches;
  if (!matches) return 0;
  const alt = matches.find((m) => m.kind === "sigil" && m.id !== recognition.id);
  return alt ? alt.confidence : 0;
}

function manifestationSignature(manifestations) {
  return Object.entries(manifestations)
    .map(([id, m]) => {
      const point = m.point ? `${formatNumber(m.point.x, 2)},${formatNumber(m.point.y, 2)}` : "";
      return `${id}:${formatNumber(m.strength, 2)}:${point}:${formatNumber(m.radius || 0, 2)}`;
    })
    .sort()
    .join(";");
}

export function compileSpell(glyphAST, config = CONFIG) {
  const warnings = warningTypes(glyphAST);

  if (!glyphAST.ring || !glyphAST.ring.found) return invalidSpell("no-ring", glyphAST);
  if (glyphAST.ring.unsupportedMultipleRings && glyphAST.ring.unsupportedMultipleRings.length) {
    return invalidSpell("unsupported-ring", glyphAST);
  }
  if (glyphAST.ring.unsupportedNestedRings && glyphAST.ring.unsupportedNestedRings.length) {
    return invalidSpell("unsupported-ring", glyphAST);
  }
  if (glyphAST.unsupportedMultipleSigils && glyphAST.unsupportedMultipleSigils.length) {
    return invalidSpell("multiple-sigils", glyphAST);
  }

  const primary = glyphAST.primarySigil;
  if (!primary) return invalidSpell("no-primary", glyphAST);
  if (primary.confidence < config.compiler.minimumPrimarySigilConfidence) {
    return invalidSpell("low-confidence", glyphAST);
  }
  const alternate = sameKindAlternateConfidence(primary);
  if (primary.confidence - alternate < config.compiler.primarySigilAmbiguityGap && alternate > 0) {
    return invalidSpell("ambiguous-sigil", glyphAST);
  }

  const element = primary.element;
  if (!element) return invalidSpell("element-missing", glyphAST);
  if (!config.compiler.supportedElements.includes(element)) {
    return invalidSpell("element-unsupported", glyphAST);
  }

  // ---- valid spell ----------------------------------------------------------
  const active = glyphAST.ring.complete === true;
  const prepared = !active;
  const signs = glyphAST.signs || [];

  const { manifestations, primaryManifestation, drive } = aggregateManifestations(signs);
  const deltas = aggregateSemanticDeltas(signs, primary.semantic || {});
  const directionField = combineSignDirection(signs);

  const quality = calculateSpellQuality(glyphAST);
  const stability = calculateSpellStability(glyphAST, warnings);
  const neatness = glyphAST.globalMetrics.neatness || 0;

  const focus = clamp(SPELL_PARAMETER_TUNING.focusBase + deltas.focus + quality * SPELL_PARAMETER_TUNING.focusQuality);
  const spread = clamp(
    SPELL_PARAMETER_TUNING.spreadBase + deltas.spread + (1 - focus) * SPELL_PARAMETER_TUNING.spreadInverseFocus
  );
  const force = clamp(SPELL_PARAMETER_TUNING.forceBase + deltas.force + quality * SPELL_PARAMETER_TUNING.forceQuality);
  const range = clamp(SPELL_PARAMETER_TUNING.rangeBase + deltas.range);

  const direction = directionFromSurfaceVector(
    directionField.surfaceX,
    directionField.surfaceY,
    force,
    config
  );

  const levitationDrive = drive.levitation || 0;
  const gravity = clamp(1 - levitationDrive * config.compiler.physics.levitationGravityScale);

  const duration = calculateSpellDuration(
    { quality, neatness, lifetimeBias: deltas.lifetimeBias },
    config
  );

  const primarySizeNorm = primary.sizeNorm || 0;
  const es = config.renderer.effectSize;
  const effectScale = clamp(
    es.baseScale + primarySizeNorm * es.sigilSizeInfluence,
    es.minScale,
    es.maxScale
  );

  const signature = [
    active ? "active" : "prepared",
    element,
    primaryManifestation,
    manifestationSignature(manifestations),
    formatNumber(force, 2),
    formatNumber(spread, 2),
    formatNumber(focus, 2),
    formatNumber(range, 2),
    formatNumber(gravity, 2),
    formatNumber(direction.x, 2),
    formatNumber(direction.y, 2),
    formatNumber(direction.z, 2)
  ].join("|");

  return {
    type: "SpellIR",
    valid: true,
    active,
    prepared,
    activatedAt: active ? now() : null,
    status: active ? "active" : "prepared",
    element,
    elementConfidence: clamp(primary.confidence),
    primarySizeNorm,
    effectScale,
    primaryManifestation,
    manifestations,
    direction,
    directionCoherence: directionField.coherence,
    gravity,
    force,
    spread,
    focus,
    range,
    duration,
    stability,
    quality,
    neatness,
    warnings,
    signature
  };
}
