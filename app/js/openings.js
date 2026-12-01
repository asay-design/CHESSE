// Identificación de aperturas por prefijo de jugadas (datos CC0 de Lichess).
let data = null;

export async function loadOpenings() {
  if (!data) {
    const rows = await (await fetch('data/openings.json')).json();
    data = new Map();
    for (const [eco, name, line] of rows) data.set(line, { eco, name });
  }
  return data;
}

/**
 * Devuelve { eco, name, bookPlies } para una lista de jugadas SAN:
 * la apertura más larga que coincide y cuántas jugadas son teoría.
 */
export async function identifyOpening(sans) {
  const map = await loadOpenings();
  let found = null;
  let bookPlies = 0;
  for (let i = 1; i <= Math.min(sans.length, 30); i++) {
    const key = sans.slice(0, i).join(' ');
    const o = map.get(key);
    if (o) { found = o; bookPlies = i; }
  }
  // Las jugadas intermedias de una línea conocida también son teoría
  if (found) {
    for (const line of map.keys()) {
      const parts = line.split(' ');
      let k = 0;
      while (k < parts.length && k < sans.length && parts[k] === sans[k]) k++;
      if (k > bookPlies) bookPlies = k;
    }
  }
  return found ? { ...found, bookPlies } : null;
}
