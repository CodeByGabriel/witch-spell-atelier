// Single place that resolves every DOM node the app touches, keyed by a short
// name. Keeps id strings out of the rest of the UI code.

const IDS = {
  glyphCanvas: "glyphCanvas",
  effectCanvas: "effectCanvas",
  canvasHint: "canvasHint",
  undoButton: "undoButton",
  eraserButton: "eraserButton",
  clearButton: "clearButton",
  guidesToggle: "guidesToggle",
  diagnosticsToggle: "diagnosticsToggle",
  statusValue: "statusValue",
  elementValue: "elementValue",
  manifestationValue: "manifestationValue",
  spellReason: "spellReason",
  qualityMeter: "qualityMeter",
  stabilityMeter: "stabilityMeter",
  forceMeter: "forceMeter",
  qualityMeterValue: "qualityMeterValue",
  stabilityMeterValue: "stabilityMeterValue",
  forceMeterValue: "forceMeterValue",
  dictionaryRootPanel: "dictionaryRootPanel",
  diagnosticRootPanel: "diagnosticRootPanel",
  sampleSpellReferenceCards: "sampleSpellReferenceCards",
  sigilReferenceCards: "sigilReferenceCards",
  signReferenceCards: "signReferenceCards",
  parserPanelShell: "parserPanelShell",
  astPanelShell: "astPanelShell",
  irPanelShell: "irPanelShell"
};

export function getElements() {
  const elements = {};
  for (const [name, id] of Object.entries(IDS)) {
    elements[name] = document.getElementById(id);
  }
  elements.canvasShell = document.querySelector(".canvas-shell");
  return elements;
}
