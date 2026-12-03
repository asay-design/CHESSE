// Ejercicios de cálculo (fase 9), con puzzles reales de Lichess:
//  · calcula: juegas tus jugadas y además predices las respuestas del rival.
//  · amenaza: acabas de jugar; ¿qué amenaza ahora el rival? Juega su jugada.
//  · seguridad: te proponen una jugada; ¿es segura o es un error?
// Cada respuesta se explica con el narrador de combinaciones.
import { Chess, h, tryMove, playSound, soundForMove } from '../util.js';
import { Board } from '../board.js';
import { icon } from '../icons.js';
import { rich } from '../learn/player.js';
import { loadPuzzles, getState as puzzleState } from '../puzzles.js';
import { addActivity } from '../learn/progress.js';
import { analysisEngine } from '../engine.js';
import { narrate, narrateAgainst, moveLabel } from '../combo.js';
import { other, V } from '../tactics.js';
import { whyMove } from '../teacher.js';

export const CALC_MODES = {
  calcula: { title: 'Calcula conmigo', icon: 'target', desc: 'Juegas tus jugadas y, en cada respuesta del rival, eliges cuál hará. Así se calcula: viendo también lo que hace el otro.' },
  amenaza: { title: '¿Qué amenaza el rival?', icon: 'eye', desc: 'Acabas de jugar y te toca mirar con los ojos del rival: juega la jugada que te hace daño.' },
  seguridad: { title: 'Revisión de seguridad', icon: 'check', desc: 'Antes de jugar, comprueba: ¿la jugada propuesta es segura o deja algo colgando?' },
};
const ROUNDS = 8;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uciOf = (m) => m.from + m.to + (m.promotion || '');

function pickPool(db, mode, rating) {
  const target = Math.max(700, rating - (mode === 'calcula' ? 250 : 150));
  const ok = (p) => (mode === 'calcula' ? p.moves.length >= 6 : p.moves.length >= 2) && !p.themes.includes('mateIn1');
  for (const win of [150, 300, 600, 3000]) {
    const pool = db.list.filter((p) => ok(p) && Math.abs(p.rating - target) <= win);
    if (pool.length >= ROUNDS) return pool;
  }
  return db.list.filter(ok);
}

