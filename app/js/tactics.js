// Ojo táctico (fase 8): primitivas de tablero y anotador de motivos.
//
// Primitivas: intercambio estático (SEE), piezas sueltas y en mala casilla,
// clavadas y enfiladas, piezas sobrecargadas y atrapadas, última fila débil.
// Anotador: recorre una línea entera (la del motor o la solución de un puzzle)
// y etiqueta cada jugada del bando que ataca: ataque doble, clavada, enfilada,
// descubierta, jaque doble, desviación, atracción, eliminar al defensor, jugada
// intermedia, rayos X, sacrificio, pieza atrapada, pieza colgada, jugada
// tranquila, coronación y patrones de mate. Las definiciones siguen las del
// etiquetador de temas de los puzzles de Lichess, así que se pueden medir contra
// esos temas (js/dev/bench.js).
import { Chess, tryMove } from './util.js';

export const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }; // valores; el rey vale "infinito"
const KV = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 }; // para comparar piezas (rey > dama)
const PT = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 }; // tipo de pieza como número (igual que en Lichess)
const FILES = 'abcdefgh';
export const other = (c) => (c === 'w' ? 'b' : 'w');
const fOf = (sq) => FILES.indexOf(sq[0]);
const rOf = (sq) => +sq[1];
const sqName = (f, r) => FILES[f] + r;
const inside = (f, r) => f >= 0 && f < 8 && r >= 1 && r <= 8;
const RAYS = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
RAYS.q = [...RAYS.b, ...RAYS.r];
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export const load = (fen) => new Chess(typeof fen === 'string' ? fen : fen.fen(), { skipValidation: true });
const fenOf = (c) => (typeof c === 'string' ? c : c.fen());

/** Posición con el turno cambiado (para preguntar «¿y si le tocara al otro?»). */
export function withTurn(fen, color) {
  const p = fenOf(fen).split(' ');
  p[1] = color;
  p[3] = '-';
  return p.join(' ');
}

/** Casillas que ataca la pieza de `sq` (como `board.attacks` de python-chess). */
export function attacksFrom(c, sq) {
  const p = c.get(sq);
  if (!p) return [];
  const f = fOf(sq), r = rOf(sq), out = [];
  if (p.type === 'p') {
    const dr = p.color === 'w' ? 1 : -1;
    for (const df of [-1, 1]) if (inside(f + df, r + dr)) out.push(sqName(f + df, r + dr));
  } else if (p.type === 'n' || p.type === 'k') {
    for (const [df, dr] of p.type === 'n' ? KN : KG) if (inside(f + df, r + dr)) out.push(sqName(f + df, r + dr));
  } else {
    for (const [df, dr] of RAYS[p.type]) {
      let ff = f + df, rr = r + dr;
      while (inside(ff, rr)) {
        const s = sqName(ff, rr);
        out.push(s);
        if (c.get(s)) break;
        ff += df; rr += dr;
      }
    }
  }
  return out;
}

/** Casillas estrictamente entre a y b si están en la misma línea (fila, columna o diagonal). */
export function between(a, b) {
  const df = fOf(b) - fOf(a), dr = rOf(b) - rOf(a);
  if (!(df === 0 || dr === 0 || Math.abs(df) === Math.abs(dr))) return [];
  const n = Math.max(Math.abs(df), Math.abs(dr));
  const sf = Math.sign(df), sr = Math.sign(dr), out = [];
  for (let i = 1; i < n; i++) out.push(sqName(fOf(a) + sf * i, rOf(a) + sr * i));
  return out;
}

export function kingSq(c, color) {
  for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
  return null;
}

export function pieces(c, color = null) {
  const out = [];
  for (const row of c.board()) for (const p of row) if (p && (!color || p.color === color)) out.push(p);
  return out;
}

/** Material de `color` menos el del rival (sin reyes). */
export function matDiff(c, color) {
  let s = 0;
  for (const p of pieces(c)) if (p.type !== 'k') s += (p.color === color ? 1 : -1) * V[p.type];
  return s;
}

// ---------------------------------------------------------------- defensa y peligro
/** ¿Está defendida la pieza de `sq`? Cuenta también la defensa en rayos X. */
export function isDefended(c, sq) {
  const p = c.get(sq);
  if (!p) return false;
  if (c.attackers(sq, p.color).length) return true;
  for (const a of c.attackers(sq, other(p.color))) {
    const ap = c.get(a);
    if (!RAYS[ap.type]) continue;
    const b = load(c);
    b.remove(a);
    if (b.attackers(sq, p.color).length) return true;
  }
  return false;
}
export const isHanging = (c, sq) => !isDefended(c, sq);

