// Builds the trimmed, rounded data shown in the Parser / AST / IR panels.

import { formatNumber } from "../utils/geometry.js";

export function roundForDisplay(value) {
  if (typeof value === "number") return formatNumber(value, 3);
  if (Array.isArray(value)) return value.map(roundForDisplay);
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, val] of Object.entries(value)) out[key] = roundForDisplay(val);
    return out;
  }
  return value;
}

function stripCandidate(candidate) {
  const { strokes, ...rest } = candidate;
  return rest;
}

export function buildParserState(store, pipeline) {
  return {
    strokes: store.getStrokes().map((s) => ({ id: s.id, points: s.points.length })),
    ring: pipeline.ring,
    classifications: pipeline.classifications,
    candidates: pipeline.candidates.map(stripCandidate),
    recognitions: pipeline.recognitions
  };
}
