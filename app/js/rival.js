// Leer al rival (fase 10): sus puntos débiles, qué quiere hacer él y cómo
// impedirlo (profilaxis). Las debilidades salen de reglas sobre la posición;
// el plan del rival, del motor (qué jugaría si le tocara) explicado con la
// evaluación desglosada y el narrador.
import { Chess, tryMove, uciLineToSan, evalToCp, winPct } from './util.js';
import { line as fmtLine } from './notation.js';
import { helperEngine, analysisEngine } from './engine.js';
import { load, other, pieces, isHanging, see, withTurn, backRankWeak, overloaded, attacksFrom, V } from './tactics.js';
import { evalTerms, holes, explainDiff, settle, pieceName } from './evalterms.js';
import { narrate, moveLabel } from './combo.js';
import { whyMove } from './teacher.js';

const PNAME = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };

/** Puntos débiles del bando `them` (frases cortas con la casilla). Sin motor. */
export function weaknesses(pos, them) {
  const c = load(pos);
  const me = other(them);
  const E = evalTerms(c);
  const D = E.detail[them];
  const out = [];
  // piezas sueltas
  // piezas sueltas que importan: atacadas ya, o fuera de su fila inicial
  const home = them === 'w' ? '1' : '8';
  for (const p of pieces(c, them)) {
    if (p.type === 'p' || p.type === 'k' || !isHanging(c, p.square)) continue;
    const attacked = c.attackers(p.square, me).length > 0;
    if (!attacked && p.square[1] === home) continue;
    const fem = p.type === 'r' || p.type === 'q';
    out.push({ kind: 'loose', square: p.square, text: `${cap(pieceName(p))} está sin defender${attacked ? ' y ya la atacas' : ''}: un ataque doble ${fem ? 'la' : 'lo'} puede ganar.`.replace('ya la atacas', fem ? 'ya la atacas' : 'ya lo atacas') });
  }
  for (const o of overloaded(c, them)) out.push({ kind: 'overloaded', square: o.square, text: `${cap(pieceName({ ...o.piece, square: o.square }))} está sobrecargad${o.piece.type === 'r' || o.piece.type === 'q' ? 'a' : 'o'}: defiende a la vez ${o.targets.map((t) => t.square).join(' y ')}.` });
  // rey
  const K = D.king;
  const full = +c.fen().split(' ')[5] || 1;
  const kSq = pieces(c, them).find((p) => p.type === 'k')?.square || '';
  if (backRankWeak(c, them) && (full >= 15 || !'de'.includes(kSq[0])) && pieces(c, me).some((p) => p.type === 'r' || p.type === 'q')) out.push({ kind: 'backrank', text: 'Su rey no tiene casilla de escape: cuidado él con los jaques en la primera fila (y tú, atento al mate del pasillo).' });
  else if (K.attackers >= 2 || (K.openFiles.length && K.shield <= 1)) out.push({ kind: 'king', text: `Su rey está expuesto${K.openFiles.length ? ` (columna ${K.openFiles.join(', ')} sin peones suyos)` : ''}${K.attackers ? `; ya tienes ${K.attackers} ${K.attackers === 1 ? 'pieza' : 'piezas'} apuntando` : ''}.` });
  // peones
  const P = D.pawns;
  for (const sq of P.isolated.slice(0, 2)) out.push({ kind: 'isolated', square: sq, text: `Peón aislado en ${sq}: bloquéalo con una pieza delante y atácalo con varias.` });
  for (const sq of P.backward.slice(0, 1)) out.push({ kind: 'backward', square: sq, text: `Peón retrasado en ${sq}: no puede avanzar sin perderse; la casilla de delante es tuya.` });
  for (const f of P.doubled.slice(0, 1)) out.push({ kind: 'doubled', text: `Peones doblados en la columna ${f}: se defienden mal entre sí.` });
  // casillas débiles (huecos) en su campo donde tú puedes apoyar una pieza
  const myPawnAtt = new Set();
  for (const p of pieces(c, me)) if (p.type === 'p') for (const s of attacksFrom(c, p.square)) myPawnAtt.add(s);
  const strong = holes(c, them).filter((s) => myPawnAtt.has(s) && !(c.get(s)?.color === them && c.get(s).type === 'p'));
  if (strong.length) out.push({ kind: 'hole', square: strong[0], text: `Casilla débil en ${strong[0]}: ningún peón suyo puede vigilarla y tú la apoyas con un peón. Buen sitio para un caballo.` });
  // alfil malo
  const bs = pieces(c, them).filter((p) => p.type === 'b');
  if (bs.length === 1) {
    const light = (sq) => ('abcdefgh'.indexOf(sq[0]) + +sq[1]) % 2 === 1;
    const same = pieces(c, them).filter((p) => p.type === 'p' && light(p.square) === light(bs[0].square)).length;
    if (same >= 4) out.push({ kind: 'badBishop', square: bs[0].square, text: `Su alfil de ${bs[0].square} es malo: sus peones están en casillas de su color. Cambiar tus piezas por las suyas, salvo por ese alfil.` });
  }
  return out;
}

