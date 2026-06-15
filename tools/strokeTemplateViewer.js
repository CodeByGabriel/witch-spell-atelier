// Renders every dictionary template as an SVG preview with its id + layers.
import { loadDictionary } from "../src/dictionary/dictionaryLoader.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function preview(strokes) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.classList.add("glyph-preview");
  const map = (v) => 8 + v * 84;
  for (const stroke of strokes) {
    const line = document.createElementNS(SVG_NS, "polyline");
    line.setAttribute("points", stroke.map((p) => `${map(p.x)},${map(p.y)}`).join(" "));
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "currentColor");
    line.setAttribute("stroke-width", "2.4");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("stroke-linejoin", "round");
    svg.appendChild(line);
  }
  return svg;
}

function card(entry) {
  const wrap = document.createElement("div");
  wrap.className = "tool-result";
  wrap.style.textAlign = "center";
  const svg = preview(entry.strokeTemplate.strokes);
  svg.style.width = "90px";
  svg.style.height = "90px";
  svg.style.color = "var(--paper)";
  wrap.appendChild(svg);
  const title = document.createElement("div");
  title.innerHTML = `<strong>${entry.displayName}</strong>`;
  wrap.appendChild(title);
  const id = document.createElement("div");
  id.className = "muted";
  id.textContent = entry.id;
  wrap.appendChild(id);
  return wrap;
}

async function main() {
  const dict = await loadDictionary();
  const sigilGrid = document.getElementById("sigilGrid");
  const signGrid = document.getElementById("signGrid");
  for (const sigil of dict.sigils) sigilGrid.appendChild(card(sigil));
  for (const sign of dict.signs) signGrid.appendChild(card(sign));
}

main();
