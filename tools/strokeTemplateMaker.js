// Draw a glyph; get its normalized strokeTemplate JSON for the dictionary.
import { CONFIG } from "../src/config.js";
import { createStrokeStore } from "../src/input/strokeStore.js";
import { DrawingCapture } from "../src/input/drawingCapture.js";
import { normalizeStrokesForTemplate } from "../src/parser/templateNormalizer.js";

const canvas = document.getElementById("makerCanvas");
const ctx = canvas.getContext("2d");
const output = document.getElementById("output");
const samplesInput = document.getElementById("samplesInput");
const store = createStrokeStore();
let preview = null;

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
  ctx.strokeStyle = "rgba(92,74,54,0.25)";
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  for (const stroke of store.getStrokes()) drawStroke(stroke, 1);
  if (preview) drawStroke(preview, 0.6);
}

function update() {
  const strokes = store.getStrokes();
  if (strokes.length) {
    const samples = Number(samplesInput.value) || 32;
    output.value = JSON.stringify(normalizeStrokesForTemplate(strokes, { samplesPerStroke: samples }), null, 2);
  } else {
    output.value = "";
  }
  redraw();
}

const capture = new DrawingCapture(canvas, store, CONFIG, {
  preview: (stroke) => {
    preview = stroke;
    redraw();
  },
  added: () => {
    preview = null;
    update();
  }
});
capture.enable();

document.getElementById("undoButton").addEventListener("click", () => {
  store.undo();
  update();
});
document.getElementById("clearButton").addEventListener("click", () => {
  store.clear();
  update();
});
document.getElementById("copyButton").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(output.value);
  } catch {
    output.select();
    document.execCommand("copy");
  }
});
samplesInput.addEventListener("change", update);

update();
