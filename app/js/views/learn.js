// Aprender: mapa de unidades, lecciones con mini-examen, examen de unidad,
// repasos espaciados y prueba de nivel.
import { h } from '../util.js';
import { icon } from '../icons.js';
import { StepPlayer, rich } from '../learn/player.js';
import { UNITS, findLesson, findUnit, computeStatus, shuffle, puzzleQuestions, resolveSteps } from '../learn/course.js';
import { themeName } from '../themes.js';
import { REPERTOIRE } from '../learn/content/aperturas.js';
import { dueLines, playChapter } from './openings.js';
import { dailyGoalCard } from './progress.js';
import { personalPlan } from '../learn/plan.js';
import { checkBadges, toastBadges } from '../learn/badges.js';
import { goalStreak, addActivity } from '../learn/progress.js';
import {
  getLearn, recordLesson, recordExam, recordReview, dueLessonReviews, testOutUnit, setPlacementDone, awardBadge,
} from '../learn/progress.js';

const LESSON_QUESTIONS = 5;

function starsEl(n, size = '') {
  return h('span', { class: 'stars ' + size }, ...[0, 1, 2].map((i) => icon('star', i < n ? 'on' : '')));
}

// ---------------------------------------------------------------- mapa
export async function viewLearn(root) {
  const st = await getLearn();
  const S = computeStatus(st);
  const due = await dueLessonReviews();
  const dueRep = await dueLines();
  const pct = Math.round((100 * S.done) / Math.max(1, S.total));
  checkBadges().then(toastBadges);
  const fresh = S.done === 0 && !st.placementDone;

  const head = h('div', { class: 'card learn-head' },
    h('div', { class: 'lh-top' },
      h('div', {}, h('div', { class: 'muted small' }, 'Tu progreso'), h('div', { class: 'big' }, `${pct}%`),
        h('div', { class: 'muted small' }, `${S.done} de ${S.total} lecciones · ${st.xp} XP`)),
      h('div', { class: 'lh-actions' },
        S.next ? h('a', { class: 'button primary', href: S.next.kind === 'lesson' ? `#/learn/lesson/${S.next.id}` : `#/learn/exam/${S.next.id}` },
          icon('next'), S.done ? 'Continuar' : 'Empezar', h('span', { class: 'small' }, ' · ' + S.next.title)) : h('span', { class: 'hl' }, icon('trophy'), ' ¡Curso completado!'),
        due.length ? h('a', { class: 'button', href: '#/learn/review' }, icon('repeat'), 'Repasar', h('b', { class: 'pill' }, due.length)) : '',
        h('a', { class: 'button', href: '#/openings' }, icon('book'), 'Repertorio', dueRep.length ? h('b', { class: 'pill' }, dueRep.length) : ''),
      )),
    h('div', { class: 'progress' }, h('div', { class: 'bar', style: { width: pct + '%' } })),
    fresh ? h('p', { class: 'small' }, '¿Ya sabes algo de ajedrez? ', h('a', { href: '#/learn/placement' }, 'Haz la prueba de nivel'), ' y sáltate lo que ya dominas.')
      : h('p', { class: 'small muted' }, h('a', { href: '#/learn/placement' }, 'Repetir la prueba de nivel'), ' · las unidades convalidadas se pueden repasar cuando quieras.'),
  );
  const goal = h('a', { class: 'card goal-link', href: '#/progress', title: 'Mi progreso' }, dailyGoalCard(st, goalStreak(st), true),
    h('div', { class: 'muted small goal-more' }, 'Ver mi progreso, medallas y minijuego', icon('next')));

  const units = UNITS.flatMap((u, ui) => {
    const us = S.units[u.id];
    const nodes = u.lessons.map((l, li) => {
      const ls = S.lessons[l.id];
      const isNext = S.next?.kind === 'lesson' && S.next.id === l.id;
      const cls = 'lnode' + (ls.passed ? ' done' : '') + (ls.open ? '' : ' locked') + (isNext ? ' next' : '') + (ls.review?.weak ? ' weak' : '');
      const inner = [
        h('span', { class: 'lcircle' }, ls.passed ? icon('check') : ls.open ? String(li + 1) : icon('lock')),
        h('span', { class: 'ltext' }, h('strong', {}, l.title), h('span', { class: 'muted small' }, ls.review?.weak ? 'Toca repasar' : ls.testedOut ? 'Convalidada · puedes hacerla cuando quieras' : l.desc)),
        ls.passed ? starsEl(ls.stars) : '',
      ];
      return ls.open ? h('a', { class: cls, href: `#/learn/lesson/${l.id}` }, ...inner) : h('div', { class: cls }, ...inner);
    });
    const examCls = 'lnode exam' + (us.passed ? ' done' : '') + (us.examOpen ? '' : ' locked') + (S.next?.kind === 'exam' && S.next.id === u.id ? ' next' : '');
    const examInner = [
      h('span', { class: 'lcircle' }, icon(us.passed ? 'trophy' : us.examOpen ? 'target' : 'lock')),
      h('span', { class: 'ltext' }, h('strong', {}, 'Examen de la unidad'),
        h('span', { class: 'muted small' }, us.testedOut ? 'Superada en la prueba de nivel' : `${u.examSize} preguntas · apruebas con ${u.examPass}` + (us.examBest ? ` · mejor: ${Math.round(us.examBest * 100)}%` : ''))),
    ];
    nodes.push(us.examOpen ? h('a', { class: examCls, href: `#/learn/exam/${u.id}` }, ...examInner) : h('div', { class: examCls }, ...examInner));
    const card = h('div', { class: 'card unit' + (us.open ? '' : ' locked') },
      h('div', { class: 'unit-head' },
        h('span', { class: 'unit-ic' }, icon(us.open ? u.icon : 'lock')),
        h('div', { class: 'grow' }, h('div', { class: 'muted small' }, `Unidad ${ui + 1}`), h('h3', {}, u.title), h('div', { class: 'muted small' }, u.desc)),
        us.passed ? h('span', { class: 'hl' }, icon('trophy')) : h('span', { class: 'muted small' }, `${Math.round(us.progress * 100)}%`)),
      h('div', { class: 'meter' }, h('span', { style: { width: Math.round(us.progress * 100) + '%' } })),
      u.trainer && us.open ? h('div', { class: 'actions' },
        h('a', { class: 'button', href: '#/openings' }, icon('book'), 'Entrenador de repertorio'),
        u.rep ? h('a', { class: 'button', href: `#/openings/tree/${u.rep}`, title: 'Todas las líneas del curso como un árbol de ramas' }, icon('tree'), 'Árbol de la apertura') : '') : '',
      h('div', { class: 'lnodes' }, ...nodes));
    return u.band ? [h('h3', { class: 'band' }, u.band), card] : [card];
  });

  const plan = await personalPlan();
  const planCard = h('div', { class: 'card plan' },
    h('h3', {}, icon('cap'), 'Tu plan según tus partidas'),
    plan.items.length
      ? h('div', {}, h('p', { class: 'muted small' }, `Según tus últimas ${plan.games} ${plan.games === 1 ? 'partida analizada' : 'partidas analizadas'}:`),
        ...plan.items.map((it) => h('a', { class: 'lnode', href: `#/learn/lesson/${it.lesson}` },
          h('span', { class: 'lcircle' }, icon('target')),
          h('span', { class: 'ltext' }, h('strong', {}, it.title), h('span', { class: 'muted small' }, 'Porque ' + it.why)),
          icon('next'))))
      : h('p', { class: 'muted small' }, plan.games ? 'En tus partidas analizadas no hay errores repetidos. ¡Sigue así!' : 'Juega y analiza partidas: el profesor buscará tus errores más repetidos y te recomendará aquí las lecciones que más necesitas.',
        ' ', h('a', { href: '#/play' }, 'Jugar')));
  root.replaceChildren(h('div', { class: 'learn' }, head, goal, planCard, ...units));
}

