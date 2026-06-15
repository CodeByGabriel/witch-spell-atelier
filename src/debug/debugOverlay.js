// Writes a JS value into a panel shell as a JSON tree, stashing the raw text in
// the element's dataset so the Copy buttons can read it.

import { renderJsonTree } from "./jsonTreeRenderer.js";

export function writeJson(element, value) {
  if (!element) return;
  element.dataset.json = JSON.stringify(value, null, 2);
  element.classList.add("diagnostic-json");
  element.replaceChildren(renderJsonTree(value));
}
