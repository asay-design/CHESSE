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
      if (c && /pieza|alfil|caballo|torre|dama|rey|peón/i.test(s.text) && !/casilla a la que/i.test(s.text)) {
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
      if (l.test.length < 5) errs.push(`${l.id}: menos de 5 preguntas de examen`);
    }
  }
  return { checked: count, errors: errs };
}
