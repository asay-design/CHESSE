// Preguntas al motor (fase 9): en vez de dar solo la mejor jugada, el profesor
// le pregunta cosas al motor y explica las respuestas con el narrador.
//  · threatOf: ¿qué amenaza esta jugada? (si el rival pasara)
//  · ifAccepts: ¿y si el rival acepta el sacrificio?
//  · temptations: ¿por qué no las capturas y jaques que parecen buenos?
import { Chess, tryMove, uciLineToSan, evalToCp, winPct, materialWord, materialSwing } from './util.js';
import { san as fmtSan, line as fmtLine } from './notation.js';
import { analysisEngine, helperEngine } from './engine.js';
import { load, other, see, withTurn, V } from './tactics.js';
import { narrate, narrateAgainst, moveLabel, motifName } from './combo.js';
import { whyMove } from './teacher.js';

/** ¿La jugada deja la pieza movida donde el rival la gana? (sacrificio) */
export function isSacrifice(fen, uci) {
  const c = new Chess(fen);
  const m = tryMove(c, uci);
  if (!m || c.isCheckmate()) return false;
  const lost = see(c.fen(), m.to, other(m.color));
  return lost >= 2 && V[m.piece] - (m.captured ? V[m.captured] : 0) >= 2;
}

/** ¿Qué amenaza la jugada `uci` en `fen`? Se pregunta al motor qué harías si el rival no respondiera. */
export async function threatOf(fen, uci, { depth = 12 } = {}) {
  const c = new Chess(fen);
  const m = tryMove(c, uci);
  if (!m) return null;
  const label = moveLabel(fen, m.san);
  if (c.isCheckmate()) return { text: `**${label}** es jaque mate.` };
  if (c.inCheck()) {
    const N = narrate(fen, [uci], { maxPlies: 1 });
    return { text: `**${label}** da jaque: el rival tiene que responder a eso antes que a nada${N?.main ? ` (${N.steps[0].text})` : ''}.` };
  }
  // jugada nula: el rival «pasa» y vuelves a mover tú
  const fen2 = new Chess(withTurn(c.fen(), m.color)).fen();
  const eng = await helperEngine();
  const r = await eng.analyse(fen2, { depth });
  const l = r?.lines?.[0];
  if (!l?.pv?.length) return { text: `No pude ver qué amenaza ${label}.` };
  if (l.mate != null && l.mate > 0) {
    return { text: `**${label}** amenaza **mate en ${l.mate}**: ${fmtLine(fen2, uciLineToSan(fen2, l.pv, l.mate * 2 - 1))}. El rival tiene que impedirlo.`, arrow: arrowOf(l.pv[0], 'var(--coral)') };
  }
  const N = narrate(fen2, l.pv, { maxPlies: 7 });
  if (N && N.gain > 0) {
    const what = N.main ? `esto: ${N.summary.replace(/\.$/, '')}` : `**${moveLabel(fen2, uciLineToSan(fen2, [l.pv[0]])[0])}**, que gana ${materialWord(N.gain)}`;
    return { text: `**${label}** amenaza ${what}. Si el rival no hace nada, eso es lo que pasa.`, arrow: arrowOf(l.pv[0], 'var(--coral)') };
  }
  const w = whyMove(fen, [uci]);
  return { text: `**${label}** no amenaza nada concreto: es una jugada de posición${w ? ' que ' + w : ''}.` };
}