// ---------------------------------------------------------------- sesión
/**
 * Ejecuta pasos de enseñanza (sin nota) y preguntas (con nota).
 * Devuelve { score, total, results:[{q, points}] } o null si se abandona.
 */
function session(root, { title, teach = [], questions = [], intro, onExit }) {
  const bar = h('div', { class: 'bar' });
  const counter = h('span', { class: 'muted small' });
  const boardCol = h('div', { class: 'board-col' });
  const panel = h('div', { class: 'lesson-panel card' });
  root.replaceChildren(h('div', { class: 'session' },
    h('div', { class: 'session-head' },
      h('a', { class: 'button', href: '#/learn', title: 'Salir' }, icon('x')),
      h('div', { class: 'grow' }, h('div', { class: 'stitle' }, title), h('div', { class: 'progress' }, bar)),
      counter),
    h('div', { class: 'layout' }, boardCol, h('div', { class: 'side-col' }, panel))));
  const player = new StepPlayer(boardCol, panel);
  onExit?.(() => player.destroy());
  const total = teach.length + questions.length;
  let done = 0;
  const tick = (label) => { bar.style.width = (100 * done) / Math.max(1, total) + '%'; counter.textContent = label || ''; };

  return (async () => {
    tick();
    for (const s of teach) {
      await player.play(s, { graded: false });
      done++; tick();
    }
    if (!questions.length) return { score: 0, total: 0, results: [] };
    // pantalla de inicio del examen
    boardCol.hidden = true;
    await new Promise((res) => {
      panel.replaceChildren(
        h('div', { class: 'coach-title' }, icon('target'), intro?.title || 'Mini-examen'),
        h('p', { html: rich(intro?.text || `${questions.length} preguntas. Si aciertas a la primera sumas 1 punto; al segundo intento, medio.`) }),
        h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: res }, 'Empezar', icon('next'))));
    });
    let score = 0;
    const results = [];
    for (let i = 0; i < questions.length; i++) {
      tick(`Pregunta ${i + 1} de ${questions.length}`);
      const r = await player.play(questions[i], { graded: true });
      score += r.points;
      results.push({ q: questions[i], points: r.points });
      done++; tick(`Pregunta ${i + 1} de ${questions.length}`);
    }
    return { score, total: questions.length, results };
  })();
}

