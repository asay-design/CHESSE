// Pasar el progreso entre dispositivos sin servidor: se exporta un archivo y,
// al importarlo en el otro dispositivo, se FUSIONA con lo que ya hay (no se
// pierde nada de ninguno de los dos). Fusionar dos veces el mismo archivo no
// duplica nada: todo se combina con uniones y máximos.
import { store } from './store.js';

const max = (a, b) => Math.max(a || 0, b || 0);
const minDate = (a, b) => (a && b ? Math.min(a, b) : a || b || null);

function mergeLearn(a = {}, b = {}) {
  const out = { ...a, ...b, lessons: {}, units: {}, daily: {}, badges: { ...(b.badges || {}) } };
  for (const id of new Set([...Object.keys(a.lessons || {}), ...Object.keys(b.lessons || {})])) {
    const x = a.lessons?.[id] || {}, y = b.lessons?.[id] || {};
    const review = (x.review?.stage ?? -1) >= (y.review?.stage ?? -1) ? x.review : y.review;
    out.lessons[id] = { ...x, ...y, stars: max(x.stars, y.stars), best: max(x.best, y.best), passedAt: minDate(x.passedAt, y.passedAt), review: review ?? null, testedOut: !!(x.testedOut || y.testedOut) };
  }
  for (const id of new Set([...Object.keys(a.units || {}), ...Object.keys(b.units || {})])) {
    const x = a.units?.[id] || {}, y = b.units?.[id] || {};
    out.units[id] = { ...x, ...y, examBest: max(x.examBest, y.examBest), passed: !!(x.passed || y.passed), testedOut: !!(x.testedOut || y.testedOut) };
  }
  for (const d of new Set([...Object.keys(a.daily || {}), ...Object.keys(b.daily || {})])) {
    const x = a.daily?.[d] || {}, y = b.daily?.[d] || {};
    out.daily[d] = {};
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) out.daily[d][k] = max(x[k], y[k]);
  }
  for (const [id, date] of Object.entries(a.badges || {})) out.badges[id] = minDate(date, out.badges[id]);
  out.xp = max(a.xp, b.xp);
  out.placementDone = !!(a.placementDone || b.placementDone);
  return out;
}

function mergePuzzles(a, b) {
  if (!a) return b;
  if (!b) return a;
  const last = (s) => s.history?.at(-1)?.date || 0;
  const newer = last(b) > last(a) ? b : a;
  const key = (h) => `${h.id}|${h.date}`;
  const hist = new Map();
  for (const h of [...(a.history || []), ...(b.history || [])]) hist.set(key(h), h);
  const themes = { ...(a.themes || {}) };
  for (const [t, v] of Object.entries(b.themes || {})) if (!themes[t] || (v.n || 0) > (themes[t].n || 0)) themes[t] = v;
  const srs = { ...(a.srs || {}) };
  for (const [k, v] of Object.entries(b.srs || {})) if (!srs[k] || (v.due || 0) > (srs[k].due || 0)) srs[k] = v;
  return {
    ...a, ...b,
    rating: newer.rating, rd: newer.rd, vol: newer.vol, streak: newer.streak, lastDay: newer.lastDay,
    history: [...hist.values()].sort((x, y) => (x.date || 0) - (y.date || 0)).slice(-300),
    seen: [...new Set([...(a.seen || []), ...(b.seen || [])])].slice(-2000),
    themes, srs, rushBest: max(a.rushBest, b.rushBest),
  };
}

function mergeOpenings(a = { lines: {} }, b = { lines: {} }) {
  const lines = { ...(a.lines || {}) };
  for (const [id, v] of Object.entries(b.lines || {})) if (!lines[id] || (v.due || 0) > (lines[id].due || 0)) lines[id] = v;
  return { ...a, ...b, lines };
}

function mergeLadder(a = { beaten: {}, results: {} }, b = { beaten: {}, results: {} }) {
  const beaten = { ...(b.beaten || {}) };
  for (const [id, d] of Object.entries(a.beaten || {})) beaten[id] = minDate(d, beaten[id]);
  const results = {};
  for (const id of new Set([...Object.keys(a.results || {}), ...Object.keys(b.results || {})])) {
    const x = a.results?.[id] || {}, y = b.results?.[id] || {};
    results[id] = { w: max(x.w, y.w), d: max(x.d, y.d), l: max(x.l, y.l) };
  }
  return { beaten, results };
}

const MERGERS = { 'learn:state': mergeLearn, 'puz:state': mergePuzzles, 'openings:state': mergeOpenings, 'ladder:state': mergeLadder };

/** Fusiona una copia exportada con los datos de este dispositivo. Devuelve un resumen. */
export async function mergeAll(text) {
  const data = JSON.parse(text);
  if (data.app !== 'chesse') throw new Error('No es una copia de CHESSE');
  const res = { games: 0, merged: [] };
  for (const [k, v] of data.kv) {
    if (k === 'current') continue; // la partida en curso de este dispositivo no se toca
    const mine = await store.get(k);
    if (k.startsWith('game:')) {
      if (!mine) { await store.set(k, v); res.games++; }
      else if (!mine.analysis && v.analysis) await store.set(k, v);
      continue;
    }
    if (MERGERS[k]) { await store.set(k, MERGERS[k](mine || undefined, v)); res.merged.push(k); continue; }
    if (mine === undefined) await store.set(k, v); // otras claves: solo si faltan aquí
  }
  return res;
}

/** Comparte la copia con el menú del sistema (móvil) si se puede. */
export async function shareBackup(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  if (!navigator.canShare?.({ files: [file] })) return false;
  try { await navigator.share({ files: [file], title: 'Copia de CHESSE' }); } catch (e) { if (e.name !== 'AbortError') throw e; }
  return true;
}
