// Builds a full spell diagram (ring + centered sigil + sign in the outer band)
// from dictionary templates, with guaranteed spacing so the sigil and sign never
// merge into one candidate. Shared by the dictionary preview and the
// "click to conjure" loader so both always agree.

function generateRingStroke(cx = 0.5, cy = 0.5, r = 0.42, segments = 44) {
  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return points;
}

function scaleTemplate(strokes, cx, cy, scale) {
  return strokes.map((stroke) =>
    stroke.map((p) => ({ x: cx + (p.x - 0.5) * scale, y: cy + (p.y - 0.5) * scale }))
  );
}

// Returns an array of strokes (each an array of {x,y} in 0..1).
export function composeSampleStrokes(sample, dictionary) {
  const strokes = [generateRingStroke()];

  const sigil = (dictionary.sigils || []).find((s) => s.id === sample.sigil);
  if (sigil) strokes.push(...scaleTemplate(sigil.strokeTemplate.strokes, 0.5, 0.47, 0.3));

  // Sign(s) live in the outer band at the bottom of the ring (canonical pose).
  const signIds = sample.signs || [];
  for (const signId of signIds) {
    const sign = (dictionary.signs || []).find((s) => s.id === signId);
    if (sign) strokes.push(...scaleTemplate(sign.strokeTemplate.strokes, 0.5, 0.82, 0.15));
  }

  return strokes;
}
