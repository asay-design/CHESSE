// Entrenador de repertorio (estilo Chessable): aprende cada línea con flechas
// y explicaciones, repásala de memoria con repetición espaciada y juega desde
// el final de la línea contra el bot.
import { Chess, h, tryMove, playSound, soundForMove, uid, uciLineToSan } from '../util.js';
import { Board } from '../board.js';
import { icon } from '../icons.js';
import { rich } from '../learn/player.js';
import { REPERTOIRE, findLine } from '../learn/content/aperturas.js';
import { store, settings, listGames } from '../store.js';
import { matchGame } from '../book.js';
import { addActivity } from '../learn/progress.js';
import { san as fmtSan } from '../notation.js';
import { newGame } from './play.js';

const KEY = 'openings:state';
const DAY = 86400000;
const BOXES = [1, 3, 7, 14, 30, 60];

async function getState() { return (await store.get(KEY)) || { lines: {} }; }
async function saveState(s) { await store.set(KEY, s); }

export async function dueLines() {
  const s = await getState();
  const now = Date.now();
  return Object.entries(s.lines).filter(([, v]) => v.learned && v.due <= now).map(([id]) => id);
}

function lineStatus(st, id) {
  const v = st.lines[id];
  if (!v?.learned) return { label: 'Nueva', cls: 'new' };
  if (v.due <= Date.now()) return { label: 'Toca repasar', cls: 'due' };
  const days = Math.ceil((v.due - Date.now()) / DAY);
  return { label: `Repaso en ${days} ${days === 1 ? 'día' : 'días'}`, cls: 'ok' };
}

// ---------------------------------------------------------------- estadísticas
/** Resultados y desviaciones de tus partidas, agrupados por repertorio y línea. */
export async function openingStats() {
  const out = {};
  for (const g of await listGames()) {
    if (g.startFen || !g.userColor || !g.moves?.length) continue;
    const m = matchGame(g.moves, g.userColor);
    if (!m) continue;
    const r = (out[m.rep.id] ||= { games: 0, w: 0, d: 0, l: 0, lines: {}, devs: {}, rivalDevs: 0, openErr: 0, analysed: 0 });
    const won = (g.result === '1-0' && g.userColor === 'w') || (g.result === '0-1' && g.userColor === 'b');
    const res = g.result === '1/2-1/2' ? 'd' : won ? 'w' : 'l';
    r.games++; r[res]++;
    const L = (r.lines[m.ambiguous ? '_' + m.depth : m.line.id] ||= { name: m.ambiguous ? `Tras ${moveNo(m.depth - 1)}${fmtSan(m.line.plies[m.depth - 1].san)} (antes de elegir variante)` : m.line.name, games: 0, w: 0, d: 0, l: 0 });
    L.games++; L[res]++;
    if (m.deviation?.by === 'tú') {
      const played = uciLineToSan(undefined, g.moves.slice(0, m.deviation.ply + 1)).at(-1);
      const k = `${m.deviation.ply}|${played}|${m.deviation.expected}`;
      (r.devs[k] ||= { ply: m.deviation.ply, played, expected: m.deviation.expected, line: m.line, n: 0 }).n++;
    } else if (m.deviation) r.rivalDevs++;
    if (g.analysis?.moves) {
      r.analysed++;
      if (g.analysis.moves.some((x, i) => i < 24 && x.color === g.userColor && (x.cls === 'error' || x.cls === 'grave'))) r.openErr++;
    }
  }
  return out;
}

