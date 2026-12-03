// Reproduce un paso de lección o una pregunta de examen.
// Tipos de paso:
//  info   { text, fen?, arrows?, marks?, orientation?, tree?:{rep, chapter, mastery?} }  explicación
//         (tree: dibuja el árbol de un capítulo; tocar un nodo pone su posición en el tablero)
//  stars  { text, fen, stars:[sq], piece? }                         recoge las estrellas
//  move   { text, fen, moves:[uci...], alts?, hint?, success?, mateOk?, accept?:'engine', last?:{from,to} }
//         haz la jugada (línea: tú, rival, tú…). accept:'engine' admite cualquier jugada casi tan buena.
//         lines?:[[uci...]] líneas alternativas completas igual de correctas.
//  quiz   { text, fen?, options:[...], answer, explain? }           elección múltiple
//  square { text, fen, answer:[sq], multi?, explain? }              toca la casilla / pieza
//  play   { text, fen, goal:'mate'|'promote'|'hold', maxMoves, depth? }  juega contra Stockfish hasta el objetivo
//         ('hold' = aguanta maxMoves jugadas sin perder)
import { Chess, h, tryMove, playSound, soundForMove, evalToCp, winPct, materialSwing, materialWord, uciLineToSan } from '../util.js';
import { san as fmtSan, line as fmtLine } from '../notation.js';
import { analysisEngine } from '../engine.js';
import { Board } from '../board.js';
import { icon } from '../icons.js';
import { Explorer } from '../explore.js';
import { buildTree, renderTree, pliesText, loadPopularity, branchTrail, trailEl } from '../optree.js';
import { findLine } from './content/aperturas.js';
import { narrateAgainst } from '../combo.js';
import { store } from '../store.js';