/** ¿Se puede capturar con ganancia? (suelta o atacada por una pieza de menos valor) */
export function inBadSpot(c, sq) {
  const p = c.get(sq);
  if (!p) return false;
  const att = c.attackers(sq, other(p.color));
  if (!att.length) return false;
  return isHanging(c, sq) || att.some((a) => KV[c.get(a).type] < KV[p.type]);
}

/**
 * Intercambio estático en `sq` empezando por `side`: material que gana `side`
 * si captura ahí y los dos siguen capturando con la pieza más barata (puede
 * pararse cuando le convenga). 0 si no hay nada que capturar.
 */
export function see(pos, sq, side) {
  const b = load(pos);
  const target = b.get(sq);
  if (!target || target.color === side) return 0;
  const gain = [];
  let d = 0, cur = side, val = V[target.type];
  for (;;) {
    const att = b.attackers(sq, cur);
    if (!att.length || d > 30) break;
    let best = null, bv = 1e9;
    for (const s of att) { const v = V[b.get(s).type]; if (v < bv) { bv = v; best = s; } }
    gain[d] = val - (d ? gain[d - 1] : 0);
    val = bv;
    b.remove(best);
    cur = other(cur);
    d++;
  }
  if (!d) return 0;
  while (--d) gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
  return gain[0];
}

/** Piezas de `color` que el rival puede ganar ya (SEE > 0). */
export function hangingPieces(pos, color) {
  const c = load(pos);
  return pieces(c, color).filter((p) => p.type !== 'k').map((p) => ({ ...p, gain: see(c, p.square, other(color)) })).filter((p) => p.gain > 0);
}

// ---------------------------------------------------------------- líneas: clavadas y enfiladas
/**
 * Clavadas y enfiladas de la posición. Cada una: { kind: 'pin'|'skewer', by, front, back, absolute }.
 * pin: la pieza de delante vale menos que la de detrás (o detrás está el rey).
 * skewer: la de delante vale más (o es el rey) y al apartarse cae la de detrás.
 */
export function lineTactics(pos) {
  const c = load(pos);
  const g = {};
  for (const p of pieces(c)) g[p.square] = p;
  const out = [];
  for (const s of Object.values(g)) {
    if (!RAYS[s.type]) continue;
    for (const [df, dr] of RAYS[s.type]) {
      let first = null, ff = fOf(s.square) + df, rr = rOf(s.square) + dr;
      while (inside(ff, rr)) {
        const p = g[sqName(ff, rr)];
        ff += df; rr += dr;
        if (!p) continue;
        if (!first) { if (p.color === s.color) break; first = p; continue; }
        if (p.color !== first.color) break;
        if (p.type === 'k' || KV[first.type] < KV[p.type]) {
          // relativa: solo si la de detrás vale más que la que clava o está suelta
          if (p.type === 'k' || V[p.type] > V[s.type] || !c.attackers(p.square, p.color).length) out.push({ kind: 'pin', by: s, front: first, back: p, absolute: p.type === 'k' });
        } else if (first.type === 'k' || KV[first.type] > KV[p.type]) {
          if (V[p.type] > V[s.type] || !c.attackers(p.square, p.color).filter((x) => x !== first.square).length) out.push({ kind: 'skewer', by: s, front: first, back: p, absolute: first.type === 'k' });
        }
        break;
      }
    }
  }
  return out;
}

/** Clavada absoluta de la pieza de `sq`: casillas por las que aún puede moverse (rey…clavadora) o null. */
export function pinLine(c, sq) {
  const p = c.get(sq);
  if (!p || p.type === 'k') return null;
  const k = kingSq(c, p.color);
  if (!k) return null;
  const btw = between(k, sq);
  if (!btw.length && !isAdjacentLine(k, sq)) return null;
  if (btw.some((s) => c.get(s))) return null;
  // seguir más allá de sq en la dirección rey → sq
  const df = Math.sign(fOf(sq) - fOf(k)), dr = Math.sign(rOf(sq) - rOf(k));
  const diag = df !== 0 && dr !== 0;
  let ff = fOf(sq) + df, rr = rOf(sq) + dr;
  const line = [...btw];
  while (inside(ff, rr)) {
    const s = sqName(ff, rr);
    const q = c.get(s);
    line.push(s);
    if (q) {
      if (q.color !== p.color && (q.type === 'q' || q.type === (diag ? 'b' : 'r'))) return new Set(line);
      return null;
    }
    ff += df; rr += dr;
  }
  return null;
}
function isAdjacentLine(a, b) {
  const df = Math.abs(fOf(a) - fOf(b)), dr = Math.abs(rOf(a) - rOf(b));
  return Math.max(df, dr) === 1;
}