const moveNo = (ply) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '…' : '.'}`;

function statsBlock(rep, r) {
  if (!r?.games) return h('p', { class: 'muted small' }, 'Aún no hay partidas tuyas con este repertorio. Juega con «Mi repertorio» y aquí verás tus resultados por línea.');
  const pct = Math.round((100 * (r.w + r.d / 2)) / r.games);
  const devs = Object.values(r.devs).sort((a, b) => b.n - a.n);
  const lines = Object.values(r.lines).sort((a, b) => b.games - a.games).slice(0, 4);
  return h('div', { class: 'rep-stats' },
    h('p', { class: 'small' }, h('strong', {}, `${r.games} ${r.games === 1 ? 'partida' : 'partidas'}`), ` · ${r.w} ${r.w === 1 ? 'ganada' : 'ganadas'}, ${r.d} tablas, ${r.l} ${r.l === 1 ? 'perdida' : 'perdidas'} · `, h('span', { class: 'hl' }, `${pct} %`),
      r.analysed ? ` · errores en la apertura en ${r.openErr} de ${r.analysed} analizadas` : ''),
    h('div', { class: 'stat-lines' }, ...lines.map((L) => h('div', { class: 'stat-line' },
      h('span', { class: 'grow' }, L.name), h('span', { class: 'muted small' }, `${L.games} · ${L.w}-${L.d}-${L.l}`)))),
    devs.length
      ? h('p', { class: 'small' }, icon('book'), ` Te has salido de la teoría ${devs.reduce((a, d) => a + d.n, 0)} ${devs.length === 1 && devs[0].n === 1 ? 'vez' : 'veces'}. La más repetida: en la jugada ${moveNo(devs[0].ply)} jugaste `,
        h('strong', {}, fmtSan(devs[0].played)), ' en vez de ', h('strong', {}, fmtSan(devs[0].expected)), devs[0].n > 1 ? ` (${devs[0].n} veces). ` : '. ',
        h('a', { href: `#/openings/${'review'}/${devs[0].line.id}` }, 'Repasar esa línea'))
      : h('p', { class: 'small muted' }, 'Nunca te has salido de la teoría. ¡Bien!'),
    r.rivalDevs ? h('p', { class: 'small muted' }, `En ${r.rivalDevs} ${r.rivalDevs === 1 ? 'partida' : 'partidas'} fue el rival quien se salió de tus líneas.`) : '');
}

// ---------------------------------------------------------------- portada
export async function viewOpenings(root) {
  const st = await getState();
  const stats = await openingStats();
  const cards = Object.values(REPERTOIRE).map((rep) => {
    const learned = rep.lines.filter((l) => st.lines[l.id]?.learned).length;
    const due = rep.lines.filter((l) => lineStatus(st, l.id).cls === 'due');
    const next = rep.lines.find((l) => !st.lines[l.id]?.learned);
    return h('div', { class: 'card rep' },
      h('div', { class: 'unit-head' },
        h('span', { class: 'unit-ic' }, icon('book')),
        h('div', { class: 'grow' }, h('div', { class: 'muted small' }, rep.color === 'w' ? 'Con blancas' : 'Con negras'), h('h3', {}, rep.name), h('div', { class: 'muted small' }, rep.desc)),
        h('span', { class: 'muted small' }, `${learned}/${rep.lines.length}`)),
      h('div', { class: 'meter' }, h('span', { style: { width: Math.round((100 * learned) / rep.lines.length) + '%' } })),
      h('div', { class: 'actions' },
        next ? h('a', { class: 'button primary', href: `#/openings/learn/${next.id}` }, icon('plus'), 'Aprender: ' + next.name) : h('span', { class: 'hl' }, icon('trophy'), ' Todas las líneas aprendidas'),
        due.length ? h('a', { class: 'button', href: `#/openings/review/${rep.id}` }, icon('repeat'), 'Repasar', h('b', { class: 'pill' }, due.length)) : '',
        h('button', { title: 'Partida completa: el bot juega las líneas de este repertorio', onclick: () => playRep(rep.id) }, icon('pawn'), 'Jugar contra el bot')),
      h('details', { class: 'rep-stats-wrap' }, h('summary', {}, icon('chart'), ' Tus partidas con este repertorio', stats[rep.id]?.games ? h('b', { class: 'pill' }, stats[rep.id].games) : ''), statsBlock(rep, stats[rep.id])),
      ...rep.chapters.map((ch) => {
        const ls = rep.lines.filter((l) => l.chapter === ch.id);
        const done = ls.filter((l) => st.lines[l.id]?.learned).length;
        return h('details', { class: 'chapter', open: ls.some((l) => lineStatus(st, l.id).cls === 'due') || (done > 0 && done < ls.length) },
          h('summary', {},
            h('span', { class: 'grow' }, h('strong', {}, ch.name), h('span', { class: 'muted small' }, ' · ' + ch.desc)),
            h('span', { class: 'muted small' }, `${done}/${ls.length}`)),
          h('div', { class: 'actions' },
            h('a', { class: 'button', href: `#/learn/lesson/curso-${ch.id}` }, icon('cap'), 'Lección del curso'),
            h('a', { class: 'button', href: `#/puzzles/play?mode=opening&op=${ch.id}`, title: 'Tácticas de partidas reales de este capítulo' }, icon('puzzle'), 'Puzzles')),
          h('div', { class: 'lnodes' }, ...ls.map((l) => {
            const s = lineStatus(st, l.id);
            return h('div', { class: 'lnode line-' + s.cls },
              h('span', { class: 'lcircle' }, s.cls === 'new' ? icon('plus') : s.cls === 'due' ? icon('repeat') : icon('check')),
              h('span', { class: 'ltext' }, h('strong', {}, l.name, l.alt ? h('span', { class: 'muted small' }, ' · alternativa') : ''), h('span', { class: 'muted small' }, s.label)),
              h('a', { class: 'button', href: `#/openings/${st.lines[l.id]?.learned ? 'review' : 'learn'}/${l.id}`, title: 'Practicar' }, icon('target')),
              h('button', { title: 'Jugar desde el final de la línea contra el bot', onclick: () => playFrom(l.id) }, icon('pawn')));
          })));
      }));
  });
  root.replaceChildren(h('div', { class: 'learn' },
    h('div', { class: 'card' }, h('h2', {}, icon('book'), 'Tu repertorio'),
      h('p', { class: 'muted' }, 'Aprende cada línea una vez con ayuda; después repásala de memoria. Las líneas que fallas vuelven antes; las que dominas, cada vez más tarde.')),
    ...cards));
}

