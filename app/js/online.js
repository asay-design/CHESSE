// Importar tus partidas de Lichess o Chess.com por nombre de usuario.
// Es lo único de CHESSE que necesita conexión: usa las API públicas de cada web
// (no hace falta cuenta ni contraseña) y guarda las partidas en local.
import { Chess } from './util.js';
import { getGame, saveGame } from './store.js';

async function getJson(url, what) {
  let r;
  try { r = await fetch(url); } catch { throw new Error('Sin conexión: importar partidas necesita internet.'); }
  if (r.status === 404) throw new Error(`No existe ese usuario en ${what}.`);
  if (r.status === 429) throw new Error(`${what} pide esperar un poco antes de volver a pedir partidas.`);
  if (!r.ok) throw new Error(`${what} respondió con un error (${r.status}).`);
  return r;
}

async function fetchLichess(user, max) {
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&pgnInJson=true&clocks=false&evals=false&opening=false`;
  let r;
  try { r = await fetch(url, { headers: { Accept: 'application/x-ndjson' } }); } catch { throw new Error('Sin conexión: importar partidas necesita internet.'); }
  if (r.status === 404) throw new Error('No existe ese usuario en Lichess.');
  if (r.status === 429) throw new Error('Lichess pide esperar un minuto antes de volver a pedir partidas.');
  if (!r.ok) throw new Error(`Lichess respondió con un error (${r.status}).`);
  return (await r.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l))
    .filter((g) => g.variant === 'standard' && g.pgn)
    .map((g) => ({ src: 'lichess', id: g.id, pgn: g.pgn, date: g.createdAt }));
}

async function fetchChesscom(user, max) {
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}`;
  const { archives = [] } = await (await getJson(`${base}/games/archives`, 'Chess.com')).json();
  const out = [];
  for (const url of archives.slice().reverse()) {
    const { games = [] } = await (await getJson(url, 'Chess.com')).json();
    for (const g of games.slice().reverse()) {
      if (g.rules !== 'chess' || !g.pgn) continue;
      out.push({ src: 'chesscom', id: g.uuid || g.url, pgn: g.pgn, date: (g.end_time || 0) * 1000 });
      if (out.length >= max) return out;
    }
    if (out.length >= max) break;
  }
  return out;
}

const SOURCE_NAME = { lichess: 'Lichess', chesscom: 'Chess.com' };

function toGame(o, user) {
  const c = new Chess();
  c.loadPgn(o.pgn);
  const hd = c.getHeaders();
  const verbose = c.history({ verbose: true });
  if (!verbose.length) return null;
  const me = user.toLowerCase();
  const userColor = (hd.White || '').toLowerCase() === me ? 'w' : (hd.Black || '').toLowerCase() === me ? 'b' : null;
  return {
    id: `${o.src}-${o.id}`, date: o.date || Date.now(), white: hd.White || 'Blancas', black: hd.Black || 'Negras',
    userColor, result: hd.Result || '*', termination: hd.Termination && !/^(normal|unterminated)$/i.test(hd.Termination) ? hd.Termination.toLowerCase() : '', startFen: hd.FEN || undefined,
    moves: verbose.map((m) => m.from + m.to + (m.promotion || '')), pgn: c.pgn(), analysis: null, imported: true, source: SOURCE_NAME[o.src],
  };
}

/** Descarga las últimas `max` partidas y guarda las nuevas. Devuelve { added, known, failed }. */
export async function importOnline(src, user, max = 20) {
  user = user.trim();
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(user)) throw new Error('Escribe un nombre de usuario válido.');
  const list = src === 'lichess' ? await fetchLichess(user, max) : await fetchChesscom(user, max);
  const res = { added: 0, known: 0, failed: 0, total: list.length };
  for (const o of list) {
    let g;
    try { g = toGame(o, user); } catch { g = null; }
    if (!g) { res.failed++; continue; }
    if (await getGame(g.id)) { res.known++; continue; }
    await saveGame(g);
    res.added++;
  }
  return res;
}
