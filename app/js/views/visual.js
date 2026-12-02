// Visualización: el tablero se queda quieto, lees unas jugadas y tienes que
// encontrar la siguiente jugada ganadora imaginando la posición. Usa puzzles
// reales de Lichess con soluciones largas.
import { Chess, h, playSound, tryMove, uciLineToSan } from '../util.js';
import { Board } from '../board.js';
import { icon } from '../icons.js';
import { line as fmtLine, san as fmtSan } from '../notation.js';
import { loadPuzzles, getState as puzzleState } from '../puzzles.js';
import { getLearn, saveLearn, addPuzzle } from '../learn/progress.js';
import { rich } from '../learn/player.js';

const LEVELS = [
  { plies: 2, label: '2 jugadas', desc: 'Tu jugada y la respuesta del rival.' },
  { plies: 4, label: '4 jugadas', desc: 'Dos jugadas de cada bando.' },
  { plies: 6, label: '6 jugadas', desc: 'Tres jugadas de cada bando: nivel experto.' },
];

function pick(db, level, rating) {
  const need = LEVELS[level].plies + 2; // jugada inicial del rival + jugadas imaginadas + respuesta
  const target = Math.max(600, rating - 250 - level * 150);
  for (const win of [150, 300, 600, 3000]) {
    const pool = db.list.filter((p) => p.moves.length >= need && Math.abs(p.rating - target) <= win);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  return null;
}

export async function viewVisual(root) {
  const db = await loadPuzzles();
  const rating = (await puzzleState()).rating || 1200;
  const learn = await getLearn();
  learn.visual ||= { best: [0, 0, 0] };
  let level = learn.visual.level || 0;
  let streak = 0;
  let cur = null; // { p, start, expected, imagined }
  let from = null;
  let done = false;

  const wrap = h('div', { class: 'board-wrap' });
  const board = new Board(wrap, { annotate: true, movable: () => null, onSquare: (sq) => { tap(sq); return true; } });
  const levelSeg = h('div', { class: 'seg' });
  const prompt = h('div', { class: 'visual-prompt' });
  const msg = h('div', { class: 'status' });
  const info = h('div', { class: 'muted small' });
  const actions = h('div', { class: 'actions' });

  const drawLevels = () => levelSeg.replaceChildren(...LEVELS.map((L, i) =>
    h('button', { class: i === level ? 'on' : '', title: L.desc, onclick: () => { level = i; learn.visual.level = i; streak = 0; next(); drawLevels(); } }, L.label)));
  drawLevels();

  root.replaceChildren(h('div', { class: 'layout' },
    h('div', { class: 'board-col' }, wrap),
    h('div', { class: 'side-col' }, h('div', { class: 'card' },
      h('h2', {}, icon('eye'), 'Visualización'),
      h('p', { class: 'muted small' }, 'El tablero no se mueve. Lee las jugadas, imagina la posición y encuentra la siguiente jugada ganadora: toca la casilla de origen y la de destino, aunque la pieza todavía no esté ahí.'),
      levelSeg, prompt, msg, info, actions))));

  function showInfo() {
    info.textContent = `Racha: ${streak} · récord en ${LEVELS[level].label}: ${learn.visual.best[level] || 0}`;
  }

  function next() {
    const p = pick(db, level, rating);
    if (!p) { prompt.textContent = 'No hay puzzles adecuados.'; return; }
    const c = new Chess(p.fen);
    const first = tryMove(c, p.moves[0]);
    const start = c.fen();
    const n = LEVELS[level].plies;
    const shown = p.moves.slice(1, 1 + n);
    const sans = uciLineToSan(start, shown);
    for (const u of shown) tryMove(c, u);
    cur = { p, start, expected: p.moves[1 + n], imagined: c.fen(), sans, color: start.split(' ')[1] };
    from = null;
    done = false;
    board.setOrientation(cur.color);
    board.setPosition(start, { lastMove: first ? { from: first.from, to: first.to } : null });
    board.setArrows([]);
    board.setMarks({});
    prompt.replaceChildren(
      h('p', { html: rich(`Juegan las **${cur.color === 'w' ? 'blancas' : 'negras'}**. Imagina estas jugadas sin moverlas:`) }),
      h('p', { class: 'visual-line' }, fmtLine(start, sans)),
      h('p', { class: 'muted small' }, '¿Cuál es la siguiente jugada? Toca origen y destino.'));
    msg.textContent = '';
    actions.replaceChildren(
      h('button', { onclick: () => { streak = 0; reveal(false); } }, icon('eye'), 'Ver la posición'),
      h('button', { onclick: () => { streak = 0; next(); } }, icon('skip'), 'Otro'));
    showInfo();
  }

  function tap(sq) {
    if (done || !cur) return;
    if (!from) { from = sq; board.setMarks({ [sq]: 'pick' }); return; }
    if (sq === from) { from = null; board.setMarks({}); return; }
    const uci = from + sq;
    from = null;
    const test = new Chess(cur.imagined);
    const m = tryMove(test, uci.length === 4 && test.get(uci.slice(0, 2))?.type === 'p' && /[18]$/.test(uci) ? uci + 'q' : uci);
    const ok = !!m && (uci === cur.expected.slice(0, 4) || test.isCheckmate());
    finish(ok, m);
  }

  async function finish(ok, m) {
    done = true;
    playSound(ok ? 'good' : 'bad');
    addPuzzle(ok);
    if (ok) {
      streak++;
      if (streak > (learn.visual.best[level] || 0)) learn.visual.best[level] = streak;
    } else streak = 0;
    await saveLearn();
    const exp = new Chess(cur.imagined);
    const em = tryMove(exp, cur.expected);
    msg.replaceChildren(h('div', { class: 'result ' + (ok ? 'win' : 'loss') }, icon(ok ? 'check' : 'x'),
      h('span', { html: rich(ok ? `¡Correcto! **${fmtSan(m.san)}**` : m ? `No: **${fmtSan(m.san)}** no era. La buena era **${fmtSan(em.san)}**.` : `Esa jugada no es legal en la posición imaginada. La buena era **${fmtSan(em.san)}**.`) })));
    reveal(true);
    showInfo();
  }

  function reveal(answer) {
    done = true;
    const exp = new Chess(cur.imagined);
    const em = tryMove(exp, cur.expected);
    board.setMarks({});
    board.setPosition(cur.imagined);
    board.setArrows(answer && em ? [{ from: em.from, to: em.to, color: 'var(--good)' }] : []);
    if (!answer) msg.textContent = 'Así queda la posición. Busca la jugada ganadora y pasa al siguiente.';
    actions.replaceChildren(h('button', { class: 'primary', onclick: next }, icon('next'), 'Siguiente'));
  }

  next();
  return () => { saveLearn(); };
}