function resultCard(root, { title, stars, score, total, passed, lines = [], buttons = [] }) {
  root.replaceChildren(h('div', { class: 'card result-card' + (passed ? ' pass' : ' fail') },
    h('div', { class: 'rc-icon' }, icon(passed ? 'trophy' : 'repeat')),
    h('h2', {}, title),
    stars != null ? starsEl(stars, 'big') : '',
    total ? h('div', { class: 'big' }, `${fmt(score)} / ${total}`) : '',
    ...lines.map((l) => (typeof l === 'string' ? h('p', { html: rich(l) }) : l)),
    h('div', { class: 'actions center' }, ...buttons)));
}

const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','));

// ---------------------------------------------------------------- lección
export async function viewLesson(root, id) {
  const lesson = findLesson(id);
  if (!lesson) { location.hash = '#/learn'; return; }
  let cleanup = null;
  const nP = lesson.puzzles ? Math.min(lesson.puzzles.count, LESSON_QUESTIONS - 1) : 0;
  const puz = nP ? await puzzleQuestions({ ...lesson.puzzles, count: nP }) : [];
  const qs = shuffle([...(await resolveSteps(shuffle(lesson.test).slice(0, LESSON_QUESTIONS - puz.length))), ...puz]);
  const teach = await resolveSteps(lesson.steps);
  session(root, {
    title: `${lesson.unit.title} · ${lesson.title}`,
    teach,
    questions: qs,
    intro: { title: 'Mini-examen de la lección', text: `${qs.length} preguntas. Necesitas un **70 %** para aprobar y desbloquear la siguiente lección.\n\n3 estrellas: todo bien a la primera · 2 estrellas: 80 % · 1 estrella: 70 %.` },
    onExit: (fn) => { cleanup = fn; },
  }).then(async (r) => {
    if (!r || !root.isConnected) return;
    const rec = await recordLesson(id, r.score, r.total);
    checkBadges().then(toastBadges);
    const after = computeStatus(await getLearn());
    const nxt = after.next;
    const buttons = [];
    if (rec.stars > 0 && nxt) buttons.push(h('a', { class: 'button primary', href: nxt.kind === 'lesson' ? `#/learn/lesson/${nxt.id}` : `#/learn/exam/${nxt.id}` }, nxt.kind === 'exam' ? 'Ir al examen' : 'Siguiente lección', icon('next')));
    buttons.push(h('button', { class: rec.stars > 0 ? '' : 'primary', onclick: () => viewLesson(root, id) }, icon('repeat'), 'Repetir'));
    if (id.startsWith('curso-')) {
      // lecciones del curso de aperturas: practicar el capítulo
      const ch = id.slice(6);
      buttons.push(h('button', { onclick: () => playChapter(ch), title: 'Partida completa: el bot juega las líneas de este capítulo' }, icon('pawn'), 'Jugar el capítulo contra el bot'));
      if (!Object.values(REPERTOIRE).find((r) => r.chapters.some((c) => c.id === ch))?.noPuzzles) buttons.push(h('a', { class: 'button', href: `#/puzzles/play?mode=opening&op=${ch}`, title: 'Tácticas de partidas reales de este capítulo' }, icon('puzzle'), 'Puzzles de esta apertura'));
      buttons.push(h('a', { class: 'button', href: '#/openings' }, icon('book'), 'Entrenar las líneas'));
    }
    if (lesson.practiceTheme) buttons.push(h('a', { class: 'button', href: `#/puzzles/play?mode=theme&theme=${lesson.practiceTheme}` }, icon('puzzle'), `Puzzles de ${themeName(lesson.practiceTheme)}`));
    buttons.push(h('a', { class: 'button', href: '#/learn' }, 'Mapa'));
    resultCard(root, {
      title: rec.stars > 0 ? '¡Lección superada!' : 'Casi…', stars: rec.stars, score: r.score, total: r.total, passed: rec.stars > 0,
      lines: [rec.stars > 0 ? `+${rec.xp} XP. Repasaremos esta lección dentro de 3 días para que no se olvide.` : 'Necesitas un 70 % para aprobar. Repite la lección: las preguntas cambian.'],
      buttons,
    });
  });
  return () => cleanup?.();
}