/** Partida completa contra el bot siguiendo el libro del repertorio. */
export async function playRep(repId) {
  const g = newGame({ level: settings.get('botLevel'), userColor: REPERTOIRE[repId].color, time: 'inf', tc: null, coach: settings.get('coach') === 'on', rep: repId });
  await store.set('current', g);
  location.hash = '#/play';
}

/** Partida completa en la que el bot juega solo esta línea (y después sigue por su cuenta). */
export async function playLine(lineId) {
  const { rep } = findLine(lineId);
  const g = newGame({ level: settings.get('botLevel'), userColor: rep.color, time: 'inf', tc: null, coach: settings.get('coach') === 'on', rep: rep.id, line: lineId });
  await store.set('current', g);
  location.hash = '#/play';
}

/** Siguiente línea del repertorio tras `lineId` (al aprender, la siguiente sin aprender). */
function nextLine(lineId, st, preferNew) {
  const { rep } = findLine(lineId);
  const i = rep.lines.findIndex((l) => l.id === lineId);
  if (preferNew) {
    const n = [...rep.lines.slice(i + 1), ...rep.lines.slice(0, i)].find((l) => !st.lines[l.id]?.learned);
    if (n) return n;
  }
  return rep.lines[i + 1] || null;
}
const lineHref = (l, st) => `#/openings/${st.lines[l.id]?.learned ? 'review' : 'learn'}/${l.id}`;

/** Empieza una partida contra el bot desde el final de una línea. */
export async function playFrom(lineId) {
  const { rep, line } = findLine(lineId);
  const startFen = line.plies.at(-1).fenAfter;
  const level = settings.get('botLevel');
  const g = {
    id: uid(), level, botId: null, userColor: rep.color, time: 'inf', moves: [], startedAt: Date.now(), undos: 0, hints: 0, coachSaves: 0,
    coach: settings.get('coach') === 'on', tc: null, clocks: null, inc: 0, startFen, opening: line.name,
  };
  await store.set('current', g);
  location.hash = '#/play';
}

