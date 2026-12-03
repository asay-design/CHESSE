// «Elige el plan» (fase 10): posiciones del final de tus líneas de repertorio.
// Te proponen dos o tres planes típicos; el motor sabe cuál funciona y por qué
// los otros no. Los planes salen de plans.js y todos se verifican con el motor.
import { Chess, h, playSound, soundForMove, tryMove } from '../util.js';
import { Board } from '../board.js';
import { icon } from '../icons.js';
import { rich } from '../learn/player.js';
import { REPERTOIRE } from '../learn/content/aperturas.js';
import { candidatePlans, verifyPlans, whyNotPlan } from '../plans.js';
import { addActivity } from '../learn/progress.js';
import { shuffle } from '../learn/course.js';

const ROUNDS = 5;

/** Posición de una línea donde te toca mover (la última). */
function positionOf(line, color) {
  const last = line.plies.at(-1);
  return new Chess(last.fenAfter).turn() === color ? last.fenAfter : last.fen;
}

/** Prepara una pregunta: un plan bueno y uno o dos que el motor rechaza. null si no sale. */
async function makeRound(line, color) {
  const fen = positionOf(line, color);
  const V = await verifyPlans(fen, candidatePlans(fen), { depth: 13, checkOthers: 4 });
  const good = V.plans.find((p) => p.ok && p.loss <= 3);
  const bad = V.plans.filter((p) => !p.ok && p.loss >= 8 && p.line).slice(0, 2);
  if (!good || !bad.length) return null;
  return { line, fen, good, options: shuffle([good, ...bad]), best: V.best };
}

export async function viewPlanPick(root, repId) {
  const reps = REPERTOIRE[repId] ? [REPERTOIRE[repId]] : Object.values(REPERTOIRE);
  const pool = shuffle(reps.flatMap((r) => r.lines.map((l) => ({ l, color: r.color }))));
  let alive = true, score = 0, round = 0;
  const wrap = h('div', { class: 'board-wrap' });
  const panel = h('div', { class: 'lesson-panel card' });
  const bar = h('div', { class: 'bar' });
  const scoreEl = h('span', { class: 'muted small' });
  const board = new Board(wrap, { movable: () => null, annotate: true });
  root.replaceChildren(h('div', { class: 'session' },
    h('div', { class: 'session-head' },
      h('a', { class: 'button', href: '#/openings', title: 'Salir' }, icon('x')),
      h('div', { class: 'grow' }, h('div', { class: 'stitle' }, `Elige el plan${REPERTOIRE[repId] ? ' · ' + REPERTOIRE[repId].name : ''}`), h('div', { class: 'progress' }, bar)),
      scoreEl),
    h('div', { class: 'layout' }, h('div', { class: 'board-col' }, wrap), h('div', { class: 'side-col' }, panel))));
  const upd = () => { bar.style.width = (100 * round) / ROUNDS + '%'; scoreEl.textContent = `${score}/${round}`; };
  const P = (t, cls = '') => h('p', { class: cls, html: rich(t) });

  // las preguntas se preparan con el motor mientras piensas la anterior
  let k = 0;
  const nextRound = async () => {
    while (k < pool.length && alive) {
      const { l, color } = pool[k++];
      const r = await makeRound(l, color).catch(() => null);
      if (r) return { ...r, color };
    }
    return null;
  };
  (async () => {
    panel.replaceChildren(P('Preparando la primera posición con el motor…', 'muted'));
    let pending = nextRound();
    for (round = 0; round < ROUNDS && alive; round++) {
      upd();
      const R = await pending;
      if (!R || !alive) break;
      pending = nextRound();
      board.setOrientation(R.color);
      board.setPosition(R.fen);
      board.setArrows([]);
      const btns = R.options.map((o, i) => h('button', { class: 'plan-opt', 'data-i': i }, h('strong', {}, o.name), h('span', { class: 'muted small' }, ' — ' + o.idea)));
      panel.replaceChildren(
        P(`**${R.line.name}**. Te toca. ¿Qué plan eliges?`),
        P('Piensa qué pide la posición: ¿dónde están las debilidades, qué piezas están mal, qué rupturas hay?', 'muted small'),
        h('div', { class: 'plan-opts' }, ...btns));
      const pick = await new Promise((res) => btns.forEach((b) => b.addEventListener('click', () => res(+b.dataset.i), { once: true })));
      if (!alive) return;
      const chosen = R.options[pick];
      const ok = chosen === R.good;
      if (ok) { score++; playSound('good'); } else playSound('bad');
      btns.forEach((b, i) => { b.disabled = true; b.classList.add(R.options[i] === R.good ? 'right' : i === pick ? 'wrong' : 'other'); });
      board.setArrows([{ from: R.good.move.slice(0, 2), to: R.good.move.slice(2, 4), color: 'var(--good)' }]);
      panel.append(
        P(`${ok ? '✔ ¡Bien!' : '✖ No.'} El plan que funciona es **${R.good.name}**, empezando por **${R.good.label}**: ${R.good.idea}${R.good.why ? '; con esto ' + R.good.why : ''}.`, ok ? 'fb good' : 'fb bad'),
        ...(ok ? [] : [P(whyNotPlan(R.fen, chosen))]),
        ...R.options.filter((o) => o !== R.good && o !== chosen).map((o) => P(`${o.name}: ${whyNotPlan(R.fen, o)}`, 'muted small')),
        R.best && R.best.move !== R.good.move ? P(`La jugada más precisa del motor era **${R.best.label}**.`, 'muted small') : '',
        h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: () => cont() }, round + 1 >= ROUNDS ? 'Ver resultado' : 'Siguiente', icon('next'))));
      let cont;
      await new Promise((res) => { cont = res; });
      // enseña la jugada del plan en el tablero antes de seguir
      const c = new Chess(R.fen);
      const m = tryMove(c, R.good.move);
      if (m) { soundForMove(m, c); }
    }
    if (!alive) return;
    upd();
    await addActivity('lessons', 4 * score);
    panel.replaceChildren(h('div', { class: 'coach-title' }, icon('trophy'), 'Resultado'),
      P(round ? `**${score} de ${round}** planes acertados.` : 'No encontré posiciones con planes claros. Prueba con el otro repertorio.'),
      P('Un plan no es una jugada suelta: es una idea que guía varias jugadas. Antes de elegir, mira las debilidades de los dos y qué piezas están peor.', 'muted small'),
      h('div', { class: 'actions' },
        h('button', { class: 'primary', onclick: () => viewPlanPick(root, repId) }, icon('repeat'), 'Otra ronda'),
        h('a', { class: 'button', href: '#/openings' }, icon('book'), 'Repertorio')));
  })();
  return () => { alive = false; };
}
