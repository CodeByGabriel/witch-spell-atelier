import test from "node:test";
import assert from "node:assert/strict";
import { compileSpell } from "../src/compiler/spellBuilder.js";

// Builds a minimal valid GlyphAST; pass overrides to exercise each branch.
function makeAst({ complete = true, ringOverrides = {}, primary = "default", signs = [],
  unsupportedMultipleSigils = [], globalMetrics = {}, neat = 0.9 } = {}) {
  const primarySigil =
    primary === null
      ? null
      : {
          candidateId: "c1",
          strokeIds: ["f0"],
          id: "fire",
          kind: "sigil",
          displayName: "Fogo",
          confidence: 0.85,
          recognitionStatus: "valid",
          element: "fire",
          semantic: { force: 0.16, focus: 0.06, spread: 0.02, range: 0.06, lifetimeBias: -0.06 },
          layer: "center",
          radiusNorm: 0.1,
          angleDeg: 0,
          sizeNorm: 0.3,
          neatness: neat,
          diagnostics: { topMatches: [] },
          ...(primary === "default" ? {} : primary)
        };

  return {
    type: "GlyphAST",
    version: "test",
    ring: {
      found: true,
      complete,
      center: { x: 0, y: 0 },
      radius: 200,
      neatness: neat,
      completeness: complete ? 1 : 0.7,
      strokeIds: ["s1"],
      unsupportedMultipleRings: [],
      unsupportedNestedRings: [],
      ...ringOverrides
    },
    candidates: [],
    primarySigil,
    unsupportedMultipleSigils,
    signs,
    unknowns: [],
    globalMetrics: { neatness: neat, radialSymmetry: 1, instability: 0.1, ...globalMetrics },
    warnings: []
  };
}

function sign(id, manifestation, directionMode, angleDeg, extra = {}) {
  return {
    candidateId: `c-${id}-${angleDeg}`,
    kind: "sign",
    id,
    confidence: 0.9,
    neatness: 0.9,
    angleDeg,
    directedOrientationDeg: angleDeg,
    semantic: {
      manifestation,
      directionMode,
      force: 0.2,
      focus: 0.1,
      spread: 0.0,
      range: 0.1,
      lifetimeBias: 0.1
    },
    ...extra
  };
}

test("open ring compiles to a prepared spell", () => {
  const spell = compileSpell(makeAst({ complete: false }));
  assert.equal(spell.valid, true);
  assert.equal(spell.active, false);
  assert.equal(spell.prepared, true);
  assert.equal(spell.activatedAt, null);
});

test("closed ring compiles to an active spell with a timestamp", () => {
  const spell = compileSpell(makeAst({ complete: true }));
  assert.equal(spell.valid, true);
  assert.equal(spell.active, true);
  assert.equal(spell.prepared, false);
  assert.equal(typeof spell.activatedAt, "number");
});

test("neat spells last longer than messy ones", () => {
  const neat = compileSpell(makeAst({ neat: 0.95 }));
  const messy = compileSpell(makeAst({ neat: 0.34 }));
  assert.ok(neat.duration > 4, `expected >4, got ${neat.duration}`);
  assert.ok(messy.duration < 3, `expected <3, got ${messy.duration}`);
  assert.ok(neat.duration <= 8.5);
});

test("direction is a paper-local 3D vector with tilt angles", () => {
  const spell = compileSpell(makeAst({ signs: [sign("guide-arrow", null, "orientation", 90)] }));
  for (const key of ["x", "y", "z", "xTiltDeg", "yTiltDeg", "tiltFromZDeg"]) {
    assert.equal(typeof spell.direction[key], "number");
  }
});

test("a column on the left pushes the effect to the right", () => {
  const spell = compileSpell(makeAst({ signs: [sign("column", "column", "inward", 180)] }));
  assert.equal(spell.primaryManifestation, "column");
  assert.ok(spell.direction.x > 0, `expected x>0, got ${spell.direction.x}`);
});

test("balanced levitation suspends the spell straight up", () => {
  const signs = [0, 90, 180, 270].map((a) => sign("levitation", "levitation", "orientation", a));
  const spell = compileSpell(makeAst({ signs }));
  assert.ok(spell.directionCoherence < 0.05);
  assert.ok(spell.gravity < 0.05, `expected gravity ~0, got ${spell.gravity}`);
  assert.ok(spell.direction.z > 0.95);
  assert.ok(Math.abs(spell.direction.x) < 0.05);
});

test("multiple independent manifestations coexist", () => {
  const signs = [
    sign("levitation", "levitation", "orientation", 90),
    sign("convergence", "convergence", "inward", 270)
  ];
  const spell = compileSpell(makeAst({ signs }));
  assert.ok(spell.manifestations.levitation.strength > 0);
  assert.ok(spell.manifestations.convergence.strength > 0);
  assert.ok(spell.manifestations.convergence.point);
  assert.equal(typeof spell.manifestations.convergence.radius, "number");
  assert.equal(typeof spell.manifestations.convergence.rigidity, "number");
});

test("default manifestation is aura when there are no signs", () => {
  const spell = compileSpell(makeAst());
  assert.equal(spell.primaryManifestation, "aura");
  assert.equal(spell.manifestations.aura.strength, 1);
});

test("missing primary sigil is invalid", () => {
  const spell = compileSpell(makeAst({ primary: null }));
  assert.equal(spell.valid, false);
  assert.equal(spell.active, false);
  assert.equal(spell.prepared, false);
});

test("unsupported / missing element is invalid", () => {
  const spell = compileSpell(makeAst({ primary: { element: null } }));
  assert.equal(spell.valid, false);
});

test("multiple rings are invalid", () => {
  const spell = compileSpell(makeAst({ ringOverrides: { unsupportedMultipleRings: [{ radius: 80 }] } }));
  assert.equal(spell.valid, false);
});

test("multiple primary sigils are invalid", () => {
  const spell = compileSpell(makeAst({ unsupportedMultipleSigils: [{ id: "water" }] }));
  assert.equal(spell.valid, false);
});
