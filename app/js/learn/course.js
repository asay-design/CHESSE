// Registro del curso: unidades en orden. Cada unidad:
// { id, title, desc, icon, lessons:[{id,title,desc,steps,test}], examSize, examPass,
//   examExtra?: async (n) => [preguntas extra (p. ej. puzzles)] }
import { PIEZAS, REGLAS } from './content/fundamentos.js';

export const UNITS = [PIEZAS, REGLAS];

export function allLessons() {
  return UNITS.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u })));
}

export function findLesson(id) { return allLessons().find((l) => l.id === id) || null; }
export function findUnit(id) { return UNITS.find((u) => u.id === id) || null; }

export function shuffle(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Desbloqueos: unidad abierta si la anterior está superada; lección si la anterior está aprobada. */
export function computeStatus(state) {
  const out = { units: {}, lessons: {}, next: null, total: 0, done: 0 };
  let unitOpen = true;
  for (const u of UNITS) {
    const us = state.units[u.id] || {};
    let prevPassed = true;
    let passedCount = 0;
    for (const l of u.lessons) {
      const ls = state.lessons[l.id] || {};
      const passed = !!ls.passedAt;
      const open = unitOpen && prevPassed;
      out.lessons[l.id] = { open, passed, stars: ls.stars || 0, review: ls.review, testedOut: ls.testedOut };
      if (open && !passed && !out.next) out.next = { kind: 'lesson', id: l.id, title: l.title };
      if (passed) passedCount++;
      prevPassed = passed;
      out.total++;
      if (passed) out.done++;
    }
    const examOpen = unitOpen && passedCount === u.lessons.length;
    out.units[u.id] = { open: unitOpen, passed: !!us.passed, examOpen, examBest: us.examBest || 0, progress: passedCount / u.lessons.length, testedOut: us.testedOut };
    if (examOpen && !us.passed && !out.next) out.next = { kind: 'exam', id: u.id, title: `Examen: ${u.title}` };
    unitOpen = unitOpen && !!us.passed;
  }
  return out;
}