/**
 * Plan del rival: qué jugaría si le tocara (o lo que va a jugar, si le toca),
 * descrito con palabras, y una jugada tuya que lo impide (profilaxis).
 * pos: posición; me: tu bando. Devuelve { text, move, line, prophylaxis? } o null.
 */
export async function rivalPlan(pos, me, { depth = 12 } = {}) {
  const them = other(me);
  const c = new Chess(load(pos).fen());
  const theirTurn = c.turn() === them;
  const fenThem = theirTurn ? c.fen() : (c.inCheck() ? null : new Chess(withTurn(c.fen(), them)).fen());
  if (!fenThem) return null;
  const eng = await helperEngine();
  const r = await eng.analyse(fenThem, { depth });
  const l = r?.lines?.[0];
  if (!l?.pv?.length) return null;
  const pv = l.pv;
  const t = new Chess(fenThem);
  const m = tryMove(t, pv[0]);
  const label = moveLabel(fenThem, m.san);
  const lead = theirTurn ? 'El rival va a jugar' : 'Si le tocara, el rival jugaría';
  let text;
  // ¿amenaza táctica?
  const N = narrate(fenThem, pv, { maxPlies: 7, them: true });
  if (l.mate != null && l.mate > 0) text = `${lead} **${label}** buscando mate: ${fmtLine(fenThem, uciLineToSan(fenThem, pv, l.mate * 2 - 1))}.`;
  else if (N && (N.gain > 0) && N.main && N.main !== 'quietMove') text = `${lead} **${label}**: ${N.summary}`;
  else {
    // plan de posición: qué mejora en su evaluación desglosada
    const after = settle(fenThem, pv, 4);
    const why = explainDiff(after, fenThem, them, { min: 0.1, ref: 'ahora' })[0];
    const kind = planKind(fenThem, m, them);
    text = `${lead} **${label}**${kind ? ': ' + kind : ''}${why ? `${kind ? ';' : ':'} con esto ${toThird(why.text)}` : ''}. Idea: ${fmtLine(fenThem, uciLineToSan(fenThem, pv, 4))}.`;
  }
  const out = { text, move: pv[0], arrow: { from: m.from, to: m.to, color: 'var(--coral)' } };
  // profilaxis: tu mejor jugada, si además le quita esa idea
  if (!theirTurn) {
    const eng2 = await analysisEngine();
    const rb = await eng2.analyse(c.fen(), { depth });
    const best = rb?.lines?.[0]?.pv?.[0];
    if (best) {
      const a = new Chess(c.fen());
      const bm = tryMove(a, best);
      const stops = (() => {
        const x = new Chess(a.fen());
        const xm = tryMove(x, pv[0]);
        if (!xm) return 'ya no es posible';
        if (see(x.fen(), xm.to, me) > 0) return 'ahora perdería material';
        return null;
      })();
      if (stops) out.prophylaxis = { move: best, text: `**Profilaxis:** ${moveLabel(c.fen(), bm.san)}${(() => { const w = whyMove(c.fen(), [best]); return w ? ' ' + w : ''; })()}, y su ${label} ${stops}.` };
    }
  }
  return out;
}

/** Tipo de idea de una jugada del rival: ruptura de peón, salto a una casilla fuerte, torre a la columna abierta… */
function planKind(fen, m, col) {
  const c = new Chess(fen);
  c.move(m);
  if (m.piece === 'p') {
    const hits = attacksFrom(c, m.to).map((s) => c.get(s)).filter((p) => p && p.type === 'p' && p.color !== col);
    if (hits.length) return `ruptura de peón contra tu peón de ${attacksFrom(c, m.to).find((s) => c.get(s)?.type === 'p' && c.get(s).color !== col)}`;
    return 'gana espacio con el peón';
  }
  if (m.piece === 'r') {
    const f = m.to[0];
    if (!pieces(c, col).some((p) => p.type === 'p' && p.square[0] === f)) return `torre a la columna ${f}`;
  }
  if ((m.piece === 'n' || m.piece === 'b') && holes(c, other(col)).includes(m.to)) return `lleva ${m.piece === 'n' ? 'el caballo' : 'el alfil'} a ${m.to}, una casilla débil tuya`;
  if (/O-O/.test(m.san)) return 'pone su rey a salvo';
  const w = whyMove(fen, [m.from + m.to + (m.promotion || '')]);
  return w || '';
}

const toThird = (t) => t.replace(/\btus\b/g, 'sus').replace(/\btu\b/g, 'su').replace(/\bconseguías\b/, 'consigue').replace(/\bganabas\b/, 'gana').replace(/\bevitabas\b/, 'evita')
  .replace(/\bquedaba(n?)\b/g, 'queda$1').replace(/\bdesarrollabas\b/, 'desarrolla').replace(/\bconservabas\b/, 'conserva').replace(/\bquitabas\b/, 'quita')
  .replace(/el rey rival/g, 'tu rey').replace(/al rival/g, 'a ti').replace(/las piezas rivales/g, 'tus piezas');

const cap = (s) => s[0].toUpperCase() + s.slice(1);
export { winPct, evalToCp, V };
