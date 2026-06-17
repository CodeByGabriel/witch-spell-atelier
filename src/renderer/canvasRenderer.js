// Orchestrates both canvases: the glyph canvas (paper, guides, ink, activation
// glow, debug overlays) and the effect canvas (delegated to SpellEffectRenderer).

import { CONFIG } from "../config.js";
import { drawPaper, drawGuides } from "./paperRenderer.js";
import {
  drawStrokes,
  drawGlowingStroke,
  drawEraserCursor,
  drawRingDebug,
  drawStrokeIdDebug,
  drawCandidateDebug
} from "./glyphOverlayRenderer.js";
import { SpellEffectRenderer } from "./spellEffectRenderer.js";

export class CanvasRenderer {
  constructor(glyphCanvas, effectCanvas, config = CONFIG) {
    this.glyphCanvas = glyphCanvas;
    this.glyphCtx = glyphCanvas.getContext("2d");
    this.effectRenderer = new SpellEffectRenderer(effectCanvas, config);
    this.config = config;
    this.showGuides = true;
    this.showDebug = false;
  }

  setGuides(value) {
    this.showGuides = value;
  }

  setDebug(value) {
    this.showDebug = value;
  }

  renderGlyph({ strokes, previewStroke, ring, candidates, spellIR, eraserCursor, timestamp }) {
    const ctx = this.glyphCtx;
    const { width, height } = this.glyphCanvas;
    drawPaper(ctx, width, height, this.config);
    if (this.showGuides) drawGuides(ctx, width, height, this.config);

    drawStrokes(ctx, strokes, previewStroke, this.config);

    if (spellIR && spellIR.active && ring && ring.found) {
      const glowIds = new Set(ring.strokeIds);
      if (spellIR && spellIR.primaryStrokeIds) {
        for (const id of spellIR.primaryStrokeIds) glowIds.add(id);
      }
      for (const stroke of strokes) {
        if (glowIds.has(stroke.id)) drawGlowingStroke(ctx, stroke, timestamp, 1);
      }
    }

    if (this.showDebug) {
      drawRingDebug(ctx, ring);
      drawStrokeIdDebug(ctx, strokes);
      if (candidates) drawCandidateDebug(ctx, candidates);
    }

    if (eraserCursor) drawEraserCursor(ctx, eraserCursor);
  }

  renderEffect(spellIR, ring, timestamp) {
    this.effectRenderer.render(spellIR, ring, timestamp);
  }
}