// ---------------------------------------------------------------- más primitivas
/** ¿Está atrapada la pieza de `sq`? (en mala casilla y sin ninguna escapatoria buena) */
export function isTrapped(pos, sq) {
  const c = load(pos);
  const p = c.get(sq);
  if (!p || p.type === 'p' || p.type === 'k') return false;
  const b = load(withTurn(c, p.color));
  if (b.inCheck() || pinLine(b, sq)) return false;
  if (!inBadSpot(b, sq)) return false;
  for (const m of b.moves({ square: sq, verbose: true })) {
    if (m.captured && V[m.captured] >= V[p.type]) return false;
    const a = load(b);
    a.move(m);
    if (!inBadSpot(a, m.to)) return false;
  }
  return true;
}

/** Piezas de `color` sobrecargadas: son la única defensa de dos o más piezas atacadas. */
export function overloaded(pos, color) {
  const c = load(pos);
  const opp = other(color);
  const duty = new Map();
  for (const t of pieces(c, color)) {
    if (t.type === 'k' || !c.attackers(t.square, opp).length || see(c, t.square, opp) > 0) continue;
    for (const d of c.attackers(t.square, color)) {
      const b = load(c);
      b.remove(d);
      if (see(b, t.square, opp) > 0) {
        if (!duty.has(d)) duty.set(d, []);
        duty.get(d).push(t);
      }
    }
  }
  return [...duty].filter(([, ts]) => ts.length >= 2).map(([sq, ts]) => ({ square: sq, piece: c.get(sq), targets: ts }));
}

/** ¿El rey de `color` está en su primera fila sin casilla de escape hacia delante? */
export function backRankWeak(pos, color) {
  const c = load(pos);
  const k = kingSq(c, color);
  if (!k || rOf(k) !== (color === 'w' ? 1 : 8)) return false;
  const fwd = color === 'w' ? 2 : 7, f = fOf(k);
  for (const df of [-1, 0, 1]) {
    if (!inside(f + df, fwd)) continue;
    const s = sqName(f + df, fwd);
    const q = c.get(s);
    if ((!q || q.color !== color) && !c.attackers(s, other(color)).length) return false;
  }
  return true;
}

/** Ataques de la pieza de `sq` sobre piezas rivales: [{square,type,color}]. */
export function attackedPieces(c, sq) {
  const p = c.get(sq);
  if (!p) return [];
  return attacksFrom(c, sq).map((s) => { const q = c.get(s); return q && { ...q, square: s }; }).filter((q) => q && q.color !== p.color);
}

// ---------------------------------------------------------------- anotador
const PAWN_RANK = (to, color) => (color === 'w' ? rOf(to) : 9 - rOf(to)); // fila desde el lado de quien mueve
const isCapture = (P) => !!P.m.captured;

/**
 * Anota una línea. fen: posición inicial; pv: jugadas UCI.
 * pov: bando que «resuelve» (por defecto el que mueve; en un puzzle de Lichess
 * es el contrario, porque la primera jugada es del rival).
 * Devuelve { pov, plies:[{uci,san,m,mine,before,after,tags:[],info:{}}], themes:Set,
 *            mate, mateIn, gain, key (índice de la jugada clave), win (índice donde se gana) }.
 */