// ---------------------------------------------------------------- sesión
export async function viewTrain(root, mode, id) {
  let lines;
  if (mode === 'review' && REPERTOIRE[id]) {
    const due = new Set(await dueLines());
    lines = REPERTOIRE[id].lines.filter((l) => due.has(l.id)).map((l) => l.id);
    if (!lines.length) { location.hash = '#/openings'; return; }
  } else lines = [id];
  let alive = true;
  const results = [];
  (async () => {
    for (const lid of lines) {
      if (!alive) return;
      const r = await trainLine(root, lid, mode === 'learn' ? 'learn' : 'review', () => alive);
      if (!r) return;
      results.push(r);
    }
    if (!alive) return;
    const st = await getState();
    const lines2 = results.map((r) => {
      const v = (st.lines[r.id] ||= { box: 0, due: 0, learned: false });
      if (mode === 'learn' && !v.learned) { v.learned = true; v.box = 0; v.due = Date.now() + DAY; }
      else if (r.errors === 0) { v.box = Math.min(BOXES.length - 1, v.box + 1); v.due = Date.now() + BOXES[v.box] * DAY; }
      else { v.box = 0; v.due = Date.now() + DAY; }
      return `${r.errors === 0 ? '✔' : '✖'} **${findLine(r.id).line.name}**${r.errors ? ` · ${r.errors} ${r.errors === 1 ? 'fallo' : 'fallos'}` : ''} · vuelve en ${BOXES[v.box]} ${BOXES[v.box] === 1 ? 'día' : 'días'}`;
    });
    await saveState(st);
    await addActivity('lessons', 10 * results.length);
    const last = results.at(-1).id;
    const { line: lastLine } = findLine(last);
    const next = nextLine(last, st, mode === 'learn');
    root.replaceChildren(h('div', { class: 'card result-card pass' },
      h('div', { class: 'rc-icon' }, icon('book')),
      h('h2', {}, mode === 'learn' ? 'Línea aprendida' : 'Repaso terminado'),
      ...lines2.map((l) => h('p', { html: rich(l) })),
      next ? h('div', { class: 'actions center' },
        h('a', { class: 'button primary', href: lineHref(next, st) }, 'Siguiente línea: ' + next.name, icon('next'))) : '',
      h('div', { class: 'actions center' },
        h('button', { onclick: () => playLine(last), title: 'Partida completa: el bot juega esta línea desde la primera jugada' }, icon('pawn'), 'Jugar la línea contra el bot'),
        h('button', { onclick: () => playFrom(last), title: 'El bot empieza desde la posición final de la línea' }, icon('pawn'), 'Jugar desde el final'),
        h('a', { class: 'button', href: `#/puzzles/play?mode=opening&op=${lastLine.chapter}`, title: 'Tácticas de partidas reales de este capítulo' }, icon('puzzle'), 'Puzzles de esta apertura')),
      h('div', { class: 'actions center' },
        h('button', { onclick: () => viewTrain(root, 'review', last) }, icon('repeat'), 'Otra vez'),
        h('a', { class: 'button', href: '#/openings' }, icon('book'), 'Repertorio'))));
  })();
  return () => { alive = false; };
}

