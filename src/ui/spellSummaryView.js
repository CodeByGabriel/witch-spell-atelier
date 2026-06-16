// Updates the live spell summary: status chip, element, manifestation, the
// three meters, undo state and the canvas lock/portal classes.

import { clamp } from "../utils/geometry.js";

const ELEMENT_LABELS = {
  fire: "Fogo",
  water: "Água",
  wind: "Vento",
  earth: "Terra",
  light: "Luz",
  ice: "Gelo",
  lightning: "Raio"
};

const MANIFESTATION_LABELS = {
  aura: "Aura",
  column: "Coluna",
  levitation: "Levitação",
  convergence: "Convergência",
  dispersion: "Dispersão",
  vortex: "Vórtice",
  barrier: "Barreira",
  pulse: "Pulso",
  none: "—"
};

const STATUS_CLASSES = ["status-empty", "status-invalid", "status-active", "status-prepared"];

function statusInfo(pipeline, spellIR) {
  if (!pipeline.ring.found) return { label: "Vazio", cls: "status-empty" };
  if (!spellIR.valid) return { label: "Inválido", cls: "status-invalid" };
  if (spellIR.active) return { label: "Ativo", cls: "status-active" };
  return { label: "Preparado", cls: "status-prepared" };
}

function updateMeter(fillEl, valueEl, value) {
  const v = clamp(value);
  fillEl.style.width = `${(v * 100).toFixed(0)}%`;
  fillEl.classList.remove("meter--low", "meter--medium", "meter--high");
  fillEl.classList.add(v < 0.34 ? "meter--low" : v < 0.67 ? "meter--medium" : "meter--high");
  valueEl.textContent = v.toFixed(2);
}

export function updateSummary(elements, pipeline, spellIR, strokeCount) {
  const status = statusInfo(pipeline, spellIR);
  elements.statusValue.textContent = status.label;
  elements.statusValue.classList.remove(...STATUS_CLASSES);
  elements.statusValue.classList.add(status.cls);

  elements.elementValue.textContent = spellIR.element ? ELEMENT_LABELS[spellIR.element] || spellIR.element : "—";

  const manifestation = spellIR.valid ? spellIR.primaryManifestation : "none";
  elements.manifestationValue.textContent = MANIFESTATION_LABELS[manifestation] || manifestation;

  updateMeter(elements.qualityMeter, elements.qualityMeterValue, spellIR.quality);
  updateMeter(elements.stabilityMeter, elements.stabilityMeterValue, spellIR.stability);
  updateMeter(elements.forceMeter, elements.forceMeterValue, spellIR.force);

  elements.undoButton.disabled = spellIR.active === true;

  if (elements.canvasShell) {
    elements.canvasShell.classList.toggle("locked", spellIR.active === true);
    elements.canvasShell.classList.toggle("portal-active", spellIR.active === true);
  }

  if (elements.canvasHint) {
    elements.canvasHint.classList.toggle("is-hidden", strokeCount > 0);
  }
}
