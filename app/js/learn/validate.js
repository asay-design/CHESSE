// Comprobación automática del contenido del curso (herramienta de desarrollo).
// Uso en la consola del navegador:
//   (await import('./js/learn/validate.js')).validateCourse()
import { Chess, tryMove } from '../util.js';
import { UNITS } from './course.js';

const SQ = /^[a-h][1-8]$/;

export function validateStep(s, where) {
  const errs = [];
  const err = (m) => errs.push(`${where}: ${m}`);
  let c = null;
  if (s.fen) {
    try { c = new Chess(s.fen, { skipValidation: true }); } catch (e) { err('FEN inválida ' + s.fen); return errs; }
  }
  switch (s.type) {
    case 'move': {
      if (!c) { err('move sin fen'); break; }
      const first = new Chess(c.fen(), { skipValidation: true });
      for (const [i, u] of s.moves.entries()) if (!tryMove(c, u)) { err(`jugada ilegal ${u} (#${i})`); break; }
      for (const a of s.alts || []) if (!tryMove(new Chess(first.fen(), { skipValidation: true }), a)) err('alternativa ilegal ' + a);
      for (const L of s.lines || []) {
        const c2 = new Chess(first.fen(), { skipValidation: true });
        for (const u of L) if (!tryMove(c2, u)) { err('línea alternativa ilegal ' + L.join(' ')); break; }
        if (/jaque mate|da mate|\bmate en/i.test(s.text) && !c2.isCheckmate()) err('línea alternativa sin mate ' + L.join(' '));
      }
      if (/jaque mate|da mate|\bmate en/i.test(s.text) && !c.isCheckmate()) err('el texto pide mate y la línea no termina en mate');
      break;
    }
    case 'stars': {
      if (!c) { err('stars sin fen'); break; }
      for (const sq of s.stars) { if (!SQ.test(sq)) err('estrella inválida ' + sq); else if (c.get(sq)) err('estrella sobre una pieza ' + sq); }
      break;
    }
    case 'square':
      if (!s.answer?.length) err('square sin respuesta');
      for (const sq of s.answer || []) if (!SQ.test(sq)) err('casilla inválida ' + sq);
      if (c && /pieza|alfil|caballo|torre|dama|rey|peón/i.test(s.text) && !/casilla|hueco/i.test(s.text)) {
        for (const sq of s.answer) if (!c.get(sq)) err('la respuesta ' + sq + ' está vacía');
      }
      break;
    case 'quiz': {
      if (!(s.answer >= 0 && s.answer < s.options.length)) err('respuesta fuera de rango');
      const ans = s.options[s.answer] || '';
      if (c) {
        if (/^Jaque mate/.test(ans) && !c.isCheckmate()) err('dice mate y no lo es');
        if (/^Ahogado/.test(ans) && !c.isStalemate()) err('dice ahogado y no lo es');
        if (/^Jaque \(/.test(ans) && !(c.inCheck() && !c.isCheckmate())) err('dice jaque y no lo es');
        if (/en jaque\?/.test(s.text) && (ans === 'Sí') !== c.inCheck()) err('jaque: respuesta incorrecta');
        if (/enrocar corto\?/.test(s.text)) {
          const can = c.moves({ verbose: true }).some((m) => m.san === 'O-O');
          if ((ans === 'Sí') !== can) err('enroque: respuesta incorrecta');
        }
      }
      break;
    }
    case 'play':
      if (!c) { err('play sin fen'); break; }
      if (!['mate', 'promote', 'hold'].includes(s.goal)) err('objetivo desconocido ' + s.goal);
      if (c.isGameOver()) err('la posición ya ha terminado');
      break;
    case 'puzzle': if (!s.themes?.length) err('puzzle sin temas'); break;
    case 'info': break;
    default: err('tipo desconocido ' + s.type);
  }
  return errs;
}

export function validateCourse(units = UNITS) {
  const errs = [];
  let count = 0;
  const ids = new Set();
  for (const u of units) {
    for (const l of u.lessons) {
      if (ids.has(l.id)) errs.push('id repetido ' + l.id);
      ids.add(l.id);
      l.steps.forEach((s, i) => { count++; errs.push(...validateStep(s, `${l.id} paso ${i + 1}`)); });
      l.test.forEach((s, i) => { count++; errs.push(...validateStep(s, `${l.id} test ${i + 1}`)); });
      if (l.test.length + Math.min(l.puzzles?.count || 0, 4) < 5) errs.push(`${l.id}: menos de 5 preguntas de examen`);
      for (const s of [...l.steps, ...l.test]) if (s.type === 'move' && s.lines) for (const L of s.lines) if (L.length !== s.moves.length) errs.push(`${l.id}: línea alternativa de distinta longitud`);
    }
  }
  errs.push(...validateTaught(units));
  return { checked: count, errors: errs };
}

const ES = { N: 'C', B: 'A', R: 'T', Q: 'D', K: 'R' };
const esSan = (san) => san.replace(/^[NBRQK]/, (c) => ES[c]).replace(/=([NBRQ])/, (_, c) => '=' + ES[c]);
const MOVE_TOKEN = /(?:\d+(?:\.|…)\s?|…)((?:[CADTR]?[a-h]?[1-8]?x?[a-h][1-8](?:=[CADT])?|O-O(?:-O)?)[+#]?)/g;

/**
 * «Nunca se pregunta lo que no se ha explicado»: las preguntas de repertorio de
 * un examen deben ser posiciones enseñadas en la lección o en una anterior de la
 * unidad, y las jugadas que cita una pregunta tipo test deben haber salido antes.
 */
export function validateTaught(units = UNITS) {
  const errs = [];
  const key = (fen, u) => fen.split(' ').slice(0, 4).join(' ') + '|' + u;
  for (const u of units) {
    const known = new Set();
    let text = '';
    for (const l of u.lessons) {
      for (const st of l.steps) {
        text += ' ' + (st.text || '') + ' ' + (st.success || '') + ' ' + (st.explain || '') + ' ' + (st.options || []).join(' ');
        if (st.type === 'move' && st.fen && st.moves?.[0]) {
          if (st.repertoire) known.add(key(st.fen, st.moves[0]));
          try { const c = new Chess(st.fen, { skipValidation: true }); for (const mv of st.moves) { const m = tryMove(c, mv); if (!m) break; text += ' ' + esSan(m.san); } } catch { /* nada */ }
        }
      }
      l.test.forEach((q, i) => {
        const where = `${l.id} test ${i + 1}`;
        if (q.type === 'move' && q.repertoire && ![q.moves[0], ...(q.alts || [])].some((m) => known.has(key(q.fen, m)))) errs.push(`${where}: pregunta una posición del repertorio que no se ha enseñado`);
        if (q.type === 'quiz') {
          const said = [q.text, q.options?.[q.answer ?? 0] || ''].join(' ');
          for (const [, mv] of said.matchAll(MOVE_TOKEN)) if (!text.includes(mv.replace(/[+#]$/, ''))) errs.push(`${where}: cita ${mv}, que no ha salido en la lección`);
        }
      });
    }
  }
  return errs;
}

/**
 * Comprobación con Stockfish: para cada paso 'move', la primera jugada esperada
 * debe ser la mejor (o casi), y avisa de otras jugadas igual de buenas que no se aceptan.
 */
export async function validateWithEngine(units = UNITS, { depth = 14 } = {}) {
  const { analysisEngine } = await import('../engine.js');
  const { evalToCp } = await import('../util.js');
  const eng = await analysisEngine();
  const out = [];
  for (const u of units) for (const l of u.lessons) for (const [kind, list] of [['paso', l.steps], ['test', l.test]]) {
    for (const [i, s] of list.entries()) {
      if (s.type === 'play') {
        const res = await eng.analyse(s.fen, { depth: 22 });
        const ln = res?.lines[0];
        const where = `${l.id} ${kind} ${i + 1}`;
        if (!ln) { out.push(`${where}: sin análisis`); continue; }
        if (s.goal === 'hold') { if (ln.mate != null ? ln.mate > 0 || ln.mate < 0 : Math.abs(ln.cp) > 120) out.push(`${where}: la posición no es de tablas (${ln.mate != null ? 'M' + ln.mate : ln.cp})`); continue; }
        if (ln.mate != null ? ln.mate <= 0 : ln.cp < 400) out.push(`${where}: la posición no está ganada (${ln.mate != null ? 'M' + ln.mate : ln.cp})`);
        if (s.goal === 'mate' && ln.mate != null && s.maxMoves && ln.mate > s.maxMoves - 2) out.push(`${where}: mate en ${ln.mate} y solo se permiten ${s.maxMoves} jugadas`);
        continue;
      }
      if (s.type !== 'move' || s.accept === 'engine' || s.demo || s.repertoire) continue;
      if (u.id === 'piezas' || u.id === 'reglas') continue; // ejercicios de reglas, no de calidad
      const where = `${l.id} ${kind} ${i + 1}`;
      const c = new Chess(s.fen, { skipValidation: true });
      if (!c.board().flat().some((p) => p && p.type === 'k')) continue; // sin reyes: ejercicio de movimiento
      const res = await eng.analyse(s.fen, { depth, multipv: 4 });
      if (!res?.lines.length) { out.push(`${where}: sin análisis`); continue; }
      const accepted = new Set([s.moves[0], ...(s.alts || []), ...(s.lines || []).map((L) => L[0])]);
      const score = (ln) => evalToCp(ln);
      const best = score(res.lines[0]);
      const mine = res.lines.find((ln) => accepted.has(ln.pv[0]));
      if (!mine) out.push(`${where}: la solución ${s.moves[0]} no está entre las 4 mejores (mejor: ${res.lines[0].pv[0]} ${best})`);
      else if (best - score(mine) > 60) out.push(`${where}: ${mine.pv[0]} es peor que ${res.lines[0].pv[0]} (${score(mine)} vs ${best})`);
      for (const ln of res.lines) {
        if (accepted.has(ln.pv[0])) continue;
        const after = new Chess(s.fen, { skipValidation: true });
        tryMove(after, ln.pv[0]);
        if (s.mateOk !== false && after.isCheckmate()) continue; // los mates siempre se aceptan
        if (/en una jugada|^Da (jaque )?mate/i.test(s.text)) continue; // piden mate inmediato
        if (mine && score(ln) >= score(mine) - 30 && score(mine) > 150) out.push(`${where}: ${ln.pv[0]} (${score(ln)}) también es buena y no se acepta`);
      }
    }
  }
  return out;
}
