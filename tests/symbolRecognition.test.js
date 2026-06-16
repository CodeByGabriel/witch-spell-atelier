import test from "node:test";
import assert from "node:assert/strict";
import { cleanStrokes } from "../src/parser/strokeCleaner.js";
import { classifyStrokesAgainstRing } from "../src/parser/coordinateNormalizer.js";
import { buildSymbolCandidates } from "../src/parser/strokeGrouper.js";
import { recognizeCandidates } from "../src/parser/symbolRecognizer.js";
import { CONFIG } from "../src/config.js";
import { loadDict, placeTemplate, sigilTemplate, signTemplate } from "./helpers.js";

const dict = loadDict();
const RING = {
  found: true,
  complete: true,
  center: { x: 600, y: 400 },
  radius: 220,
  strokeIds: []
};

function recognize(strokes) {
  const cleaned = cleanStrokes(strokes, CONFIG);
  const classifications = classifyStrokesAgainstRing(cleaned, RING, CONFIG);
  const candidates = buildSymbolCandidates(cleaned, classifications, RING, CONFIG);
  return recognizeCandidates(candidates, dict, CONFIG);
}

test("each element sigil is recognized in the center", () => {
  for (const element of ["fire", "water", "wind", "earth", "light", "ice", "lightning"]) {
    const strokes = placeTemplate(sigilTemplate(dict, element), RING.center.x, RING.center.y, 150, "g");
    const recs = recognize(strokes);
    assert.equal(recs.length, 1, `${element}: expected one candidate`);
    assert.equal(recs[0].recognized, true, `${element}: should be recognized`);
    assert.equal(recs[0].kind, "sigil", `${element}: should be a sigil`);
    assert.equal(recs[0].id, element, `${element}: wrong id ${recs[0].id}`);
  }
});

test("a cleanly drawn fire sigil has status valid", () => {
  const strokes = placeTemplate(sigilTemplate(dict, "fire"), RING.center.x, RING.center.y, 150, "g");
  const recs = recognize(strokes);
  assert.equal(recs[0].recognitionStatus, "valid");
});

test("a column drawn at the bottom of the ring is recognized as a sign", () => {
  const cy = RING.center.y + RING.radius * 0.8; // 270 deg, canonical pose
  const strokes = placeTemplate(signTemplate(dict, "column"), RING.center.x, cy, 80, "g");
  const recs = recognize(strokes);
  assert.equal(recs[0].recognized, true);
  assert.equal(recs[0].kind, "sign");
  assert.equal(recs[0].id, "column");
  assert.ok(Math.abs(recs[0].recognitionRotationDeg) < 20, `rotation ${recs[0].recognitionRotationDeg}`);
});

test("a rotation-invariant light sigil is still recognized when rotated", () => {
  const strokes = placeTemplate(sigilTemplate(dict, "light"), RING.center.x, RING.center.y, 150, "g", 30);
  const recs = recognize(strokes);
  assert.equal(recs[0].recognized, true);
  assert.equal(recs[0].id, "light");
});

test("a horizontal bar in the outer ring reads as a modifier sign", () => {
  // This dictionary's `dampen` sign IS a single horizontal bar, so a lone line
  // in the outer band legitimately resolves to a sign (not a stray sigil).
  const cy = RING.center.y + RING.radius * 0.82;
  const strokes = [
    { id: "x1", points: [{ x: 552, y: cy }, { x: 576, y: cy }, { x: 600, y: cy }, { x: 624, y: cy }, { x: 648, y: cy }] }
  ];
  const recs = recognize(strokes);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].kind, "sign");
  assert.notEqual(recs[0].id, "fire");
});

test("recognition exposes diagnostics but hides internal scoreboards", () => {
  const strokes = placeTemplate(sigilTemplate(dict, "earth"), RING.center.x, RING.center.y, 150, "g");
  const recs = recognize(strokes);
  const rec = recs[0];
  assert.ok(rec.diagnostics);
  assert.ok(Array.isArray(rec.diagnostics.topMatches));
  assert.equal("scoreboard" in rec, false);
  assert.equal("inkScore" in rec, false);
  assert.equal("recognitionConfidence" in rec, false);
});

test("a contaminated symbol is flagged and not cleanly valid", () => {
  const fire = placeTemplate(sigilTemplate(dict, "fire"), RING.center.x, RING.center.y, 150, "g");
  // A big stray stroke slashing across the sigil adds unexplained ink.
  fire.push({
    id: "junk",
    points: [
      { x: 540, y: 330 },
      { x: 600, y: 400 },
      { x: 660, y: 470 },
      { x: 700, y: 520 }
    ]
  });
  const recs = recognize(fire);
  const rec = recs[0];
  assert.ok(rec.unexplainedInkRatio > 0.1 || rec.recognitionStatus !== "valid");
});