// ---------------------------------------------------------------- examen de unidad
export async function viewExam(root, unitId) {
  const unit = findUnit(unitId);
  if (!unit) { location.hash = '#/learn'; return; }
  const S = computeStatus(await getLearn());
  if (!S.units[unitId]?.examOpen) { location.hash = '#/learn'; return; }
  let cleanup = null;
  const bank = unit.lessons.flatMap((l) => l.test.map((q) => ({ ...q, _lesson: l.id })));
  let qs = await resolveSteps(shuffle(bank).slice(0, unit.examSize));
  if (unit.examPuzzles) {
    const extra = await puzzleQuestions(unit.examPuzzles);
    qs = shuffle([...qs.slice(0, unit.examSize - extra.length), ...extra]);
  }
  session(root, {
    title: `Examen · ${unit.title}`,
    questions: qs,
    intro: { title: 'Examen de la unidad', text: `${qs.length} preguntas de todas las lecciones de la unidad. Apruebas con **${unit.examPass}**.` },
    onExit: (fn) => { cleanup = fn; },
  }).then(async (r) => {
    if (!r || !root.isConnected) return;
    const rec = await recordExam(unitId, r.score, r.total, unit.examPass);
    checkBadges().then(toastBadges);
    let badge = false;
    if (rec.passed) badge = await awardBadge('unidad-' + unitId);
    const weak = [...new Set(r.results.filter((x) => x.points < 1 && x.q._lesson).map((x) => x.q._lesson))].map((l) => findLesson(l)?.title).filter(Boolean);
    const S2 = computeStatus(await getLearn());
    resultCard(root, {
      title: rec.passed ? `¡Unidad "${unit.title}" superada!` : 'Todavía no', score: r.score, total: r.total, passed: rec.passed,
      lines: [
        rec.passed ? `+${rec.xp} XP${badge ? ' · nueva medalla' : ''}.` : `Necesitas ${unit.examPass} de ${r.total}.`,
        weak.length ? `Fallaste preguntas de: **${weak.join(', ')}**. Repasa esas lecciones.` : '',
      ].filter(Boolean),
      buttons: [
        rec.passed && S2.next ? h('a', { class: 'button primary', href: S2.next.kind === 'lesson' ? `#/learn/lesson/${S2.next.id}` : `#/learn/exam/${S2.next.id}` }, 'Seguir', icon('next')) : '',
        !rec.passed ? h('button', { class: 'primary', onclick: () => viewExam(root, unitId) }, icon('repeat'), 'Repetir examen') : '',
        h('a', { class: 'button', href: '#/learn' }, 'Mapa'),
      ].filter(Boolean),
    });
  });
  return () => cleanup?.();
}

