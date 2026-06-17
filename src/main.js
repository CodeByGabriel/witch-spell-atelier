// App entry point: wires input capture -> parser -> compiler -> renderer -> UI,
// recomputing on every stroke change and animating effects on its own rAF loop.

import { CONFIG } from "./config.js";
import { loadDictionary } from "./dictionary/dictionaryLoader.js";
import { composeSampleStrokes } from "./dictionary/spellComposer.js";
import { createStrokeStore } from "./input/strokeStore.js";
import { DrawingCapture } from "./input/drawingCapture.js";
import { classifyDrawing } from "./parser/drawingClassifier.js";
import { compileSpell } from "./compiler/spellBuilder.js";
import { CanvasRenderer } from "./renderer/canvasRenderer.js";
import { getElements } from "./ui/elements.js";
import { setupTabs } from "./ui/tabs.js";
import { updateSummary } from "./ui/spellSummaryView.js";
import { updateDiagnostics } from "./ui/diagnosticsView.js";
import { renderDictionaryReference } from "./ui/dictionaryReferenceView.js";
import { setupCanvasSizing } from "./ui/canvasSizing.js";

// Sample strokes are stored with few points; densify them so the cleaner's
// smoothing pass doesn't round off corners when a sample is loaded.
function densifyStroke(points, perSegment = 14) {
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

class App {
  constructor() {
    this.config = CONFIG;
    this.dictionary = null;
    this.elements = getElements();
    this.store = createStrokeStore();
    this.previewStroke = null;
    this.eraserCursor = null;
    this.eraserMode = false;
    this.previousRing = null;
    this.pipeline = null;
    this.spellIR = null;
    this.diagnosticsEnabled = true;
    this.frame = this.frame.bind(this);
  }

  async init() {
    this.dictionary = await loadDictionary();
    const { glyphCanvas, effectCanvas } = this.elements;
    this.renderer = new CanvasRenderer(glyphCanvas, effectCanvas, this.config);

    this.capture = new DrawingCapture(glyphCanvas, this.store, this.config, {
      preview: (stroke) => {
        this.previewStroke = stroke;
      },
      added: () => {
        this.previewStroke = null;
        this.recompute();
      },
      erased: (ids) => {
        if (this.store.removeStrokes(ids) > 0) this.recompute();
      },
      eraserCursor: (cursor) => {
        this.eraserCursor = cursor;
      }
    });
    this.capture.enable();

    setupTabs();
    renderDictionaryReference(this.elements, this.dictionary, (sample) => this.loadSample(sample));
    setupCanvasSizing(this.elements.canvasShell);
    this.wireControls();

    this.recompute();
    requestAnimationFrame(this.frame);
  }

  wireControls() {
    const { undoButton, clearButton, guidesToggle, diagnosticsToggle } = this.elements;

    undoButton.addEventListener("click", () => {
      this.store.undo();
      this.recompute();
    });

    clearButton.addEventListener("click", () => {
      this.store.clear();
      this.previousRing = null;
      this.previewStroke = null;
      this.recompute();
    });

    this.elements.eraserButton.addEventListener("click", () => {
      this.setEraserMode(!this.eraserMode);
    });

    guidesToggle.addEventListener("change", (event) => {
      this.renderer.setGuides(event.target.checked);
    });
    this.renderer.setGuides(guidesToggle.checked);

    diagnosticsToggle.addEventListener("change", (event) => {
      this.diagnosticsEnabled = event.target.checked;
      this.elements.diagnosticRootPanel.classList.toggle("diagnostics-disabled", !this.diagnosticsEnabled);
      if (this.diagnosticsEnabled && this.pipeline) {
        updateDiagnostics(this.elements, this.store, this.pipeline, this.spellIR);
      }
    });
  }

  recompute() {
    const strokes = this.store.getStrokes();
    const pipeline = classifyDrawing({
      strokes,
      previousRing: this.previousRing,
      dictionary: this.dictionary,
      config: this.config
    });
    const spellIR = compileSpell(pipeline.glyphAST, this.config);
    if (pipeline.glyphAST.primarySigil) {
      spellIR.primaryStrokeIds = pipeline.glyphAST.primarySigil.strokeIds;
    }

    this.pipeline = pipeline;
    this.spellIR = spellIR;
    this.previousRing = pipeline.ring;

    this.capture.setLocked(spellIR.active === true);
    updateSummary(this.elements, pipeline, spellIR, this.store.count());
    if (this.diagnosticsEnabled) {
      updateDiagnostics(this.elements, this.store, pipeline, spellIR);
    }
  }

  setEraserMode(on) {
    this.eraserMode = on;
    this.capture.setMode(on ? "erase" : "draw");
    this.elements.eraserButton.classList.toggle("is-active", on);
    this.elements.eraserButton.setAttribute("aria-pressed", String(on));
    if (this.elements.canvasShell) this.elements.canvasShell.classList.toggle("erasing", on);
    if (!on) this.eraserCursor = null;
  }

  loadSample(sample) {
    if (!sample) return;
    if (this.eraserMode) this.setEraserMode(false);
    const composed = composeSampleStrokes(sample, this.dictionary);
    if (!composed.length) return;
    this.store.clear();
    this.previousRing = null;
    this.previewStroke = null;
    const cv = this.elements.glyphCanvas;
    const cx = cv.width / 2;
    const cy = cv.height / 2;
    const size = Math.min(cv.width, cv.height) * 0.92;
    for (const stroke of composed) {
      const points = densifyStroke(stroke).map((p) => ({
        x: cx + (p.x - 0.5) * size,
        y: cy + (p.y - 0.5) * size
      }));
      this.store.addStroke({ points });
    }
    this.capture.setLocked(false);
    this.recompute();
    if (this.elements.canvasShell) {
      this.elements.canvasShell.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  frame(timestamp) {
    if (this.pipeline) {
      this.renderer.renderGlyph({
        strokes: this.store.getStrokes(),
        previewStroke: this.previewStroke,
        ring: this.pipeline.ring,
        candidates: this.pipeline.candidates,
        spellIR: this.spellIR,
        eraserCursor: this.eraserCursor,
        timestamp
      });
      this.renderer.renderEffect(this.spellIR, this.pipeline.ring, timestamp);
    }
    requestAnimationFrame(this.frame);
  }
}

function boot() {
  const app = new App();
  app.init().catch((error) => {
    console.error("Falha ao iniciar o Witch Spell Atelier:", error);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