export function annotate(fen, pv, { pov = null, maxPlies = 16 } = {}) {
  const c = load(fen);
  pov ||= c.turn();
  const opp = other(pov);
  const plies = [];
  const boards = [load(c)];
  for (const u of pv.slice(0, maxPlies)) {
    const before = c.fen();
    const m = tryMove(c, u);
    if (!m) break;
    plies.push({ i: plies.length, uci: u, san: m.san, m, mine: m.color === pov, before, after: c.fen(), tags: [], info: {} });
    boards.push(load(c));
  }
  const n = plies.length;
  const B = (i) => boards[i]; // antes de la jugada i
  const A = (i) => boards[i + 1]; // después de la jugada i
  const themes = new Set();
  const tag = (i, t, info) => {
    if (i < 0 || !plies[i]) return;
    if (!plies[i].tags.includes(t)) plies[i].tags.push(t);
    if (info && !plies[i].info[t]) plies[i].info[t] = info;
    themes.add(t);
  };
  const mine = plies.filter((P) => P.mine);
  const firstMine = mine[0]?.i ?? 0;
  const laterMine = mine.slice(1);
  const lastMine = mine.at(-1)?.i ?? -1;
  const end = boards[n];
  const mate = end.isCheckmate() && n > 0 && plies[n - 1].mine;
  const mats = boards.map((b) => matDiff(b, pov));
  const init = mats[firstMine] ?? 0; // material antes de tu primera jugada

  for (const P of mine) {
    const i = P.i, m = P.m, a = A(i), b = B(i);
    // jaques
    if (a.inCheck()) {
      const k = kingSq(a, opp);
      const checkers = k ? a.attackers(k, pov) : [];
      tag(i, 'check');
      if (checkers.length >= 2) tag(i, 'doubleCheck');
      if (checkers.length && !checkers.includes(m.to)) { tag(i, 'discoveredCheck'); tag(i, 'discoveredAttack', { slider: checkers.find((x) => x !== m.to), target: k }); }
    }
    if (m.promotion) tag(i, 'promotion');
    if (m.piece === 'p' && (m.promotion || PAWN_RANK(m.to, pov) >= 7)) tag(i, 'advancedPawn');
    if (m.captured) tag(i, 'capture', { piece: m.captured, square: m.to });
    // ataque doble (como en Lichess: no en la última jugada, no con el rey)
    if (m.piece !== 'k' && i < lastMine && !inBadSpot(a, m.to)) {
      const targets = attackedPieces(a, m.to).filter((t) => t.type !== 'p' && (KV[t.type] > KV[m.piece] || (isHanging(a, t.square) && !a.attackers(m.to, opp).includes(t.square))));
      if (targets.length > 1) tag(i, 'fork', { targets });
    }
    // clavadas: la pieza clavada no puede atacar, o no puede escapar
    pinThemes(a, i, tag, pov);
    // sacrificio que se ve en el material: lo marca pinThemes/abajo
  }

  // reglas que miran varias jugadas (índices: k = tu jugada, k+1 rival, k+2 tú)
  for (const P of laterMine) {
    const j = P.i, m = P.m, prev = plies[j - 1], gp = plies[j - 2];
    if (!prev || !gp) continue;
    const captured = B(j).get(m.to);
    // desviación: tu jugada anterior obliga a una pieza a dejar de defender la casilla donde ahora capturas o coronas
    if (captured || m.promotion) {
      const okCap = !captured || KV[captured.type] >= KV[m.piece] || (A(gp.i).inCheck() && isHanging(B(j), m.to));
      const gpCap = B(gp.i).get(gp.m.to);
      if (okCap && (!gpCap || V[gpCap.type] < PT[gp.m.piece]) && m.to !== prev.m.to && m.to !== gp.m.to &&
          (prev.m.to === gp.m.to || A(gp.i).inCheck()) &&
          (attacksFrom(A(gp.i), prev.m.from).includes(m.to) || (m.promotion && m.to[0] === prev.m.from[0] && attacksFrom(A(gp.i), prev.m.from).includes(m.from))) &&
          !attacksFrom(A(prev.i), prev.m.to).includes(m.to)) {
        tag(gp.i, 'deflection', { piece: B(prev.i).get(prev.m.from), from: prev.m.from, square: m.to });
      }
    }
    // eliminar al defensor
    if (A(j).isCheckmate() || (captured && m.piece !== 'k' && V[captured.type] <= V[m.piece] && isHanging(B(j), m.to) && prev.m.to !== m.to)) {
      const defender = B(gp.i).get(gp.m.to);
      if (!A(gp.i).inCheck() && gp.m.to !== m.from && defender && defender.type !== 'k' && defender.color === opp &&
          attacksFrom(B(gp.i), gp.m.to).includes(m.to) && !B(gp.i).inCheck()) {
        tag(gp.i, 'capturingDefender', { piece: defender, square: gp.m.to, target: m.to });
      }
    }
    // jugada intermedia: el rival captura, tú no recapturas enseguida y recapturas después
    if (isCapture(P)) {
      const X = m.to, pprev = plies[j - 3];
      if (pprev && !attacksFrom(A(gp.i), prev.m.from).includes(X) && !A(gp.i).attackers(X, opp).includes(prev.m.from) && gp.m.to !== X &&
          pprev.m.to === X && pprev.m.captured && B(gp.i).moves({ verbose: true }).length >= 0) {
        const legalThen = load(withTurn(A(pprev.i), pov)).moves({ verbose: true }).some((x) => x.from === m.from && x.to === m.to);
        if (legalThen) tag(gp.i, 'intermezzo', { square: X });
      }
    }
    // rayos X: capturas, el rival recaptura y tú recapturas a través de donde estaba su pieza
    if (isCapture(P) && prev.m.to === m.to && prev.m.piece !== 'k' && gp.m.to === m.to && between(m.from, m.to).includes(prev.m.from)) {
      tag(j, 'xRayAttack', { square: m.to });
    }
    // enfilada: capturas con una pieza de largo alcance lo que había detrás de la pieza que se apartó
    if (captured && RAYS[m.piece] && !A(j).isCheckmate() && prev.m.to !== m.to && between(m.from, m.to).includes(prev.m.from) &&
        KV[prev.m.piece] > KV[captured.type] && inBadSpot(B(j), m.to)) {
      tag(gp.i, 'skewer', { front: { type: prev.m.piece, square: prev.m.from }, back: captured, square: m.to });
    }
    // pieza atrapada: capturas una pieza que no tenía escapatoria
    if (captured && captured.type !== 'p') {
      const sq = prev.m.to === m.to ? prev.m.from : m.to;
      if (isTrapped(B(prev.i), sq)) tag(gp.i, 'trappedPiece', { piece: B(prev.i).get(sq), square: sq });
    }
  }
  // descubierta: tu captura pasa por donde estaba tu otra pieza (si el rival recaptura en esa casilla, Lichess deja de buscar)
  for (const P of laterMine) {
    const j = P.i, m = P.m, prev = plies[j - 1], gp = plies[j - 2];
    if (!prev || !gp || !isCapture(P)) continue;
    if (prev.m.to === m.to) break;
    if (between(m.from, m.to).includes(gp.m.from) && m.to !== gp.m.to && m.from !== gp.m.to && !/O-O/.test(gp.san)) {
      tag(gp.i, 'discoveredAttack', { slider: m.from, target: m.to });
      break;
    }
  }
  // atracción: llevas una pieza rival (rey, dama o torre) a una casilla y la atacas allí
  for (let k = 0; k < n - 1; k++) {
    const P = plies[k];
    if (!P.mine) continue;
    const R = plies[k + 1], N = plies[k + 2];
    if (!R || R.m.to !== P.m.to || !N || !['k', 'q', 'r'].includes(R.m.piece)) continue;
    if (A(N.i).attackers(R.m.to, pov).includes(N.m.to)) {
      const N3 = plies[k + 4];
      if (R.m.piece === 'k' || (N3 && N3.m.to === R.m.to)) tag(k, 'attraction', { piece: R.m.piece, square: R.m.to });
    }
  }
  // pieza colgada: tu primera jugada captura una pieza suelta
  const F = plies[firstMine];
  if (F?.mine && F.m.captured && F.m.captured !== 'p') {
    const prevOpp = plies[firstMine - 1];
    if (isHanging(B(F.i), F.m.to)) {
      const recap = prevOpp && prevOpp.m.to === F.m.to && prevOpp.m.captured && V[prevOpp.m.captured] >= V[F.m.captured];
      const holds = !plies[F.i + 2] || mats[F.i + 3] >= mats[F.i + 1];
      if (!recap && holds) tag(F.i, 'hangingPiece', { piece: F.m.captured, square: F.m.to });
    }
  }
  // sacrificio: tras una de tus jugadas (no la primera) vas dos o más puntos por debajo
  for (const P of laterMine) {
    if (mats[P.i + 1] - init <= -2) {
      if (plies.some((x) => !x.mine && x.i > firstMine && x.m.promotion)) break;
      // la jugada sacrificada: la última tuya cuya pieza capturó el rival
      let k = P.i - 2;
      while (k >= 0 && !(plies[k].mine && plies[k + 1] && plies[k + 1].m.to === plies[k].m.to && plies[k + 1].m.captured)) k -= 2;
      tag(k >= 0 ? k : firstMine, 'sacrifice', {});
      break;
    }
  }
  // jugada tranquila: ni jaque, ni captura, ni amenaza directa
  for (const P of mine) {
    if (P.i === n - 1) continue;
    const a = A(P.i), b = B(P.i);
    if (a.inCheck() || b.inCheck() || P.m.captured || P.m.piece === 'k') continue;
    if (attackedPieces(a, P.m.to).length) continue;
    if (P.m.piece === 'p' && (P.m.promotion || PAWN_RANK(P.m.to, pov) >= 6)) continue;
    tag(P.i, 'quietMove');
  }
  // mates
  if (mate) {
    const last = n - 1;
    tag(last, 'mate');
    const mateIn = mine.length;
    themes.add('mateIn' + Math.min(5, mateIn));
    const k = kingSq(end, opp);
    const checkers = k ? end.attackers(k, pov) : [];
    const back = opp === 'w' ? 1 : 8;
    if (k && rOf(k) === back && checkers.some((x) => rOf(x) === back)) {
      const fwd = opp === 'w' ? 2 : 7;
      const front = [-1, 0, 1].map((df) => fOf(k) + df).filter((f) => f >= 0 && f < 8).map((f) => sqName(f, fwd));
      if (front.every((s) => { const q = end.get(s); return q && q.color === opp && !end.attackers(s, pov).length; })) tag(last, 'backRankMate');
    }
    if (checkers.some((x) => end.get(x).type === 'n') && k) {
      const around = KG.map(([df, dr]) => [fOf(k) + df, rOf(k) + dr]).filter(([f, r]) => inside(f, r)).map(([f, r]) => sqName(f, r));
      if (around.every((s) => { const q = end.get(s); return q && q.color === opp; })) tag(last, 'smotheredMate');
    }
  }
  // dónde se gana y cuál es la jugada clave
  let win = -1;
  for (let i = 0; i < n; i++) if (mats[i + 1] - init >= 2 && (!plies[i + 1] || !plies[i + 1].m.captured || plies[i + 1].m.to !== plies[i].m.to)) { win = i; break; }
  const KEY = ['deflection', 'attraction', 'capturingDefender', 'intermezzo', 'sacrifice', 'quietMove', 'discoveredAttack', 'doubleCheck', 'skewer', 'pin', 'fork', 'trappedPiece', 'xRayAttack'];
  let key = firstMine;
  for (const t of KEY) { const P = mine.find((x) => x.tags.includes(t)); if (P) { key = P.i; break; } }
  return { pov, plies, themes, mate, mateIn: mate ? mine.length : null, gain: mats[n] - init, key, win, fen: fenOf(fen) };
}

