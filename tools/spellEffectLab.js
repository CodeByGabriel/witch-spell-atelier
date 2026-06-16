// Drive the SpellEffectRenderer from sliders to preview each element's effect.
import { CONFIG } from "../src/config.js";
import { SpellEffectRenderer } from "../src/renderer/spellEffectRenderer.js";
import { directionFromTiltAngles } from "../src/compiler/spellDirection.js";

const canvas = document.getElementById("effectCanvas");
const renderer = new SpellEffectRenderer(canvas, CONFIG);
const elementSelect = document.getElementById("elementSelect");
const manifestationSelect = document.getElementById("manifestationSelect");
const rangesHost = document.getElementById("ranges");

const ring = {
  found: true,
  complete: true,
  center: { x: canvas.width / 2, y: canvas.height * 0.62 },
  radius: canvas.width * 0.22
};

const RANGES = [
  { key: "force", min: 0, max: 1, step: 0.01, value: 0.6 },
  { key: "spread", min: 0, max: 1, step: 0.01, value: 0.4 },
  { key: "focus", min: 0, max: 1, step: 0.01, value: 0.5 },
  { key: "range", min: 0, max: 1, step: 0.01, value: 0.5 },
  { key: "gravity", min: 0, max: 1, step: 0.01, value: 0.5 },
  { key: "stability", min: 0, max: 1, step: 0.01, value: 0.6 },
  { key: "effectScale", min: 1, max: 2.35, step: 0.01, value: 1.5 },
  { key: "xTilt", min: -82, max: 82, step: 1, value: 0 },
  { key: "yTilt", min: -82, max: 82, step: 1, value: 0 }
];

const values = {};
for (const r of RANGES) values[r.key] = r.value;

for (const r of RANGES) {
  const row = document.createElement("label");
  row.className = "tool-range";
  const name = document.createElement("span");
  name.textContent = r.key;
  const input = document.createElement("input");
  input.type = "range";
  input.min = r.min;
  input.max = r.max;
  input.step = r.step;
  input.value = r.value;
  const out = document.createElement("output");
  out.textContent = r.value;
  input.addEventListener("input", () => {
    values[r.key] = Number(input.value);
    out.textContent = input.value;
  });
  row.append(name, input, out);
  rangesHost.appendChild(row);
}

function buildManifestations(id) {
  if (id === "convergence") {
    return { convergence: { strength: 1, point: { x: 0, y: 0 }, radius: 0.2, rigidity: 0.6 } };
  }
  return { [id]: { strength: 1 } };
}

function buildSpellIR(timestamp) {
  const direction = directionFromTiltAngles(values.xTilt, values.yTilt, CONFIG);
  const manifestation = manifestationSelect.value;
  return {
    type: "SpellIR",
    valid: true,
    active: true,
    prepared: false,
    activatedAt: timestamp - 1,
    status: "active",
    element: elementSelect.value,
    elementConfidence: 1,
    primarySizeNorm: 0.3,
    effectScale: values.effectScale,
    primaryManifestation: manifestation,
    manifestations: buildManifestations(manifestation),
    direction,
    directionCoherence: Math.hypot(direction.x, direction.y),
    gravity: values.gravity,
    force: values.force,
    spread: values.spread,
    focus: values.focus,
    range: values.range,
    duration: 9999,
    stability: values.stability,
    quality: 0.8,
    neatness: 0.8,
    warnings: [],
    signature: `lab:${elementSelect.value}:${manifestation}`
  };
}

function frame(timestamp) {
  renderer.render(buildSpellIR(timestamp), ring, timestamp);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