/** ¿Y si el rival acepta el sacrificio? Se le obliga a capturar y se mira tu continuación. */
export async function ifAccepts(fen, uci, { depth = 14 } = {}) {
  const c = new Chess(fen);
  const m = tryMove(c, uci);
  if (!m) return null;
  const caps = c.moves({ verbose: true }).filter((x) => x.to === m.to);
  if (!caps.length) return { text: 'El rival no puede capturar esa pieza.' };
  // la captura más natural: con la pieza más barata
  caps.sort((a, b) => V[a.piece] - V[b.piece]);
  const take = caps[0];
  const before = c.fen();
  c.move(take);
  const takeLabel = moveLabel(before, take.san);
  if (c.isGameOver()) return { text: `Si acepta con **${takeLabel}**, la partida termina.` };
  const eng = await helperEngine();
  const r = await eng.analyse(c.fen(), { depth });
  const l = r?.lines?.[0];
  if (!l?.pv?.length) return null;
  const arrow = arrowOf(l.pv[0], 'var(--good)');
  if (l.mate != null && l.mate > 0) {
    return { text: `Si acepta con **${takeLabel}**, das **mate en ${l.mate}**: ${fmtLine(c.fen(), uciLineToSan(c.fen(), l.pv, l.mate * 2 - 1))}.`, arrow };
  }
  const N = narrate(c.fen(), l.pv, { maxPlies: 9 });
  const wp = winPct(evalToCp(l));
  const verdict = wp >= 70 ? 'y ganas' : wp >= 55 ? 'y quedas mejor' : wp >= 45 ? 'y la posición queda igualada' : 'pero no compensa';
  const line = fmtLine(c.fen(), uciLineToSan(c.fen(), l.pv, 6));
  return { text: `Si acepta con **${takeLabel}**: ${line} ${verdict}.${N?.main ? ' ' + N.summary : ''}`, arrow };
}

/**
 * Capturas y jaques que parecen buenos pero no lo son. Devuelve
 * [{ san, label, text, arrow }] (como mucho `max`), ya explicados.
 */
export async function temptations(fen, { skip = [], max = 3, depth = 11 } = {}) {
  const c = new Chess(fen);
  const me = c.turn();
  const eng = await analysisEngine();
  const base = await eng.analyse(fen, { depth });
  const best = base?.lines?.[0];
  if (!best) return [];
  const wBest = winPct(evalToCp(best));
  const cands = c.moves({ verbose: true })
    .filter((m) => (m.captured || m.san.includes('+')) && !skip.includes(m.from + m.to + (m.promotion || '')) && m.from + m.to + (m.promotion || '') !== best.pv[0])
    .sort((a, b) => (b.captured ? V[b.captured] : 0.5) - (a.captured ? V[a.captured] : 0.5))
    .slice(0, 6);
  const out = [];
  for (const m of cands) {
    if (out.length >= max) break;
    const a = new Chess(fen);
    a.move(m);
    if (a.isCheckmate()) continue;
    const r = await eng.analyse(a.fen(), { depth });
    const l = r?.lines?.[0];
    if (!l) continue;
    const loss = wBest - winPct(-evalToCp(l));
    if (loss < 10) continue; // no es mala: no es una trampa
    const label = moveLabel(fen, m.san);
    const lure = m.captured ? `parece ganar ${articled(m.captured)}` : 'da jaque';
    const N = narrateAgainst(a.fen(), l.pv, { maxPlies: 9 });
    let why;
    // material neto desde antes de la captura tentadora (lo que «ganabas» también cuenta)
    const net = materialSwing(fen, [m.from + m.to + (m.promotion || ''), ...l.pv], me, 9);
    const n = Math.min(6, Math.max(2, N?.steps.length || 4));
    const line = fmtLine(a.fen(), uciLineToSan(a.fen(), l.pv, n));
    const motif = N?.main && !['quietMove', 'hangingPiece', 'sacrifice'].includes(N.main) ? ` (${motifName(N.main).toLowerCase()} con **${N.keyLabel}**)` : '';
    if (l.mate != null && l.mate > 0) why = `el rival da mate: ${fmtLine(a.fen(), uciLineToSan(a.fen(), l.pv, l.mate * 2 - 1))}`;
    else if (net <= -1) why = `tras ${line} pierdes ${materialWord(net)}${motif}`;
    else why = `tras ${line} tu posición empeora mucho${motif}`;
    out.push({ san: m.san, label, text: `**${label}** ${lure}, pero ${why}.`, arrow: { from: m.from, to: m.to, color: 'var(--coral)' } });
  }
  return out;
}

const articled = (t) => ({ p: 'un peón', n: 'un caballo', b: 'un alfil', r: 'una torre', q: 'la dama', k: 'el rey' }[t]);
const arrowOf = (u, color) => ({ from: u.slice(0, 2), to: u.slice(2, 4), color });

export { load };
