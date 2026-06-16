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

// Why a spell is invalid, in plain language.
const STATUS_REASON = {
  "no-ring": "Nenhum anel detectado — desenhe um círculo fechando o feitiço.",
  "unsupported-ring": "Mais de um anel (ou anel aninhado). Use apenas um anel.",
  "multiple-sigils": "Mais de um sigilo primário — use só um sigilo no centro.",
  "no-primary": "Falta o sigilo primário no centro do anel.",
  "low-confidence": "O sigilo não foi reconhecido com confiança suficiente — capriche no traço.",
  "ambiguous-sigil": "O sigilo está ambíguo (parece dois elementos) — desenhe com mais clareza.",
  "element-missing": "O sigilo não tem elemento associado.",
  "element-unsupported": "Elemento não suportado por este feitiço."
};

// Gentle hints surfaced even when the spell is valid.
const WARNING_HINT = {
  symbolContaminated: "Há tinta extra contaminando um símbolo.",
  symbolAmbiguous: "Um símbolo está ambíguo — pode virar outro elemento.",
  centerUnknownContamination: "Há um traço não reconhecido no centro do anel.",
  symbolMessy: "Símbolo reconhecido, mas bagunçado — qualidade e duração reduzidas.",
  symbolNearLayerBoundary: "Um símbolo está perto da borda de uma camada."
};
const HINT_ORDER = [
  "symbolContaminated",
  "centerUnknownContamination",
  "symbolAmbiguous",
  "symbolMessy",
  "symbolNearLayerBoundary"
];

function reasonFor(pipeline, spellIR) {
  if (!pipeline.ring.found) return { text: STATUS_REASON["no-ring"], kind: "error" };
  if (!spellIR.valid) {
    return { text: STATUS_REASON[spellIR.status] || "Feitiço inválido.", kind: "error" };
  }
  const warnings = spellIR.warnings || [];
  for (const w of HINT_ORDER) {
    if (warnings.includes(w)) return { text: WARNING_HINT[w], kind: "hint" };
  }
  if (spellIR.prepared) {
    return { text: "Anel aberto — feche o anel para conjurar.", kind: "hint" };
  }
  return { text: "", kind: "" };
}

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

  if (elements.spellReason) {
    const reason = reasonFor(pipeline, spellIR);
    elements.spellReason.textContent = reason.text;
    elements.spellReason.classList.remove("summary-band__note--error", "summary-band__note--hint");
    if (reason.kind) elements.spellReason.classList.add(`summary-band__note--${reason.kind}`);
  }
}
