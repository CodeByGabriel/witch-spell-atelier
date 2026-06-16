// Builds the reference cards (sample spells, sigils, signs) with a small SVG
// preview of each glyph's strokes.

import { composeSampleStrokes } from "../dictionary/spellComposer.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const ELEMENT_LABELS = {
  fire: "Fogo",
  water: "Água",
  wind: "Vento",
  earth: "Terra",
  light: "Luz",
  ice: "Gelo",
  lightning: "Raio"
};

function strokePreview(strokes) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.classList.add("glyph-preview");
  const map = (v) => 8 + v * 84;
  for (const stroke of strokes) {
    const valid = stroke.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (valid.length < 1) continue;
    const polyline = document.createElementNS(SVG_NS, "polyline");
    polyline.setAttribute("points", valid.map((p) => `${map(p.x)},${map(p.y)}`).join(" "));
    polyline.setAttribute("fill", "none");
    polyline.setAttribute("stroke", "currentColor");
    polyline.setAttribute("stroke-width", "2.4");
    polyline.setAttribute("stroke-linecap", "round");
    polyline.setAttribute("stroke-linejoin", "round");
    svg.appendChild(polyline);
  }
  return svg;
}

function badge(text) {
  const span = document.createElement("span");
  span.className = "reference-card__badge";
  span.textContent = text;
  return span;
}

function makeCard(entry, kind, onSelect, dictionary) {
  const card = document.createElement("article");
  card.className = "reference-card";

  const header = document.createElement("header");
  header.className = "reference-card__header";
  const title = document.createElement("h3");
  title.textContent = entry.displayName;
  header.appendChild(title);
  if (entry.element) header.appendChild(badge(ELEMENT_LABELS[entry.element] || entry.element));
  card.appendChild(header);

  const strokes =
    kind === "sample" ? composeSampleStrokes(entry, dictionary) : entry.strokeTemplate.strokes;
  card.appendChild(strokePreview(strokes));

  const meta = document.createElement("p");
  meta.className = "reference-card__meta";
  if (kind === "sample") {
    meta.textContent = entry.description || "";
  } else {
    const layers = (entry.allowedLayers || []).join(", ");
    meta.textContent = `${entry.sourceNotes || ""}${layers ? ` (camadas: ${layers})` : ""}`;
  }
  card.appendChild(meta);

  if (kind === "sample" && entry.signs && entry.signs.length) {
    const tags = document.createElement("p");
    tags.className = "reference-card__tags";
    tags.textContent = `sinais: ${entry.signs.join(", ")}`;
    card.appendChild(tags);
  }

  if (kind === "sample" && typeof onSelect === "function") {
    card.classList.add("reference-card--clickable");
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.title = "Clique para conjurar no atelier";
    const cue = document.createElement("span");
    cue.className = "reference-card__cue";
    cue.textContent = "▶ conjurar";
    card.appendChild(cue);
    const fire = () => onSelect(entry);
    card.addEventListener("click", fire);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        fire();
      }
    });
  }

  return card;
}

function renderInto(container, entries, kind, onSelect, dictionary) {
  if (!container) return;
  container.replaceChildren(...entries.map((entry) => makeCard(entry, kind, onSelect, dictionary)));
}

export function renderDictionaryReference(elements, dictionary, onSelectSample) {
  renderInto(elements.sampleSpellReferenceCards, dictionary.sampleSpells, "sample", onSelectSample, dictionary);
  renderInto(elements.sigilReferenceCards, dictionary.sigils, "sigil");
  renderInto(elements.signReferenceCards, dictionary.signs, "sign");
}
