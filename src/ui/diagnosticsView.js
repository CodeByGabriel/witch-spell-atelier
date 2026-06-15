// Populates the Parser / GlyphAST / SpellIR panels with rounded JSON trees.

import { writeJson } from "../debug/debugOverlay.js";
import { buildParserState, roundForDisplay } from "../debug/diagnosticState.js";

export function updateDiagnostics(elements, store, pipeline, spellIR) {
  writeJson(elements.parserPanelShell, roundForDisplay(buildParserState(store, pipeline)));
  writeJson(elements.astPanelShell, roundForDisplay(pipeline.glyphAST));
  writeJson(elements.irPanelShell, roundForDisplay(spellIR));
}
