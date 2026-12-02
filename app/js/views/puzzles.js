// Puzzles: menú (rating, ruta por temas, repaso, contrarreloj) y jugador.
import { Chess, h, tryMove, uciToMove, uciLineToSan, evalToCp, winPct, playSound, soundForMove, fmtClock, VALUES, PIECE_NAMES, PIECE_ARTICLE, materialWord } from '../util.js';
import { rich } from '../learn/player.js';
import { Board } from '../board.js';
import { analysisEngine } from '../engine.js';
import { settings } from '../store.js';
import { THEMES, THEME_GROUPS, themeName, themeDesc } from '../themes.js';
import { loadPuzzles, getState, recordAttempt, pickPuzzle, dueReviews, resolveReview, themeCounts, setRushBest, openingPuzzles } from '../puzzles.js';
import { REPERTOIRE } from '../learn/content/aperturas.js';
import { line as fmtLine, san as fmtSan } from '../notation.js';
import { icon } from '../icons.js';
import { Explorer } from '../explore.js';
import { whyMove } from '../teacher.js';

/** Nombre y capítulos de un capítulo del repertorio o de un repertorio entero. */
export function openingScope(id) {
  for (const rep of Object.values(REPERTOIRE)) {
    if (rep.id === id) return { rep, name: rep.name, chapters: rep.chapters.map((c) => c.id) };
    const ch = rep.chapters.find((c) => c.id === id);
    if (ch) return { rep, name: `${rep.name} · ${ch.name}`, chapters: [ch.id] };
  }
  return null;
}

const DIFF = { '-300': 'Muy fácil', '-150': 'Fácil', '0': 'Normal', '150': 'Difícil', '300': 'Muy difícil' };

export async function viewPuzzlesHome(root) {
  root.replaceChildren(h('div', { class: 'card' }, 'Cargando puzzles…'));
  const [s, counts, due] = await Promise.all([getState(), themeCounts(), dueReviews()]);
  const diff = String(settings.get('puzzleDifficulty'));
  const provisional = s.rd > 110;

  // temas más débiles con suficientes intentos
  const weak = Object.entries(s.themes).filter(([t, v]) => v.n >= 5 && THEMES[t])
    .map(([t, v]) => ({ t, pct: v.ok / v.n, n: v.n })).sort((a, b) => a.pct - b.pct).slice(0, 3);
  // fundamentos sin practicar
  const fundamentals = Object.keys(THEMES).filter((t) => THEMES[t][2] === 'Fundamentos' && counts[t] && !(s.themes[t]?.n >= 5));

  const spark = sparkline(s.history.filter((x) => x.rated !== false).map((x) => x.r));
  const diffSel = h('select', { onchange: (e) => settings.set('puzzleDifficulty', e.target.value) },
    ...Object.entries(DIFF).map(([v, l]) => h('option', { value: v, selected: v === diff }, l)));

  const themeBtn = (t) => {
    const st = s.themes[t];
    const pct = st?.n ? Math.round((100 * st.ok) / st.n) : null;
    return h('a', { class: 'theme', href: `#/puzzles/play?mode=theme&theme=${t}`, title: themeDesc(t) },
      h('span', {}, themeName(t)),
      h('span', { class: 'muted small' }, pct != null ? `${pct}% de ${st.n}` : `${counts[t]} puzzles`),
      pct != null ? h('span', { class: 'meter' }, h('span', { style: { width: pct + '%' } })) : '');
  };

  root.replaceChildren(h('div', { class: 'puzzle-home' },
    h('div', { class: 'card rating-card' },
      h('div', {}, h('div', { class: 'muted' }, 'Tu rating de puzzles'),
        h('div', { class: 'big' }, Math.round(s.rating) + (provisional ? '?' : '')),
        h('div', { class: 'muted small' }, provisional ? 'Provisional: resuelve unos cuantos para afinarlo' : `±${Math.round(s.rd * 2)}`)),
      spark,
      h('div', {}, h('div', { class: 'muted' }, 'Racha'), h('div', { class: 'big streak' }, icon('flame'), String(s.streak || 0)))),
    h('div', { class: 'modes' },
      h('a', { class: 'mode primary', href: '#/puzzles/play?mode=rated' }, h('strong', {}, icon('puzzle'), 'Puzzles'), h('span', {}, 'Puzzles a tu nivel. Suben o bajan tu rating.')),
      h('a', { class: 'mode', href: '#/puzzles/play?mode=review' }, h('strong', {}, icon('repeat'), `Repaso`, due.length ? h('b', { class: 'pill' }, due.length) : ''), h('span', {}, 'Los que fallaste y los errores de tus partidas, con repetición espaciada.')),
      h('a', { class: 'mode', href: '#/puzzles/play?mode=rush' }, h('strong', {}, icon('zap'), 'Contrarreloj'), h('span', {}, `3 minutos, 3 fallos. Récord: ${s.rushBest || 0}`)),
      h('a', { class: 'mode', href: '#/learn/visual' }, h('strong', {}, icon('eye'), 'Visualización'), h('span', {}, 'Lee unas jugadas sin moverlas y encuentra la siguiente. Entrena el cálculo.')),
      ...Object.values(REPERTOIRE).map((rep) => h('a', { class: 'mode', href: `#/puzzles/play?mode=opening&op=${rep.id}` }, h('strong', {}, icon('book'), rep.name), h('span', {}, `Tácticas de partidas reales de tu ${rep.name}, con ${rep.color === 'w' ? 'blancas' : 'negras'}.`))),
    ),
    h('div', { class: 'card' }, h('label', {}, 'Dificultad: '), diffSel),
    weak.length || fundamentals.length ? h('div', { class: 'card' },
      h('h3', {}, icon('target'), 'Recomendado para ti'),
      h('div', { class: 'themes' }, ...weak.map((w) => themeBtn(w.t)), ...fundamentals.slice(0, Math.max(0, 4 - weak.length)).map(themeBtn))) : '',
    ...THEME_GROUPS.map((g) => h('div', { class: 'card' }, h('h3', {}, g),
      h('div', { class: 'themes' }, ...Object.keys(THEMES).filter((t) => THEMES[t][2] === g && counts[t]).map(themeBtn)))),
  ));
}