/** Texto con **negrita** y saltos de línea (contenido propio de la app). */
export function rich(text) {
  const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return esc.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** ¿La jugada que lleva de `before` a `after` es casi tan buena como la mejor? */
async function engineAccepts(before, after) {
  const eng = await analysisEngine();
  const a = await eng.analyse(before, { depth: 12 });
  const b = await eng.analyse(after, { depth: 12 });
  if (!a?.lines[0]) return true;
  const best = winPct(evalToCp(a.lines[0]));
  const got = b?.lines[0] ? winPct(-evalToCp(b.lines[0])) : 50;
  return best - got < 8;
}

/**
 * Refutación de una jugada equivocada: qué responde el rival y por qué duele.
 * Devuelve { text, arrow } o null si no hay motor / la jugada no es mala.
 */
async function refutation(fenAfter, wrong) {
  const eng = await analysisEngine();
  const r = await eng.analyse(fenAfter, { depth: 12 });
  const l = r?.lines[0];
  if (!l?.pv?.length) return null;
  const reply = uciLineToSan(fenAfter, l.pv, 1)[0];
  const mine = wrong.color;
  const opp = mine === 'w' ? 'b' : 'w';
  const arrow = { from: l.pv[0].slice(0, 2), to: l.pv[0].slice(2, 4) };
  const youEval = -evalToCp(l); // desde tu punto de vista
  const N = narrateAgainst(fenAfter, l.pv, { maxPlies: 9 });
  if (N?.main && N.main !== 'quietMove' && (N.mate || N.gain > 0)) return { arrow, text: `Si juegas ${fmtSan(wrong.san)}: ${N.summary}` };
  if (l.mate != null && l.mate > 0) {
    return { arrow, text: `Si juegas ${fmtSan(wrong.san)}, el rival da mate: ${fmtLine(fenAfter, uciLineToSan(fenAfter, l.pv, l.mate * 2 - 1))}.` };
  }
  const gain = materialSwing(fenAfter, l.pv, opp, 8);
  if (gain > 0) return { arrow, text: `Si juegas ${fmtSan(wrong.san)}, el rival responde **${fmtSan(reply)}** y gana ${materialWord(gain)}.` };
  if (youEval >= 150) return { arrow: null, text: `${fmtSan(wrong.san)} no es mala (sigues con ventaja), pero hay una jugada **mejor**. ¡Búscala!` };
  return { arrow, text: `Si juegas ${fmtSan(wrong.san)}, el rival responde **${fmtSan(reply)}** y tu posición empeora.` };
}

export class StepPlayer {
  constructor(boardCol, panel) {
    this.boardCol = boardCol;
    this.panel = panel;
    this.wrap = h('div', { class: 'board-wrap' });
    boardCol.append(this.wrap);
    this.h = {}; // manejadores del paso actual
    // el explorador (ir atrás y líneas paralelas) toma el tablero cuando toca
    this.board = new Board(this.wrap, {
      movable: () => (this.ex?.controls ? this.ex.movable() : this.h.movable?.() ?? null),
      canPick: (sq, p) => (this.ex?.controls || !this.h.canPick ? true : this.h.canPick(sq, p)),
      onMove: (f, t, pr) => (this.ex?.controls ? this.ex.onMove(f, t, pr) : this.h.onMove?.(f, t, pr)),
      onSquare: (sq) => (!this.ex?.controls && this.h.onSquare ? this.h.onSquare(sq) : false),
    });
    this.ex = new Explorer(this.board, this.wrap);
    boardCol.append(this.ex.nav);
  }

  destroy() { this.h = {}; this.dead = true; this.ex.destroy(); }

  /** Árbol de un capítulo dentro de un paso: tocar un nodo muestra su posición. */
  async _tree(step, body) {
    const { rep, chapter, mastery } = step.tree;
    const st = mastery ? await store.get('openings:state') : null;
    const cap = h('div', { class: 'small tree-cap muted' }, 'Toca un nodo del árbol para ver la posición.');
    const view = renderTree(buildTree(rep, { chapter, pop: await loadPopularity() }), {
      st, layout: 'tall',
      onSelect: (n) => {
        const last = n.plies.at(-1);
        const html = rich(n.plies.slice(-2).map((p) => `**${pliesText([p])}** · ${p.comment}`).join('\n'));
        this.ex.toLive();
        this.board.setPosition(n.fenAfter, { lastMove: last ? { from: last.from, to: last.to } : null });
        this.ex.push(n.fenAfter, last ? { from: last.from, to: last.to } : null, html);
        cap.className = 'small tree-cap';
        cap.innerHTML = html;
      },
    });
    body.append(h('div', { class: 'tree-scroll inline' }, view.svg), cap,
      h('a', { class: 'small tree-open', href: `#/openings/tree/${rep}?ch=${chapter}` }, icon('tree'), ' Abrir el árbol completo'));
  }

  _show(fen, step) {
    this.boardCol.hidden = !fen;
    if (!fen) return;
    const turn = fen.split(' ')[1] || 'w';
    this.board.setOrientation(step.orientation || (step.type === 'move' || step.type === 'stars' ? turn : 'w'));
    this.board.setPosition(fen, { lastMove: step.last || null });
    this.board.setArrows((step.arrows || []).map(([from, to, color]) => ({ from, to, color: color || 'var(--good)' })));
    this.board.setMarks(step.marks || {});
    if (step.type !== 'stars') this.ex.push(fen, step.last || null, step.text ? `<p>${rich(step.text)}</p>` : '');
  }

  /** Muestra el paso y espera. Devuelve { points (0, 0.5 o 1), correct }. */
  play(step, { graded = false } = {}) {
    this.h = {};
    this.panel.__step = step; // para las pruebas automáticas
    this.panel.__player = this;
    this.panel.replaceChildren();
    const text = h('div', { class: 'step-text', html: rich(step.text || '') });
    const body = h('div', { class: 'step-body' });
    const fb = h('div', { class: 'fb' });
    const actions = h('div', { class: 'actions' });
    this.ex.toLive();
    this.ex.setFree(false);
    this.ex.enabled = !graded; // en los exámenes no se navega
    this.ex.color = step.orientation || (step.fen ? step.fen.split(' ')[1] : null);
    // en las líneas de repertorio: en qué rama del árbol estás
    const fl = step.line ? findLine(step.line) : null;
    const trail = fl ? trailEl(fl.rep.name, branchTrail(fl.line.plies.map((p) => p.uci), step.ply)) : '';
    this.panel.append(trail, this.ex.box, text, body, fb, actions);
    this._show(step.fen, step);

    return new Promise((resolve) => {
      let tries = 0;
      const finish = (points) => {
        this.h = {};
        if (!graded) this.ex.setFree(true); // ahora puedes probar otras jugadas
        actions.replaceChildren(h('button', { class: 'primary', onclick: () => resolve({ points, correct: points > 0 }) }, 'Continuar', icon('next')));
        actions.querySelector('button').focus();
      };
      const good = (msg) => { fb.className = 'fb good'; fb.innerHTML = rich('✔ ' + (msg || '¡Correcto!')); playSound('good'); };
      const bad = (msg) => { fb.className = 'fb bad'; fb.innerHTML = rich(msg || 'No es eso. Prueba otra vez.'); playSound('bad'); };
      const maxTries = graded ? 2 : Infinity;

      switch (step.type) {
        case 'info':
        default: {
          if (!graded) this.ex.setFree(true);
          if (step.tree) this._tree(step, body);
          actions.append(h('button', { class: 'primary', onclick: () => resolve({ points: 1, correct: true }) }, 'Siguiente', icon('next')));
          break;
        }

        case 'stars': {
          const left = new Set(step.stars);
          const chess = new Chess(step.fen, { skipValidation: true });
          const marks = () => Object.fromEntries([...left].map((s) => [s, 'star']));
          this.board.setMarks(marks());
          let count = 0;
          const counter = h('span', { class: 'muted small' });
          const upd = () => { counter.textContent = `Estrellas: ${step.stars.length - left.size} / ${step.stars.length} · ${count} jugadas`; };
          upd();
          body.append(counter);
          this.h.movable = () => (left.size ? 'w' : null);
          this.h.canPick = (sq, p) => !step.piece || p.type === step.piece;
          this.h.onMove = (from, to, promotion) => {
            const m = tryMove(chess, { from, to, promotion });
            if (!m) return;
            count++;
            left.delete(to);
            // siempre vuelve a mover el mismo bando
            const parts = chess.fen().split(' ');
            parts[1] = 'w'; parts[3] = '-';
            chess.load(parts.join(' '), { skipValidation: true });
            this.board.setPosition(chess.fen(), { lastMove: m });
            this.board.setMarks(marks());
            soundForMove(m, chess);
            upd();
            if (!left.size) { good(step.success || `¡Todas! En ${count} jugadas.`); finish(1); }
          };
          if (!graded) actions.append(h('button', { onclick: () => { left.clear(); this.board.setMarks({}); finish(1); } }, icon('skip'), 'Saltar'));
          break;
        }

        case 'move': {
          const chess = new Chess(step.fen, { skipValidation: true });
          const user = chess.turn();
          let k = 0;
          let line = step.moves; // línea elegida (puede haber alternativas en step.lines)
          let busy = false;
          this.h.movable = () => (busy || k >= line.length ? null : user);
          const reveal = () => {
            const exp = line[k];
            this.board.setArrows([{ from: exp.slice(0, 2), to: exp.slice(2, 4), color: 'var(--good)' }]);
          };
          this.h.onMove = async (from, to, promotion) => {
            const test = new Chess(chess.fen(), { skipValidation: true });
            const m = tryMove(test, { from, to, promotion });
            if (!m) return;
            const uci = m.from + m.to + (m.promotion || '');
            let ok = uci === line[k] || (k === 0 && step.alts?.includes(uci)) || (step.mateOk !== false && test.isCheckmate());
            if (!ok && k === 0 && step.lines) {
              const alt = step.lines.find((L) => L[0] === uci);
              if (alt) { line = alt; ok = true; }
            }
            if (!ok && step.accept === 'engine' && k === 0) {
              busy = true;
              fb.className = 'fb'; fb.textContent = 'Comprobando…';
              ok = await engineAccepts(chess.fen(), test.fen());
              busy = false;
              fb.textContent = '';
              if (this.dead) return;
              if (ok) {
                this.board.setPosition(test.fen(), { lastMove: m });
                this.board.setMarks({ [m.to]: 'ok' });
                soundForMove(m, test);
                good(step.success || '¡Bien! Esa también vale.');
                k = line.length;
                finish(tries === 0 ? 1 : 0.5);
                return;
              }
            }
            if (!ok) {
              tries++;
              this.board.setPosition(test.fen(), { lastMove: m });
              this.board.setMarks({ [m.to]: 'bad' });
              busy = true;
              const real = test.board().flat().some((p) => p && p.type === 'k') && !step.demo && !step.repertoire && !test.isGameOver();
              let ref = null;
              if (real) {
                fb.className = 'fb'; fb.textContent = 'No es eso. Mirando por qué…';
                try { ref = await refutation(test.fen(), m); } catch { ref = null; }
                if (this.dead) return;
              }
              if (ref) {
                // el profesor enseña la respuesta del rival y espera a que la leas
                if (ref.arrow) this.board.setArrows([{ ...ref.arrow, color: 'var(--coral)' }]);
                bad(ref.text + (step.hint ? ' **Pista:** ' + step.hint : ''));
                playSound('bad');
                await new Promise((res) => {
                  const btn = h('button', { class: 'primary', onclick: () => { btn.remove(); res(); } }, icon('undo'), tries >= maxTries ? 'Ver la solución' : 'Probar otra vez');
                  actions.prepend(btn);
                  btn.focus();
                });
                this.board.setArrows([]);
              } else {
                bad(step.hint && tries >= 1 ? 'No es eso. **Pista:** ' + step.hint : undefined);
                await sleep(800);
              }
              busy = false;
              if (this.dead) return;
              this.board.setPosition(chess.fen());
              this.board.setMarks(step.marks || {});
              if (tries >= maxTries) {
                reveal();
                fb.className = 'fb bad';
                fb.innerHTML = rich('La jugada correcta era la de la flecha.' + (step.explain ? ' ' + step.explain : ''));
                busy = true;
                finish(0);
              } else if (!graded && tries >= 2 && !actions.querySelector('.reveal')) {
                actions.append(h('button', { class: 'reveal', onclick: reveal }, icon('eye'), 'Ver solución'));
              }
              return;
            }
            tryMove(chess, { from, to, promotion });
            this.board.setPosition(chess.fen(), { lastMove: m });
            this.board.setArrows([]);
            this.board.setMarks({ [m.to]: 'ok' });
            soundForMove(m, chess);
            this.ex.push(chess.fen(), m, `<p>${rich(`✔ **${fmtSan(m.san)}**${step.success ? ' · ' + step.success : ''}`)}</p>`);
            k++;
            if (k < line.length && !chess.isCheckmate()) {
              busy = true;
              await sleep(450);
              if (this.dead) return;
              const r = tryMove(chess, line[k]);
              k++;
              busy = false;
              this.board.setPosition(chess.fen(), { lastMove: r, animate: r });
              this.board.setMarks({});
              if (r) { soundForMove(r, chess); this.ex.push(chess.fen(), r, `<p>${rich(`El rival responde **${fmtSan(r.san)}**.`)}</p>`); }
              if (k < line.length) { fb.className = 'fb good'; fb.textContent = '✔ ¡Bien! Sigue.'; return; }
            }
            k = line.length;
            good(step.success);
            finish(tries === 0 ? 1 : 0.5);
          };
          break;
        }

        case 'quiz': {
          const opts = h('div', { class: 'options' });
          step.options.forEach((o, i) => {
            opts.append(h('button', { class: 'opt', onclick: (e) => {
              if (opts.dataset.done) return;
              const btn = e.currentTarget;
              if (i === step.answer) {
                opts.dataset.done = '1';
                btn.classList.add('right');
                good(step.explain);
                finish(tries === 0 ? 1 : 0.5);
              } else {
                tries++;
                btn.classList.add('wrong');
                if (graded) {
                  opts.dataset.done = '1';
                  opts.children[step.answer].classList.add('right');
                  bad('No. ' + (step.explain || ''));
                  finish(0);
                } else bad(step.hint ? '**Pista:** ' + step.hint : 'No es esa. Prueba otra.');
              }
            } }, o));
          });
          body.append(opts);
          break;
        }

        case 'play': {
          let chess = new Chess(step.fen);
          const user = chess.turn();
          let moves = 0;
          let busy = false;
          let over = false;
          const counter = h('span', { class: 'muted small' });
          const upd = () => { counter.textContent = `Tus jugadas: ${moves}${step.maxMoves ? ' de ' + step.maxMoves + ' como máximo' : ''}`; };
          upd();
          body.append(counter);
          const reset = () => {
            chess = new Chess(step.fen); moves = 0; over = false; busy = false;
            this.board.setPosition(step.fen); this.board.setMarks({}); fb.className = 'fb'; fb.textContent = '';
            actions.replaceChildren(); upd();
          };
          const fail = (msg) => {
            over = true;
            bad(msg);
            if (graded) { finish(0); return; }
            actions.replaceChildren(h('button', { class: 'primary', onclick: reset }, icon('repeat'), 'Otra vez'),
              h('button', { onclick: () => resolve({ points: 0, correct: false }) }, 'Saltar'));
          };
          const userPawnsOrQueen = () => chess.board().flat().some((p) => p && p.color === user && (p.type === 'p' || p.type === 'q'));
          this.h.movable = () => (busy || over || chess.turn() !== user ? null : user);
          this.h.onMove = async (from, to, promotion) => {
            const m = tryMove(chess, { from, to, promotion });
            if (!m) return;
            moves++; upd();
            this.board.setPosition(chess.fen(), { lastMove: m });
            soundForMove(m, chess);
            this.ex.push(chess.fen(), m, `<p>${rich(`**${fmtSan(m.san)}**`)}</p>`);
            if ((step.goal === 'mate' && chess.isCheckmate()) || (step.goal === 'promote' && m.promotion)) {
              over = true; good(step.success || '¡Objetivo conseguido!'); finish(1); return;
            }
            if (step.goal === 'hold' && chess.isDraw()) { over = true; good(step.success || '¡Tablas! Bien defendido.'); finish(1); return; }
            if (chess.isGameOver()) { fail(chess.isStalemate() ? '¡Ahogado! Son tablas. Antes de mover, comprueba que el rey rival tiene alguna jugada.' : 'La partida ha terminado en tablas.'); return; }
            if (step.goal !== 'hold' && step.maxMoves && moves >= step.maxMoves) { fail(`Has llegado a ${step.maxMoves} jugadas sin conseguirlo. ¡Inténtalo otra vez!`); return; }
            busy = true;
            const eng = await analysisEngine();
            const r = await eng.analyse(chess.fen(), { depth: step.depth || 10 });
            if (this.dead || over) return;
            const rm = r?.bestmove ? tryMove(chess, r.bestmove) : null;
            busy = false;
            if (rm) { this.board.setPosition(chess.fen(), { lastMove: rm, animate: rm }); soundForMove(rm, chess); this.ex.push(chess.fen(), rm, `<p>${rich(`El rival responde **${fmtSan(rm.san)}**.`)}</p>`); }
            if (step.goal === 'promote' && !userPawnsOrQueen()) { fail('Han capturado tu peón. ¡Otra vez!'); return; }
            if (step.goal === 'hold') {
              if (chess.isDraw()) { over = true; good(step.success || '¡Tablas! Bien defendido.'); finish(1); return; }
              const you = r?.lines[0] ? -evalToCp(r.lines[0]) : 0; // r se calculó con el rival al turno
              if (rm?.promotion || chess.isCheckmate() || you < -400) { fail('La posición se ha perdido. Repasa la idea de la defensa y prueba otra vez.'); return; }
              if (moves >= step.maxMoves) { over = true; good(step.success || '¡Aguantado! Son tablas.'); finish(1); return; }
              return;
            }
            if (chess.isGameOver()) fail('La partida ha terminado sin conseguir el objetivo.');
          };
          if (!graded) actions.append(h('button', { onclick: () => resolve({ points: 0, correct: false }) }, icon('skip'), 'Saltar'));
          break;
        }

        case 'square': {
          const need = new Set(step.answer);
          const found = new Set();
          const marks = {};
          this.h.onSquare = (sq) => {
            if (!need.size) return true;
            if (need.has(sq)) {
              if (step.any) need.clear(); else need.delete(sq);
              found.add(sq); marks[sq] = 'ok';
              this.board.setMarks({ ...(step.marks || {}), ...marks });
              if (!need.size) { good(step.explain); finish(tries === 0 ? 1 : 0.5); }
              else { fb.className = 'fb good'; fb.textContent = `✔ ¡Bien! Quedan ${need.size}.`; playSound('move'); }
            } else if (!found.has(sq)) {
              tries++;
              this.board.setMarks({ ...(step.marks || {}), ...marks, [sq]: 'bad' });
              if (tries >= maxTries) {
                for (const s of need) marks[s] = 'pick';
                need.clear();
                this.board.setMarks({ ...(step.marks || {}), ...marks });
                bad('Las casillas correctas están marcadas. ' + (step.explain || ''));
                finish(0);
              } else bad(step.hint ? 'No. **Pista:** ' + step.hint : undefined);
            }
            return true;
          };
          break;
        }
      }
    });
  }
}
