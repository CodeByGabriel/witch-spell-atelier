// Loads the fan-made dictionary (sigils, signs, sample spells) by fetching the
// JSON relative to this module. `new URL(..., import.meta.url)` works in Vite
// dev, in a Vite build (the JSON is emitted as an asset), and on a plain static
// server — so the app never depends on a bundler just to load data.

async function fetchJson(relativePath) {
  const url = new URL(relativePath, import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Falha ao carregar ${relativePath}: ${response.status}`);
  return response.json();
}

export async function loadDictionary() {
  const [sigils, signs, sampleSpells] = await Promise.all([
    fetchJson("./sigils.json"),
    fetchJson("./signs.json"),
    fetchJson("./sample-spells.json")
  ]);
  return { sigils, signs, sampleSpells };
}
