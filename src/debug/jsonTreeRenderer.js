// Renders a JS value as a collapsible JSON tree of DOM nodes (no innerHTML).

function scalarSpan(value) {
  const span = document.createElement("span");
  let type = typeof value;
  if (value === null) type = "null";
  span.className = `json-scalar json-${type}`;
  if (type === "string") span.textContent = `"${value}"`;
  else if (value === null) span.textContent = "null";
  else span.textContent = String(value);
  return span;
}

function keySpan(key) {
  const span = document.createElement("span");
  span.className = "json-key";
  span.textContent = key;
  return span;
}

function metaSpan(count) {
  const span = document.createElement("span");
  span.className = "json-meta";
  span.textContent = count === 0 ? "vazio" : `${count} ${count === 1 ? "item" : "itens"}`;
  return span;
}

function buildNode(key, value, open) {
  const isObject = value !== null && typeof value === "object";

  if (!isObject) {
    const row = document.createElement("div");
    row.className = "json-row";
    if (key !== null) {
      row.appendChild(keySpan(key));
      row.appendChild(document.createTextNode(": "));
    }
    row.appendChild(scalarSpan(value));
    return row;
  }

  const isArray = Array.isArray(value);
  const entries = isArray ? value.map((v, i) => [i, v]) : Object.entries(value);
  const details = document.createElement("details");
  details.className = "json-node";
  if (open) details.open = true;

  const summary = document.createElement("summary");
  if (key !== null) {
    summary.appendChild(keySpan(key));
    summary.appendChild(document.createTextNode(": "));
  }
  summary.appendChild(document.createTextNode(isArray ? "[" : "{"));
  summary.appendChild(metaSpan(entries.length));
  summary.appendChild(document.createTextNode(isArray ? "]" : "}"));
  details.appendChild(summary);

  const body = document.createElement("div");
  body.className = "json-children";
  for (const [childKey, childValue] of entries) {
    body.appendChild(buildNode(String(childKey), childValue, false));
  }
  details.appendChild(body);
  return details;
}

export function renderJsonTree(value) {
  return buildNode(null, value, true);
}