// ---------------------------------------------------------------- repasos
export async function viewReview(root) {
  const due = (await dueLessonReviews()).slice(0, 4);
  if (!due.length) {
    resultCard(root, { title: 'Nada que repasar hoy', passed: true, lines: ['Las lecciones aprobadas vuelven a los 3, 7 y 30 días.'], buttons: [h('a', { class: 'button primary', href: '#/learn' }, 'Mapa')] });
    return;
  }
  let cleanup = null;
  const qs = await resolveSteps(due.flatMap((id) => shuffle(findLesson(id)?.test || []).slice(0, 3).map((q) => ({ ...q, _lesson: id }))));
  session(root, {
    title: 'Repaso',
    questions: shuffle(qs),
    intro: { title: 'Repaso espaciado', text: `Preguntas de: **${due.map((d) => findLesson(d)?.title).join(', ')}**.\n\nSi aciertas al menos 2 de 3 de una lección, vuelve más adelante; si no, mañana.` },
    onExit: (fn) => { cleanup = fn; },
  }).then(async (r) => {
    if (!r || !root.isConnected) return;
    const lines = [];
    for (const id of due) {
      const pts = r.results.filter((x) => x.q._lesson === id).reduce((a, x) => a + x.points, 0);
      const n = r.results.filter((x) => x.q._lesson === id).length;
      const ok = pts >= Math.min(2, n);
      await recordReview(id, ok);
      lines.push(`${ok ? '✔' : '✖'} **${findLesson(id).title}**: ${fmt(pts)}/${n}${ok ? '' : ' · mañana otra vez'}`);
    }
    await addActivity('lessons', 10);
    resultCard(root, { title: 'Repaso terminado', score: r.score, total: r.total, passed: true, lines, buttons: [h('a', { class: 'button primary', href: '#/learn' }, 'Mapa')] });
  });
  return () => cleanup?.();
}

// ---------------------------------------------------------------- prueba de nivel
export async function viewPlacement(root) {
  let cleanup = null;
  let alive = true;
  const skipped = [];
  (async () => {
    for (const unit of UNITS) {
      if (unit.noPlacement) continue;
      const own = shuffle(unit.lessons.flatMap((l) => l.test.filter((q) => q.type !== 'play' && q.type !== 'puzzle'))).slice(0, unit.examPuzzles ? 3 : 5);
      const puz = unit.examPuzzles ? await puzzleQuestions({ ...unit.examPuzzles, count: 2, min: Math.max(600, (unit.examPuzzles.max || 1100) - 400) }) : [];
      const qs = shuffle([...own, ...puz]);
      const r = await session(root, {
        title: `Prueba de nivel · ${unit.title}`,
        questions: qs,
        intro: { title: `Prueba de nivel: ${unit.title}`, text: `${qs.length} preguntas. Solo te saltas la unidad si las aciertas **todas a la primera**. Las aperturas no se pueden saltar: tu repertorio hay que aprenderlo.` },
        onExit: (fn) => { cleanup = fn; },
      });
      if (!alive || !r) return;
      if (r.score < qs.length) break;
      await testOutUnit(unit);
      skipped.push(unit.title);
    }
    if (!alive) return;
    await setPlacementDone();
    resultCard(root, {
      title: 'Prueba de nivel terminada', passed: true,
      lines: [skipped.length ? `Te has saltado: **${skipped.join(', ')}**.` : 'Empezaremos desde el principio: así no se escapa nada.', 'La unidad de **Aperturas** (Escocesa y Caro-Kann) sigue abierta para que aprendas tu repertorio.'],
      buttons: [h('a', { class: 'button primary', href: '#/learn' }, 'Ver mi ruta', icon('next'))],
    });
  })();
  return () => { alive = false; cleanup?.(); };
}
