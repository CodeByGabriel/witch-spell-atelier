import test from "node:test";
import assert from "node:assert/strict";
import { detectRing } from "../src/parser/ringDetector.js";
import { CONFIG } from "../src/config.js";
import { ringStroke } from "./helpers.js";

const C = { x: 600, y: 400 };
const R = 200;

test("closed ring is found and complete", () => {
  const ring = detectRing([ringStroke(C.x, C.y, R, 1)], null, CONFIG);
  assert.equal(ring.found, true);
  assert.equal(ring.complete, true);
  assert.ok(ring.strokeIds.includes("s1"));
  assert.ok(ring.radius > CONFIG.ring.minRadius);
});

test("open ring is found but not complete", () => {
  const ring = detectRing([ringStroke(C.x, C.y, R, 0.82)], null, CONFIG);
  assert.equal(ring.found, true);
  assert.equal(ring.complete, false);
  assert.ok(ring.gap.sizeDegrees > 0);
});

test("sealing an armed open ring raises an activation event", () => {
  const open = detectRing([ringStroke(C.x, C.y, R, 0.86)], null, CONFIG);
  assert.equal(open.complete, false);
  assert.ok(open.completeness >= CONFIG.ring.activationCompletenessFloor);

  const sealed = detectRing([ringStroke(C.x, C.y, R, 1)], open, CONFIG);
  assert.equal(sealed.complete, true);
  assert.equal(sealed.activationEvent, true);
});

test("a closed ring with no prior state does not raise activation", () => {
  const ring = detectRing([ringStroke(C.x, C.y, R, 1)], null, CONFIG);
  assert.equal(ring.complete, true);
  assert.equal(ring.activationEvent, false);
});

test("two separate rings are flagged as unsupported multiple rings", () => {
  const strokes = [ringStroke(330, 400, 150, 1, "s1"), ringStroke(880, 400, 150, 1, "s2")];
  const ring = detectRing(strokes, null, CONFIG);
  assert.equal(ring.found, true);
  assert.ok(ring.unsupportedMultipleRings.length >= 1);
  assert.equal(ring.activationEvent, false);
});

test("strokes far outside the ring are excluded from strokeIds", () => {
  const stray = { id: "s2", points: [{ x: 60, y: 60 }, { x: 130, y: 70 }, { x: 180, y: 64 }] };
  const ring = detectRing([ringStroke(C.x, C.y, R, 1, "s1"), stray], null, CONFIG);
  assert.equal(ring.found, true);
  assert.ok(ring.strokeIds.includes("s1"));
  assert.ok(!ring.strokeIds.includes("s2"));
});

test("a short straight scribble is not a ring", () => {
  const line = { id: "s1", points: [{ x: 100, y: 100 }, { x: 150, y: 105 }, { x: 190, y: 108 }] };
  const ring = detectRing([line], null, CONFIG);
  assert.equal(ring.found, false);
});