/** Clavadas (absolutas) de piezas rivales tras tu jugada i, como en el etiquetador de Lichess. */
function pinThemes(a, i, tag, pov) {
  const opp = other(pov);
  for (const p of pieces(a, opp)) {
    if (p.type === 'k') continue;
    const line = pinLine(a, p.square);
    if (!line) continue;
    // la clavada impide atacar: la pieza clavada atacaría algo valioso fuera de la línea
    for (const s of attacksFrom(a, p.square)) {
      const t = a.get(s);
      if (t && t.color === pov && !line.has(s) && (V[t.type] > V[p.type] || isHanging(a, s))) { tag(i, 'pin', { pinned: p, kind: 'attack' }); return; }
    }
    // la clavada impide escapar: la atacas desde la línea de la clavada
    for (const at of a.attackers(p.square, pov)) {
      if (!line.has(at)) continue;
      const ap = a.get(at);
      if (V[p.type] > V[ap.type]) { tag(i, 'pin', { pinned: p, kind: 'escape' }); return; }
      if (isHanging(a, p.square) && !a.attackers(at, opp).includes(p.square)) {
        if (pseudoTargets(a, p.square).some((x) => !line.has(x))) { tag(i, 'pin', { pinned: p, kind: 'escape' }); return; }
      }
    }
  }
}

/** Casillas a las que podría ir la pieza de `sq` sin mirar clavadas ni jaques. */
function pseudoTargets(c, sq) {
  const p = c.get(sq);
  const out = attacksFrom(c, sq).filter((s) => { const q = c.get(s); return p.type === 'p' ? q && q.color !== p.color : !q || q.color !== p.color; });
  if (p.type === 'p') {
    const dr = p.color === 'w' ? 1 : -1, f = fOf(sq), r = rOf(sq);
    if (inside(f, r + dr) && !c.get(sqName(f, r + dr))) out.push(sqName(f, r + dr));
  }
  return out;
}

/** Temas de un puzzle de Lichess (fen antes de la jugada del rival + jugadas). */
export function puzzleThemes(p) {
  const c = load(p.fen);
  return annotate(p.fen, p.moves, { pov: other(c.turn()), maxPlies: 20 });
}
