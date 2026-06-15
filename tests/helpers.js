// Shared fixtures for the Node test suite (not a *.test.js so it is not run as
// a test file). Builds synthetic strokes dense enough to survive smoothing.

import { readFileSync } from "node:fs";

export function loadDict() {
  const base = new URL("../src/dictionary/", import.meta.url);
  const read = (f) => JSON.parse(readFileSync(new URL(f, base)));
  return {
    sigils: read("sigils.json"),
    signs: read("signs.json"),
    sampleSpells: read("sample-spells.json")
  };
}

export function densify(points, perSegment = 16) {
  const out = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    for (let s = 0; s < perSegment; s += 1) {
      const t = s / perSegment;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

// A ring stroke. coverage 1 = full circle; <1 leaves an open gap.
export function ringStroke(cx, cy, r, coverage = 1, id = "s1", steps = 120) {
  const pts = [];
  const span = Math.floor(steps * coverage);
  for (let i = 0; i <= span; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return { id, points: pts };
}

function rotate(p, deg) {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - 0.5;
  const dy = p.y - 0.5;
  return { x: 0.5 + dx * cos - dy * sin, y: 0.5 + dx * sin + dy * cos };
}

// Place a normalized template (array of point-arrays in 0..1) into canvas space
// centered at (cx, cy), scaled by `size`, optionally rotated in template space.
export function placeTemplate(templateStrokes, cx, cy, size, idPrefix = "g", rotateDeg = 0) {
  return templateStrokes.map((stroke, i) => {
    const transformed = stroke
      .map((p) => (rotateDeg ? rotate(p, rotateDeg) : p))
      .map((p) => ({ x: cx + (p.x - 0.5) * size, y: cy + (p.y - 0.5) * size }));
    return { id: `${idPrefix}${i}`, points: densify(transformed) };
  });
}

export function sigilTemplate(dict, id) {
  return dict.sigils.find((s) => s.id === id).strokeTemplate.strokes;
}

export function signTemplate(dict, id) {
  return dict.signs.find((s) => s.id === id).strokeTemplate.strokes;
}
