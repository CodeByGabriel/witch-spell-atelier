// App entry point: wires input capture -> parser -> compiler -> renderer -> UI,
// recomputing on every stroke change and animating effects on its own rAF loop.

import { CONFIG } from "./config.js";
import { loadDictionary } from "./dictionary/dictionaryLoader.js";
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

class App {
  constructor() {
    this.config = CONFIG;
    this.dictionary = null;
    this.elements = getElements();
    this.store = createStrokeStore();
    this.previewStroke = null;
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
      }
    });
    this.capture.enable();

    setupTabs();
    renderDictionaryReference(this.elements, this.dictionary);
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

  frame(timestamp) {
    if (this.pipeline) {
      this.renderer.renderGlyph({
        strokes: this.store.getStrokes(),
        previewStroke: this.previewStroke,
        ring: this.pipeline.ring,
        candidates: this.pipeline.candidates,
        spellIR: this.spellIR,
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