function trainLine(root, lineId, mode, alive) {
  const { rep, line } = findLine(lineId);
  const wrap = h('div', { class: 'board-wrap' });
  const panel = h('div', { class: 'lesson-panel card' });
  const bar = h('div', { class: 'bar' });
  const nav = h('div', { class: 'nav' });
  const skip = h('a', { class: 'button', title: 'Pasar a la siguiente línea' }, icon('next'));
  getState().then((st) => { const n = nextLine(lineId, st, mode === 'learn'); if (n) { skip.href = lineHref(n, st); skip.title = 'Siguiente línea: ' + n.name; } else skip.hidden = true; });
  root.replaceChildren(h('div', { class: 'session' },
    h('div', { class: 'session-head' },
      h('a', { class: 'button', href: '#/openings', title: 'Salir' }, icon('x')),
      h('div', { class: 'grow' }, h('div', { class: 'stitle' }, `${rep.name} · ${line.name}${mode === 'learn' ? ' · aprender' : ' · repaso'}`), h('div', { class: 'progress' }, bar)),
      skip),
    h('div', { class: 'layout' }, h('div', { class: 'board-col' }, wrap, nav), h('div', { class: 'side-col' }, panel))));
  const chess = new Chess();
  let expect = null;
  let resolveMove = null;
  // posiciones ya jugadas de la línea, para ir hacia atrás (flechas, rueda o botones)
  const hist = [{ fen: chess.fen(), last: null, html: '<p class="muted">Posición inicial.</p>' }];
  let view = null, stash = null;
  const board = new Board(wrap, {
    orientation: rep.color,
    movable: () => (expect && view == null ? rep.color : null),
    onMove: (from, to, promotion) => resolveMove?.({ from, to, promotion }),
  });
  board.setPosition(chess.fen());
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const say = (html) => { panel.innerHTML = html; };
  const record = (m, html) => { hist.push({ fen: chess.fen(), last: m, html }); renderNav(); };

  function renderNav() {
    const n = hist.length - 1, cur = view ?? n;
    nav.replaceChildren(
      h('button', { onclick: () => goTo(0), disabled: cur === 0, title: 'Inicio (↑)' }, icon('first')),
      h('button', { onclick: () => goTo(cur - 1), disabled: cur === 0, title: 'Anterior (←)' }, icon('prev')),
      h('button', { onclick: () => goTo(cur + 1), disabled: cur === n, title: 'Siguiente (→)' }, icon('next')),
      h('button', { onclick: () => goTo(n), disabled: cur === n, title: 'Posición actual (↓)' }, icon('last')),
    );
  }
  function exitView() {
    if (view == null) return;
    view = null;
    wrap.classList.remove('viewing');
    board.setPosition(chess.fen(), { lastMove: hist.at(-1).last });
    board.setArrows(stash.arrows);
    panel.innerHTML = stash.html;
    stash = null;
    renderNav();
  }
  function goTo(k) {
    const n = hist.length - 1;
    k = Math.max(0, Math.min(n, k));
    if (k === n) { exitView(); return; }
    if (k === view) return;
    if (view == null) { stash = { arrows: board.arrows, html: panel.innerHTML }; board.setArrows([]); }
    const fwd = k === (view ?? n) + 1;
    view = k;
    wrap.classList.add('viewing');
    const e = hist[k];
    board.setPosition(e.fen, { lastMove: e.last, animate: fwd ? e.last : null });
    if (fwd && e.last) soundForMove(e.last, new Chess(e.fen));
    panel.innerHTML = e.html + '<p class="muted small view-hint">Estás viendo una jugada anterior. Pulsa → o ⏭ para volver.</p>';
    renderNav();
  }
  const onKey = (e) => {
    if (!alive() || !wrap.isConnected) { window.removeEventListener('keydown', onKey); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = hist.length - 1, cur = view ?? n;
    if (e.key === 'ArrowLeft') goTo(cur - 1);
    else if (e.key === 'ArrowRight') goTo(cur + 1);
    else if (e.key === 'ArrowUp' || e.key === 'Home') goTo(0);
    else if (e.key === 'ArrowDown' || e.key === 'End') goTo(n);
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  let wheelAcc = 0;
  wrap.addEventListener('wheel', (e) => {
    if (e.ctrlKey || hist.length < 2) return;
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (Math.sign(d) !== Math.sign(wheelAcc)) wheelAcc = 0;
    wheelAcc += d;
    if (Math.abs(wheelAcc) < 50) return;
    const step = Math.sign(wheelAcc);
    wheelAcc = 0;
    goTo((view ?? hist.length - 1) + step);
  }, { passive: false });
  renderNav();

  return (async () => {
    let errors = 0;
    for (const p of line.plies) {
      if (!alive()) return null;
      bar.style.width = (100 * p.ply) / line.plies.length + '%';
      if (p.color !== rep.color) {
        await sleep(mode === 'learn' ? 700 : 450);
        if (!alive()) return null;
        exitView(); // si estabas mirando jugadas anteriores, vuelves a la línea
        const m = tryMove(chess, p.uci);
        board.setPosition(chess.fen(), { lastMove: m, animate: m });
        soundForMove(m, chess);
        say(rich(`**${fmtSan(p.san)}** · ${p.comment}`));
        record(m, rich(`**${fmtSan(p.san)}** · ${p.comment}`));
        continue;
      }
      // tu jugada
      const prev = panel.innerHTML;
      const showArrow = mode === 'learn';
      if (showArrow) {
        board.setArrows([{ from: p.from, to: p.to, color: 'var(--good)' }]);
        say(prev + `<p>${rich(`Juega **${fmtSan(p.san)}**: ${p.comment}`)}</p>`);
      } else say(prev + '<p class="muted">¿Qué juegas aquí?</p>');
      let tries = 0;
      for (;;) {
        expect = p;
        const mv = await new Promise((r) => { resolveMove = r; });
        expect = null;
        if (!alive()) return null;
        const test = new Chess(chess.fen());
        const m = tryMove(test, mv);
        if (!m) continue;
        if (m.from + m.to + (m.promotion || '') === p.uci) break;
        tries++;
        playSound('bad');
        board.setPosition(test.fen(), { lastMove: m });
        await sleep(600);
        exitView();
        board.setPosition(chess.fen(), { lastMove: chess.history({ verbose: true }).at(-1) || null });
        board.setArrows([{ from: p.from, to: p.to, color: 'var(--good)' }]);
        say(prev + `<p class="fb bad">${rich(`${fmtSan(m.san)} no es tu jugada. En tu repertorio aquí se juega **${fmtSan(p.san)}**: ${p.comment}`)}</p>`);
      }
      if (tries) errors++;
      const m = tryMove(chess, p.uci);
      board.setArrows([]);
      board.setPosition(chess.fen(), { lastMove: m });
      soundForMove(m, chess);
      if (!tries) playSound('good');
      say(rich(`✔ **${fmtSan(p.san)}** · ${p.comment}`));
      record(m, rich(`**${fmtSan(p.san)}** · ${p.comment}`));
    }
    bar.style.width = '100%';
    await sleep(700);
    window.removeEventListener('keydown', onKey);
    return { id: lineId, errors };
  })();
}