function sparkline(vals) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 200 50');
  svg.classList.add('spark');
  const v = vals.slice(-60);
  if (v.length < 2) return svg;
  const lo = Math.min(...v) - 10, hi = Math.max(...v) + 10;
  const p = document.createElementNS(ns, 'polyline');
  p.setAttribute('points', v.map((x, i) => `${(i / (v.length - 1)) * 200},${50 - ((x - lo) / (hi - lo)) * 50}`).join(' '));
  svg.append(p);
  return svg;
}

// ---------------------------------------------------------------------------

export async function viewPuzzlePlay(root, params) {
  const mode = params.get('mode') || 'rated';
  const theme = params.get('theme');
  await loadPuzzles();
  const engine = await analysisEngine();
  let destroyed = false;
  let rushTimer = null;
  const rush = mode === 'rush' ? { score: 0, strikes: 0, end: 0, started: false } : null;
  let reviewQueue = mode === 'review' ? await dueReviews() : null;
  const scope = mode === 'opening' ? openingScope(params.get('op')) : null;
  const opPool = scope ? await openingPuzzles(scope.chapters) : null;

  const boardWrap = h('div', { class: 'board-wrap' });
  const title = h('div', { class: 'card ptitle' });
  const msg = h('div', { class: 'coach' });
  const actions = h('div', { class: 'actions' });
  const info = h('div', { class: 'card muted small' });

  let P = null; // puzzle actual
  let st = null; // {chess, step, userColor, failed, done, hinted}

  let ex = null;
  const board = new Board(boardWrap, {
    movable: () => (ex?.controls ? ex.movable() : st && !st.done && !st.busy && st.chess.turn() === st.userColor ? st.userColor : null),
    onMove: (from, to, promotion) => (ex?.controls ? ex.onMove(from, to, promotion) : onUserMove(from, to, promotion)),
  });
  // historial del puzzle y, al terminar, líneas paralelas con el motor
  ex = new Explorer(board, boardWrap);
  if (mode === 'rush') ex.enabled = false;

  root.replaceChildren(h('div', { class: 'layout' },
    h('div', { class: 'board-col' }, boardWrap, ex.nav),
    h('div', { class: 'side-col' }, title, msg, ex.box, actions, info)));

  function header() {
    const modeName = { rated: 'Puzzles', theme: `Tema: ${themeName(theme)}`, review: 'Repaso', rush: 'Contrarreloj', opening: `Apertura: ${scope?.name}` }[mode];
    const parts = [h('div', { class: 'big' }, modeName)];
    if (rush) parts.push(h('div', { class: 'rush' }, h('span', { class: 'clock' }, rush.started ? fmtClock(Math.max(0, rush.end - Date.now())) : '3:00'),
      h('span', { class: 'ok' }, icon('check'), String(rush.score)), h('span', { class: 'strikes' }, ...[0, 1, 2].map((i) => icon('x', i < rush.strikes ? 'on' : '')))));
    else if (mode === 'review') parts.push(h('div', { class: 'muted' }, `Quedan ${reviewQueue.length} por repasar`));
    title.replaceChildren(...parts);
  }

  async function nextPuzzle() {
    if (destroyed) return;
    const s = await getState();
    const offset = +settings.get('puzzleDifficulty');
    let p = null;
    if (mode === 'review') {
      while (reviewQueue.length && !p) p = await resolveReview(reviewQueue.shift());
      if (!p) {
        header();
        msg.replaceChildren(h('div', { class: 'coach-title' }, icon('check'), 'Repaso completado'), h('p', {}, 'No te quedan puzzles pendientes por hoy. Los que falles en los puzzles normales y los errores de tus partidas analizadas aparecerán aquí.'));
        actions.replaceChildren(h('a', { class: 'button primary', href: '#/puzzles' }, 'Volver'));
        return;
      }
    } else if (mode === 'rush') {
      p = await pickPuzzle({ target: 500 + rush.score * 60 });
    } else if (mode === 'opening') {
      p = opPool?.length ? await pickPuzzle({ target: s.rating + offset, pool: opPool }) : null;
      if (!p) {
        msg.replaceChildren(h('p', {}, 'No hay puzzles de esta apertura.'));
        actions.replaceChildren(h('a', { class: 'button', href: '#/openings' }, 'Repertorio'));
        return;
      }
    } else {
      p = await pickPuzzle({ target: s.rating + offset, theme });
    }
    start(p);
  }

  function start(p) {
    P = p;
    const chess = new Chess(p.fen);
    const userColor = p.startUser ? chess.turn() : (chess.turn() === 'w' ? 'b' : 'w');
    st = { chess, step: p.startUser ? 0 : 1, userColor, failed: false, done: false, hinted: false, busy: !p.startUser };
    ex.reset();
    ex.color = userColor;
    board.setOrientation(userColor);
    board.setPosition(chess.fen());
    board.setArrows([]);
    board.setMarks({});
    ex.push(chess.fen(), null, '<p class="muted">Posición del puzzle.</p>');
    header();
    msg.replaceChildren(h('div', { class: 'coach-title' }, `Juegas con ${userColor === 'w' ? 'blancas' : 'negras'}`),
      h('p', {}, p.startUser ? 'Encuentra la mejor jugada (es una posición de tus partidas).' : 'Encuentra la mejor continuación.'));
    info.replaceChildren(p.source ? p.source : mode === 'rush' ? '' : scope ? `Posición de una partida real de la ${scope.rep.name}, jugando con tus piezas (base abierta de Lichess, CC0).` : 'Puzzle de la base abierta de Lichess (CC0)');
    actionsPlaying();
    if (!p.startUser) {
      setTimeout(() => {
        if (P !== p || destroyed) return;
        const m = tryMove(chess, p.moves[0]);
        board.setPosition(chess.fen(), { lastMove: m, animate: m });
        soundForMove(m, chess);
        ex.push(chess.fen(), m, `<p>El rival juega <strong>${fmtSan(m.san)}</strong>. Te toca.</p>`);
        st.busy = false;
        board.render();
      }, 500);
    }
  }

  function actionsPlaying() {
    const btns = [];
    if (mode !== 'rush') {
      btns.push(h('button', { onclick: hint }, icon('bulb'), 'Pista'));
      btns.push(h('button', { onclick: showSolution }, icon('eye'), 'Solución'));
    } else btns.push(h('button', { onclick: () => fail(true) }, icon('skip'), 'Saltar'));
    actions.replaceChildren(...btns);
  }

  function actionsDone() {
    const btns = [h('button', { class: 'primary', onclick: nextPuzzle }, 'Siguiente', icon('next'))];
    btns.push(scope ? h('a', { class: 'button', href: '#/openings' }, icon('book'), 'Repertorio') : h('a', { class: 'button', href: '#/puzzles' }, 'Menú'));
    actions.replaceChildren(...btns);
  }

  function hint() {
    if (!st || st.done) return;
    st.hinted = true;
    const exp = P.moves[st.step];
    board.setMarks({ [exp.slice(0, 2)]: 'hint' });
    if (!st.failed) { st.failed = true; record(false); }
  }

  async function showSolution() {
    if (!st || st.done) return;
    if (!st.failed) { st.failed = true; record(false); }
    st.busy = true;
    while (st.step < P.moves.length) {
      const before = st.chess.fen();
      const m = tryMove(st.chess, P.moves[st.step]);
      if (!m) break;
      board.setPosition(st.chess.fen(), { lastMove: m, animate: m });
      soundForMove(m, st.chess);
      ex.push(st.chess.fen(), m, moveNote(before, m));
      st.step++;
      await new Promise((r) => setTimeout(r, 650));
      if (destroyed) return;
    }
    finishPuzzle(false);
  }

  async function onUserMove(from, to, promotion) {
    if (!st || st.done || st.busy) return;
    const expected = P.moves[st.step];
    const test = new Chess(st.chess.fen());
    const m = tryMove(test, { from, to, promotion });
    if (!m) return;
    const uci = m.from + m.to + (m.promotion || '');
    let ok = uci === expected || test.isCheckmate();
    // puzzles de tus partidas: acepta jugadas igual de buenas
    if (!ok && P.startUser) {
      st.busy = true;
      msg.lastChild.textContent = 'Comprobando…';
      const [rb, ra] = [await engine.analyse(st.chess.fen(), { depth: 12 }), await engine.analyse(test.fen(), { depth: 12 })];
      st.busy = false;
      if (rb?.lines[0] && ra?.lines[0]) ok = winPct(evalToCp(rb.lines[0])) - winPct(-evalToCp(ra.lines[0])) < 5;
    }
    if (!ok) {
      playSound('bad');
      board.setPosition(test.fen(), { lastMove: m });
      board.setMarks({ [m.to]: 'bad' });
      msg.lastChild.textContent = 'No es eso. ' + (mode === 'rush' ? '' : 'Inténtalo de nuevo.');
      if (!st.failed) { st.failed = true; record(false); }
      if (mode === 'rush') { setTimeout(() => fail(false), 600); return; }
      st.busy = true;
      setTimeout(() => { if (destroyed || !st) return; st.busy = false; ex.toLive(); board.setPosition(st.chess.fen()); board.setMarks({}); }, 700);
      return;
    }
    const before = st.chess.fen();
    tryMove(st.chess, { from, to, promotion });
    st.step++;
    ex.push(st.chess.fen(), m, moveNote(before, m));
    board.setPosition(st.chess.fen(), { lastMove: m });
    board.setMarks({ [m.to]: 'great' });
    soundForMove(m, st.chess);
    if (st.step >= P.moves.length || st.chess.isCheckmate()) return finishPuzzle(!st.failed);
    msg.lastChild.textContent = '¡Bien! Sigue…';
    st.busy = true;
    setTimeout(() => {
      if (destroyed || !st) return;
      const rb = st.chess.fen();
      const r = tryMove(st.chess, P.moves[st.step]);
      st.step++;
      st.busy = false;
      if (r) ex.push(st.chess.fen(), r, moveNote(rb, r));
      board.setPosition(st.chess.fen(), { lastMove: r, animate: r });
      board.setMarks({});
      soundForMove(r, st.chess);
      if (st.step >= P.moves.length) finishPuzzle(!st.failed);
    }, 400);
  }

  let recorded = null;
  async function record(ok) {
    const rated = mode === 'rated' || mode === 'theme' || mode === 'opening';
    recorded = await recordAttempt(P, ok, { rated: rated && !P.custom, srsKey: P.custom ? P.id : null });
    if (mode === 'review') recorded = null;
  }

  /** Qué hace cada jugada de la solución (para entender por qué es así). */
  function moveNote(before, m) {
    const mine = m.color === st?.userColor;
    const w = whyMove(before, [m.from + m.to + (m.promotion || '')]);
    return `<p>${mine ? 'Tú' : 'El rival'}: <strong>${fmtSan(m.san)}</strong>${w ? ' — ' + w : ''}.</p>`;
  }
  function solutionWhy() {
    const c = new Chess(P.fen);
    const me = P.startUser ? c.turn() : (c.turn() === 'w' ? 'b' : 'w');
    const mat = (ch) => ch.board().flat().reduce((t, p) => t + (p ? (p.color === me ? 1 : -1) * VALUES[p.type] : 0), 0);
    let start = null;
    const items = [];
    P.moves.forEach((u, i) => {
      const before = c.fen();
      const m = tryMove(c, u);
      if (!m) return;
      const mine = P.startUser ? i % 2 === 0 : i % 2 === 1;
      if (!mine) return;
      if (start == null) start = mat(new Chess(before));
      const bits = [];
      if (c.isCheckmate()) bits.push('da jaque mate');
      else {
        if (m.captured) bits.push(`captura ${PIECE_ARTICLE[m.captured]} ${PIECE_NAMES[m.captured]}`);
        const w = whyMove(before, [u]);
        if (w && !(m.captured && w.startsWith('captura'))) bits.push(w);
        else if (c.inCheck() && !bits.length) bits.push('da jaque');
      }
      const reply = P.moves[i + 1] ? uciLineToSan(c.fen(), [P.moves[i + 1]], 1)[0] : null;
      items.push(h('li', {}, h('strong', {}, fmtSan(m.san)), bits.length ? ' ' + bits.join(' y ') : '', reply ? ` → el rival responde ${fmtSan(reply)}` : ''));
    });
    if (!items.length) return '';
    // resultado de toda la combinación
    const gain = start == null ? 0 : mat(c) - start;
    const result = c.isCheckmate() ? 'Resultado: **jaque mate**.' : gain > 0 ? `Resultado: ganas ${materialWord(gain)}.` : '';
    const th = P.themes.find((t) => THEMES[t] && !/^(middlegame|endgame|opening|advantage|crushing|equality)$/.test(t));
    return h('div', { class: 'why-box' },
      h('div', { class: 'small' }, h('strong', {}, '¿Por qué esta solución?')),
      th ? h('p', { class: 'small', html: rich(`**${themeName(th)}:** ${themeDesc(th)}`) }) : '',
      h('ol', { class: 'small' }, ...items),
      result ? h('p', { class: 'small', html: rich(result) }) : '',
      mode !== 'rush' ? h('p', { class: 'muted small' }, 'Para ver por qué otra jugada no funciona, vuelve a la posición del puzzle (⏮ o ←) y juégala: el motor responde y el profesor te lo explica.') : '');
  }

  async function finishPuzzle(success) {
    st.done = true;
    if (mode !== 'rush') ex.setFree(true);
    if (mode === 'rush') {
      if (success) { rush.score++; playSound('good'); }
      header();
      setTimeout(nextPuzzle, 300);
      return;
    }
    if (success) { playSound('good'); await record(true); }
    const themes = P.themes.filter((t) => THEMES[t]).map(themeName).join(' · ');
    const delta = recorded ? recorded.after - recorded.before : null;
    msg.replaceChildren(
      h('div', { class: 'coach-title ' + (success ? 'good' : 'bad') }, icon(success ? 'check' : 'x'), success ? '¡Resuelto!' : 'Puzzle fallado'),
      delta != null ? h('p', {}, `Rating: ${recorded.after} (${delta >= 0 ? '+' : ''}${delta})`) : '',
      h('p', { class: 'muted' }, P.custom ? 'Posición de una partida tuya' : `Puzzle de ${P.rating}${themes ? ' · ' + themes : ''}`),
      h('p', { class: 'muted small' }, 'Solución: ' + fmtLine(P.fen, uciLineToSan(P.fen, P.moves))),
      solutionWhy(),
      !success && mode !== 'review' ? h('p', { class: 'small' }, 'Lo volverás a ver en el repaso.') : '',
    );
    actionsDone();
  }

  function fail(skip) {
    if (mode !== 'rush') return;
    if (!st.failed && skip) { st.failed = true; }
    rush.strikes++;
    header();
    if (rush.strikes >= 3) return endRush();
    nextPuzzle();
  }

  async function endRush() {
    if (rush.over) return;
    rush.over = true;
    clearInterval(rushTimer);
    if (st) st.done = true;
    const record = await setRushBest(rush.score);
    msg.replaceChildren(h('div', { class: 'coach-title' }, icon('zap'), 'Fin de la contrarreloj'),
      h('p', { class: 'big' }, `${rush.score} puzzles`), record ? h('p', { class: 'hl' }, icon('trophy'), '¡Nuevo récord!') : '');
    actions.replaceChildren(h('button', { class: 'primary', onclick: () => viewPuzzlePlay(root, params) }, 'Otra vez'), h('a', { class: 'button', href: '#/puzzles' }, 'Menú'));
  }

  if (rush) {
    msg.replaceChildren(h('div', { class: 'coach-title' }, icon('zap'), 'Contrarreloj'), h('p', {}, 'Resuelve todos los puzzles que puedas en 3 minutos. Empiezan fáciles y se ponen difíciles. Tres fallos y se acaba.'));
    actions.replaceChildren(h('button', { class: 'primary', onclick: () => {
      rush.started = true;
      rush.end = Date.now() + 180000;
      rushTimer = setInterval(() => { header(); if (Date.now() >= rush.end) endRush(); }, 250);
      nextPuzzle();
    } }, 'Empezar'));
    header();
  } else nextPuzzle();

  return () => { destroyed = true; clearInterval(rushTimer); ex.destroy(); };
}
