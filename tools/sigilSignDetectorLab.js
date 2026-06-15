// Draw a symbol inside a synthetic ring and inspect recognition results.
import { CONFIG } from "../src/config.js";
import { loadDictionary } from "../src/dictionary/dictionaryLoader.js";
import { createStrokeStore } from "../src/input/strokeStore.js";
import { DrawingCapture } from "../src/input/drawingCapture.js";
import { cleanStrokes } from "../src/parser/strokeCleaner.js";
import { classifyStrokesAgainstRing } from "../src/parser/coordinateNormalizer.js";
import { buildSymbolCandidates } from "../src/parser/strokeGrouper.js";
import { recognizeCandidates } from "../src/parser/symbolRecognizer.js";

const canvas = document.getElementById("labCanvas");
const ctx = canvas.getContext("2d");
const results = document.getElementById("results");
const store = createStrokeStore();
let preview = null;
let dictionary = { sigils: [], signs: [] };

const ring = {
  found: true,
  complete: true,
  center: { x: canvas.width / 2, y: canvas.height / 2 },
  radius: Math.min(canvas.width, canvas.height) * 0.42,
  strokeIds: []
};

function drawStroke(stroke, alpha) {
  const pts = stroke.points;
  if (!pts || pts.length < 1) return;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = CONFIG.renderer.inkColor;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function redraw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "rgba(92,74,54,0.3)";
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(ring.center.x, ring.center.y, ring.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const stroke of store.getStrokes()) drawStroke(stroke, 1);
  if (preview) drawStroke(preview, 0.6);
}

function renderResults(recognitions) {
  results.replaceChildren();
  if (!recognitions.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "Sem candidatos.";
    results.appendChild(empty);
    return;
  }
  for (const rec of recognitions) {
    const el = document.createElement("div");
    el.className = "tool-result";
    const id = rec.recognized ? rec.id : "—";
    el.innerHTML =
      `<div><strong>${id}</strong> (${rec.kind || "?"}) · ${rec.recognitionStatus}</div>` +
      `<div class="muted">conf ${rec.confidence.toFixed(3)} · rot ${Math.round(rec.recognitionRotationDeg)}° · layer ${rec.layer}</div>` +
      `<div class="muted">top: ${rec.diagnostics.topMatches.map((m) => `${m.id} ${m.confidence.toFixed(2)}`).join(" · ")}</div>`;
    results.appendChild(el);
  }
}

function recompute() {
  const cleaned = cleanStrokes(store.getStrokes(), CONFIG);
  const classifications = classifyStrokesAgainstRing(cleaned, ring, CONFIG);
  const candidates = buildSymbolCandidates(cleaned, classifications, ring, CONFIG);
  renderResults(recognizeCandidates(candidates, dictionary, CONFIG));
  redraw();
}

const capture = new DrawingCapture(canvas, store, CONFIG, {
  preview: (stroke) => {
    preview = stroke;
    redraw();
  },
  added: () => {
    preview = null;
    recompute();
  }
});

document.getElementById("undoButton").addEventListener("click", () => {
  store.undo();
  recompute();
});
document.getElementById("clearButton").addEventListener("click", () => {
  store.clear();
  recompute();
});

loadDictionary().then((dict) => {
  dictionary = dict;
  capture.enable();
  redraw();
});