export async function viewCalc(root, mode) {
  if (!CALC_MODES[mode]) { location.hash = '#/puzzles'; return; }
  const M = CALC_MODES[mode];
  const db = await loadPuzzles();
  const rating = (await puzzleState()).rating || 1200;
  const pool = pickPool(db, mode, rating);
  let alive = true;
  let round = 0, score = 0, max = 0;
  const wrap = h('div', { class: 'board-wrap' });
  const panel = h('div', { class: 'lesson-panel card' });
  const bar = h('div', { class: 'bar' });
  const scoreEl = h('span', { class: 'muted small' });
  let onMove = null, movable = null;
  const board = new Board(wrap, { movable: () => movable, onMove: (f, t, p) => onMove?.(f, t, p) });
  root.replaceChildren(h('div', { class: 'session' },
    h('div', { class: 'session-head' },
      h('a', { class: 'button', href: '#/puzzles', title: 'Salir' }, icon('x')),
      h('div', { class: 'grow' }, h('div', { class: 'stitle' }, M.title), h('div', { class: 'progress' }, bar)),
      scoreEl),
    h('div', { class: 'layout' }, h('div', { class: 'board-col' }, wrap), h('div', { class: 'side-col' }, panel))));
  const upd = () => { bar.style.width = (100 * round) / ROUNDS + '%'; scoreEl.textContent = `${score}/${max}`; };
  const say = (...nodes) => panel.replaceChildren(...nodes);
  const P = (t, cls = '') => h('p', { class: cls, html: rich(t) });
  const waitMove = (color) => new Promise((res) => { movable = color; onMove = (from, to, promotion) => { movable = null; onMove = null; res({ from, to, promotion }); }; });
  const waitClick = (buttons) => new Promise((res) => buttons.forEach((b) => b.addEventListener('click', () => res(b.dataset.v), { once: true })));
  const next = () => new Promise((res) => panel.append(h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: res }, round + 1 >= ROUNDS ? 'Ver resultado' : 'Siguiente', icon('next')))));

  (async () => {
    const used = new Set();
    for (round = 0; round < ROUNDS && alive; round++) {
      upd();
      let p;
      do { p = pool[Math.floor(Math.random() * pool.length)]; } while (used.has(p.id) && used.size < pool.length);
      used.add(p.id);
      panel.__puzzle = p; // para las pruebas automáticas
      if (mode === 'calcula') await roundCalcula(p);
      else if (mode === 'amenaza') await roundAmenaza(p);
      else await roundSeguridad(p);
      if (!alive) return;
      await next();
    }
    if (!alive) return;
    round = ROUNDS; upd();
    await addActivity('puzzles', 2 * score);
    say(h('div', { class: 'coach-title' }, icon('trophy'), 'Resultado'),
      P(`**${score} de ${max}** (${Math.round((100 * score) / Math.max(1, max))} %).`),
      P(score >= max * 0.8 ? '¡Muy bien calculado!' : score >= max * 0.5 ? 'Bien. Repite para afinar.' : 'Cuesta al principio: lo importante es mirar también las jugadas del rival.', 'muted'),
      h('div', { class: 'actions' },
        h('button', { class: 'primary', onclick: () => viewCalc(root, mode) }, icon('repeat'), 'Otra ronda'),
        h('a', { class: 'button', href: '#/puzzles' }, icon('puzzle'), 'Puzzles')));
  })();

  // ---------------------------------------------------------------- calcula conmigo
  async function roundCalcula(p) {
    const c = new Chess(p.fen);
    const me = other(c.turn());
    board.setOrientation(me);
    board.setPosition(c.fen());
    await sleep(400);
    const m0 = tryMove(c, p.moves[0]);
    board.setPosition(c.fen(), { lastMove: m0, animate: m0 });
    soundForMove(m0, c);
    const N = narrate(p.fen, p.moves, { pov: me, maxPlies: 24, full: true });
    for (let k = 1; k < p.moves.length && alive; k++) {
      const exp = p.moves[k];
      const step = N?.steps[k];
      if (k % 2 === 1) {
        // tu jugada
        max++; upd();
        say(P(`Juegan las **${me === 'w' ? 'blancas' : 'negras'}**. ${k === 1 ? 'Encuentra la jugada ganadora.' : 'Sigue con la combinación.'}`));
        let ok = false;
        for (let t = 0; t < 2 && !ok && alive; t++) {
          const mv = await waitMove(me);
          const test = new Chess(c.fen());
          const m = tryMove(test, mv);
          if (!m) { t--; continue; }
          ok = uciOf(m) === exp || test.isCheckmate();
          if (!ok) { playSound('bad'); board.setPosition(test.fen(), { lastMove: m }); await sleep(500); board.setPosition(c.fen()); say(P('No es esa. Prueba otra vez.', 'fb bad')); }
        }
        if (ok) { score++; playSound('good'); }
        const m = tryMove(c, exp);
        board.setPosition(c.fen(), { lastMove: m, animate: ok ? null : m });
        soundForMove(m, c);
        say(P(`${ok ? '✔' : '✖'} **${step?.label || m.san}** — ${step?.text || ''}`, ok ? 'fb good' : 'fb bad'));
        await sleep(900);
      } else {
        // ¿qué responde el rival?
        max++; upd();
        const legal = c.moves({ verbose: true });
        const right = legal.find((x) => uciOf(x) === exp);
        const others = legal.filter((x) => uciOf(x) !== exp)
          .map((x) => ({ x, w: (x.captured ? V[x.captured] : 0) + (x.san.includes('+') ? 2 : 0) + (x.piece === 'k' ? 1.5 : 0) + Math.random() }))
          .sort((a, b) => b.w - a.w).slice(0, 2).map((o) => o.x);
        if (!others.length) { // solo hay una jugada: se ve y se sigue
          const m = tryMove(c, exp);
          board.setPosition(c.fen(), { lastMove: m, animate: m });
          say(P(`El rival solo tiene **${moveLabel(c.fen(), m.san)}**: ${step?.text || 'única jugada'}.`));
          max--; upd();
          await sleep(1200);
          continue;
        }
        const opts = [right, ...others].sort(() => Math.random() - 0.5);
        const label = (x) => moveLabel(c.fen(), x.san);
        const btns = opts.map((x) => h('button', { 'data-v': uciOf(x) }, label(x)));
        say(P('**¿Qué responde el rival?** Piensa cuál es su mejor defensa.'), h('div', { class: 'actions' }, ...btns));
        const v = await waitClick(btns);
        if (!alive) return;
        const good = v === exp;
        if (good) { score++; playSound('good'); } else playSound('bad');
        const before = c.fen();
        const m = tryMove(c, exp);
        board.setPosition(c.fen(), { lastMove: m, animate: m });
        soundForMove(m, c);
        say(P(`${good ? '✔ Sí' : '✖ No'}: el rival juega **${moveLabel(before, m.san)}**${step?.text ? ' (' + step.text + ')' : ''}.${good ? '' : ' Las demás le salían peor.'}`, good ? 'fb good' : 'fb bad'));
        await sleep(1100);
      }
    }
    panel.append(N?.summary ? P(`**La combinación:** ${N.summary}`) : '');
  }

  // ---------------------------------------------------------------- ¿qué amenaza el rival?
  async function roundAmenaza(p) {
    const c = new Chess(p.fen);
    const me = c.turn(); // tú juegas la jugada del puzzle (el error) y el rival te castiga
    board.setOrientation(me);
    board.setPosition(c.fen());
    await sleep(300);
    const before = c.fen();
    const m0 = tryMove(c, p.moves[0]);
    board.setPosition(c.fen(), { lastMove: m0, animate: m0 });
    soundForMove(m0, c);
    max++; upd();
    say(P(`Acabas de jugar **${moveLabel(before, m0.san)}**. Ahora mueve el rival.`), P('**¿Qué amenaza?** Juega tú su mejor jugada (mueve una pieza del rival).', 'muted'));
    const exp = p.moves[1];
    let ok = false;
    for (let t = 0; t < 2 && !ok && alive; t++) {
      const mv = await waitMove(other(me));
      const test = new Chess(c.fen());
      const m = tryMove(test, mv);
      if (!m) { t--; continue; }
      ok = uciOf(m) === exp || test.isCheckmate();
      if (!ok) { playSound('bad'); board.setPosition(test.fen(), { lastMove: m }); await sleep(500); board.setPosition(c.fen(), { lastMove: m0 }); say(P('Eso no hace daño de verdad. Mira qué dejaste sin defender o qué jaques tiene. Otra vez.', 'fb bad')); }
    }
    if (ok) { score++; playSound('good'); }
    const N = narrateAgainst(c.fen(), p.moves.slice(1), { maxPlies: 12 });
    const fen1 = c.fen();
    const m1 = tryMove(c, exp);
    board.setPosition(c.fen(), { lastMove: m1, animate: ok ? null : m1 });
    soundForMove(m1, c);
    say(P(ok ? '✔ ¡Exacto! Eso es lo que amenazaba.' : `✖ La amenaza era **${moveLabel(fen1, m1.san)}**.`, ok ? 'fb good' : 'fb bad'),
      N?.summary ? P(N.summary) : '',
      P(`Tu jugada **${moveLabel(before, m0.san)}** fue un error. Antes de mover, pregúntate siempre: ¿qué puede hacer el rival después?`, 'muted small'));
  }

  // ---------------------------------------------------------------- revisión de seguridad
  async function roundSeguridad(p) {
    const c = new Chess(p.fen);
    const me = c.turn();
    board.setOrientation(me);
    board.setPosition(c.fen());
    let cand = p.moves[0];
    let safe = false;
    if (Math.random() < 0.5) {
      say(P('Buscando una jugada…', 'muted'));
      const eng = await analysisEngine();
      const r = await eng.analyse(p.fen, { depth: 10 });
      const best = r?.lines?.[0]?.pv?.[0];
      if (best && best !== cand) { cand = best; safe = true; }
    }
    if (!alive) return;
    const t = new Chess(p.fen);
    const m = tryMove(t, cand);
    board.setArrows([{ from: m.from, to: m.to, color: 'var(--arrow)' }]);
    max++; upd();
    const btns = [h('button', { 'data-v': 'safe' }, icon('check'), 'Segura'), h('button', { 'data-v': 'bad' }, icon('x'), 'Peligrosa')];
    say(P(`Te toca. Estás pensando en jugar **${moveLabel(p.fen, m.san)}**.`), P('**¿Es segura?** Mira qué puede responder el rival: capturas, jaques y ataques dobles.', 'muted'), h('div', { class: 'actions' }, ...btns));
    const v = await waitClick(btns);
    if (!alive) return;
    const good = (v === 'safe') === safe;
    if (good) { score++; playSound('good'); } else playSound('bad');
    board.setArrows([]);
    board.setPosition(t.fen(), { lastMove: m, animate: m });
    soundForMove(m, t);
    if (safe) {
      const w = whyMove(p.fen, [cand]);
      say(P(`${good ? '✔' : '✖'} Era **segura**: no deja nada al alcance del rival${w ? ' y ' + w : ''}.`, good ? 'fb good' : 'fb bad'));
    } else {
      const N = narrateAgainst(t.fen(), p.moves.slice(1), { maxPlies: 12 });
      await sleep(500);
      const m1 = tryMove(t, p.moves[1]);
      board.setPosition(t.fen(), { lastMove: m1, animate: m1 });
      soundForMove(m1, t);
      say(P(`${good ? '✔' : '✖'} Era **peligrosa**.`, good ? 'fb good' : 'fb bad'), N?.summary ? P(N.summary) : '');
    }
  }

  return () => { alive = false; onMove = null; };
}
