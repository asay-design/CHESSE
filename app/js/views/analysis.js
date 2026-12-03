// Pantalla de análisis post-partida.
import { Chess, h, moveRows, plyLabel, tryMove, winPct, evalToCp, formatEval, uciToMove, uciLineToSan, soundForMove, playSound } from '../util.js';
import { Board } from '../board.js';
import { analysisEngine } from '../engine.js';
import { analyseGame, replay, CLASSES } from '../analysis.js';
import { getGame, saveGame, settings } from '../store.js';
import { addCustomToReview } from '../puzzles.js';
import { san as fmtSan, line as fmtLine } from '../notation.js';
import { icon } from '../icons.js';
import { TAG_LESSON } from '../teacher.js';
import { findLesson } from '../learn/course.js';
import { gameInsights, repertoireCheck } from '../insights.js';
import { rich } from '../learn/player.js';
import { threatOf, ifAccepts, isSacrifice, temptations } from '../probe.js';
import { positionReport } from '../evalterms.js';
import { weaknesses, rivalPlan } from '../rival.js';
import { verifyPlans, whyNotPlan } from '../plans.js';

function lessonLink(id) {
  const l = id && findLesson(id);
  return l ? h('a', { class: 'lesson-link', href: `#/learn/lesson/${id}` }, icon('cap'), `Lección: ${l.title}`) : '';
}

export async function viewAnalysis(root, id) {
  const game = await getGame(id);
  if (!game) { root.replaceChildren(h('div', { class: 'card' }, 'Partida no encontrada.')); return; }
  const { fens, moves } = replay(game);
  let idx = fens.length - 1; // posición mostrada (0 = inicial)
  let A = game.analysis;
  let showBest = true;
  let mode = 'main'; // main | retry | explore
  let retry = null;
  let explore = null;
  let token = null;
  let liveToken = null;
  const engine = await analysisEngine();
  const user = game.userColor;
  // el profesor de estrategia: estructuras, final y repertorio (reglas sobre la posición)
  const INS = user ? gameInsights(fens, user) : null;
  const REP = repertoireCheck(game);
  const lessonBtn = (id) => lessonLink(id);
  const goBtn = (ply, label = 'Ver posición') => h('a', { href: '#', onclick: (e) => { e.preventDefault(); go(ply); } }, icon('eye'), label);
  function repertoireCard() {
    if (!REP) return '';
    const { line, deviation: dv } = REP;
    const moveLabel = (ply) => plyLabel(game.startFen, ply);
    let text;
    if (dv?.by === 'tú') text = `En **${moveLabel(dv.ply)}** te saliste de tu repertorio (**${line.name}**): jugaste **${fmtSan(A?.moves[dv.ply]?.san || dv.played)}** y tu línea dice **${fmtSan(dv.expected)}**. ${line.plies[dv.ply].comment}`;
    else if (dv) text = `Seguiste tu repertorio (**${line.name}**) hasta que el rival jugó **${fmtSan(A?.moves[dv.ply]?.san || dv.played)}** en ${moveLabel(dv.ply)} (tu línea esperaba ${fmtSan(dv.expected)}). Desde ahí ya no había libro.`;
    else if (REP.complete) text = `Jugaste la línea **${line.name}** completa, sin salirte de la teoría. ¡Bien!`;
    else text = `La partida siguió tu repertorio (**${line.name}**) hasta donde llegó.`;
    return h('div', { class: 'tip' + (dv?.by === 'tú' ? ' warn' : '') },
      h('div', { class: 'coach-title' }, icon('book'), 'Tu repertorio'),
      h('div', { html: rich(text) }),
      h('div', { class: 'tip-links' },
        dv ? goBtn(dv.ply + 1) : '',
        h('a', { href: `#/openings/review/${line.id}` }, icon('repeat'), 'Repasar la línea'),
        game.id ? h('a', { href: `#/openings/tree/${REP.rep.id}?game=${game.id}`, title: 'Tu partida dibujada sobre el árbol del repertorio' }, icon('tree'), 'Ver en el árbol') : '',
        lessonBtn('curso-' + line.chapter)));
  }
  function insightCards() {
    if (!INS) return [];
    const out = [];
    for (const st of INS.structures) out.push(h('div', { class: 'tip' },
      h('div', { class: 'coach-title' }, icon('target'), st.title),
      h('div', {}, st.text),
      h('div', { class: 'tip-links' }, goBtn(st.ply), lessonBtn(st.lesson))));
    const e = INS.endgame;
    if (e) out.push(h('div', { class: 'tip' },
      h('div', { class: 'coach-title' }, icon('flag'), `Final (desde ${plyLabel(game.startFen, e.ply - 1)}): ${e.title}`),
      h('div', {}, e.text),
      h('div', { class: 'tip-links' }, goBtn(e.ply), lessonBtn(e.lesson))));
    return out;
  }

  const evalBar = h('div', { class: 'evalbar' }, h('div', { class: 'fill' }), h('span', { class: 'evtxt' }));
  const boardWrap = h('div', { class: 'board-wrap' });
  const header = h('div', { class: 'card summary' });
  const graph = h('div', { class: 'graph' });
  const coach = h('div', { class: 'coach' });
  const movesEl = h('div', { class: 'movelist analysis' });
  const nav = h('div', { class: 'nav' });
  const extra = h('div', { class: 'actions' });
  const report = h('div', { class: 'card report' });

  const board = new Board(boardWrap, {
    orientation: user || 'w',
    movable: () => (mode === 'retry' ? retry.color : mode === 'main' || mode === 'explore' ? 'both' : null),
    onMove: (from, to, promotion) => onBoardMove(from, to, promotion),
  });

  root.replaceChildren(h('div', { class: 'layout' },
    h('div', { class: 'board-col' }, h('div', { class: 'with-evalbar' }, evalBar, boardWrap), nav),
    h('div', { class: 'side-col' }, header, coach, graph, movesEl, extra, report)));

  nav.append(
    h('button', { onclick: () => go(0), title: 'Inicio' }, icon('first')),
    h('button', { onclick: () => go(idx - 1), title: 'Anterior' }, icon('prev')),
    h('button', { onclick: () => go(idx + 1), title: 'Siguiente' }, icon('next')),
    h('button', { onclick: () => go(fens.length - 1), title: 'Final' }, icon('last')),
    h('button', { onclick: () => board.flip(), title: 'Girar' }, icon('flip')),
    h('button', { class: 'toggle-best', onclick: (e) => { showBest = !showBest; e.currentTarget.classList.toggle('on', showBest); render(); }, title: 'Mostrar mejor jugada' }, icon('arrow')),
  );

  const onKey = (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') go(idx - 1);
    else if (e.key === 'ArrowRight') go(idx + 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(fens.length - 1);
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);

  function go(i) {
    if (mode !== 'main') stopModes();
    idx = Math.max(0, Math.min(fens.length - 1, i));
    render(true);
  }

  function stopModes() {
    mode = 'main'; retry = null; explore = null;
    if (liveToken) engine.cancel(liveToken);
  }

  function setEvalBar(ev) {
    const cp = ev ? (ev.mate === 0 ? ev.cp : evalToCp(ev)) : 0;
    const pct = winPct(cp ?? 0);
    const flipped = board.orientation === 'b';
    evalBar.classList.toggle('flipped', flipped);
    evalBar.firstChild.style.height = pct + '%';
    evalBar.lastChild.textContent = ev ? (ev.mate === 0 ? '#' : formatEval(ev)) : '';
  }

  function render(animate = false) {
    // tablero
    if (mode === 'main') {
      const m = moves[idx - 1];
      board.setPosition(fens[idx], { lastMove: m ? { from: m.from, to: m.to } : null, animate: animate && m ? m : null });
      const arrows = [];
      if (A && showBest && idx < fens.length - 1) {
        const best = A.bestLines[idx]?.[0];
        if (best) arrows.push({ from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--good)' });
      }
      board.setArrows(arrows);
      const info = A?.moves[idx - 1];
      board.setMarks(info && m ? { [m.to]: markFor(info.cls) } : {});
      setEvalBar(A?.evals[idx]);
    }
    renderHeader();
    renderCoach();
    renderMoves();
    renderGraph();
    renderExtra();
  }

  function markFor(cls) {
    if (cls === 'grave' || cls === 'error') return 'bad';
    if (cls === 'imprecision') return 'warn';
    if (cls === 'brillante' || cls === 'unica') return 'great';
    return null;
  }

  function badge(cls) {
    if (!cls) return '';
    const c = CLASSES[cls];
    return h('span', { class: 'badge c-' + cls, title: c.label }, c.icon ? icon(c.icon) : c.sym);
  }

  function renderHeader() {
    const title = h('div', { class: 'gtitle' }, `${game.white} vs ${game.black}`, h('span', { class: 'muted' }, ` · ${game.result}${game.termination ? ' (' + game.termination + ')' : ''}`));
    if (!A) {
      report.replaceChildren();
      report.hidden = true;
      header.replaceChildren(title, h('div', { class: 'progress', id: 'aprog' }, h('div', { class: 'bar' })), h('div', { class: 'muted', id: 'aprogtxt' }, 'Preparando análisis…'));
      return;
    }
    report.hidden = false;
    const acc = (c) => h('div', { class: 'acc' + (user === c ? ' me' : '') },
      h('div', { class: 'accval' }, A.accuracy[c] != null ? A.accuracy[c] + '%' : '–'),
      h('div', { class: 'muted' }, c === 'w' ? 'Precisión blancas' : 'Precisión negras'));
    const table = h('table', { class: 'counts' },
      h('tr', {}, h('th', {}, ''), h('th', {}, 'Blancas'), h('th', {}, 'Negras')),
      ...Object.keys(CLASSES).map((k) => h('tr', {}, h('td', {}, badge(k), ' ', CLASSES[k].label), h('td', {}, A.counts.w[k]), h('td', {}, A.counts.b[k]))));
    const side = user || 'w';
    const ph = A.phaseAcc[side];
    const phases = h('div', { class: 'phases' }, ...['apertura', 'medio', 'final'].map((p) =>
      h('div', {}, h('div', { class: 'muted' }, { apertura: 'Apertura', medio: 'Medio juego', final: 'Final' }[p]), h('strong', {}, ph[p] != null ? ph[p] + '%' : '–'))));
    const tips = A.tips[side] || [];
    report.replaceChildren(
      tips.length ? h('div', { class: 'tips' }, h('div', { class: 'coach-title' }, icon('target'), 'Qué practicar'),
        ...tips.map((t) => h('div', { class: 'tip' }, t.text, h('div', { class: 'tip-links' }, lessonLink(t.lesson), h('a', { href: `#/puzzles/play?mode=theme&theme=${t.theme}` }, icon('puzzle'), `Puzzles de ${t.themeName}`))))) : h('div', { class: 'coach-title' }, icon('trophy'), 'Sin errores destacables. ¡Buena partida!'),
      REP || INS?.structures.length || INS?.endgame ? h('div', { class: 'tips' }, h('div', { class: 'coach-title' }, icon('cap'), 'Apertura, planes y final'), repertoireCard(), ...insightCards()) : '',
      h('details', {}, h('summary', {}, 'Precisión por fases y tipos de jugada' + (user ? ' (tuyas)' : '')), phases, table),
    );
    header.replaceChildren(title,
      A.opening ? h('div', { class: 'muted' }, `${A.opening.eco} · ${A.opening.name}`) : '',
      h('div', { class: 'accrow' }, acc('w'), acc('b')),
      A.keyMoments.length ? h('div', { class: 'keym' }, h('span', { class: 'muted' }, 'Momentos clave: '),
        ...A.keyMoments.map((k) => h('button', { class: 'chip c-' + k.cls, onclick: () => go(k.i + 1) }, `${plyLabel(game.startFen, k.i)} ${fmtSan(A.moves[k.i].san)}`))) : '',
    );
  }

  function renderCoach() {
    if (mode === 'retry') return; // lo gestiona el modo
    if (mode === 'explore') return;
    if (!A) { coach.replaceChildren(); return; }
    if (idx === 0) {
      coach.replaceChildren(h('div', { class: 'coach-title' }, icon('cap'), 'Profesor'), h('p', {}, 'Recorre la partida con las flechas (también las del teclado). Te explicaré cada jugada.'));
      return;
    }
    const info = A.moves[idx - 1];
    const who = user ? (info.color === user ? 'Tu jugada' : 'Jugada del rival') : (info.color === 'w' ? 'Blancas' : 'Negras');
    const num = plyLabel(game.startFen, idx - 1) + ' ';
    coach.replaceChildren(
      h('div', { class: 'coach-title' }, badge(info.cls), ` ${who}: ${num}${fmtSan(info.san)} — ${CLASSES[info.cls].label}`),
      h('p', { html: rich(info.comment || '') }),
      (info.color === user || !user) && ['imprecision', 'error', 'grave'].includes(info.cls) ? lessonLink((info.tags || []).map((t) => TAG_LESSON[t]).find(Boolean)) : '',
      A.bestLines[idx - 1]?.length && info.cls !== 'mejor' && info.cls !== 'teorica'
        ? h('p', { class: 'muted' }, 'Mejor línea: ', fmtLine(fens[idx - 1], uciLineToSan(fens[idx - 1], A.bestLines[idx - 1], 6))) : '',
      REP?.deviation && REP.deviation.ply === idx - 1
        ? h('p', { class: 'rep-note', html: rich(REP.deviation.by === 'tú'
          ? `**Tu repertorio** (${REP.line.name}): aquí tocaba **${fmtSan(REP.deviation.expected)}**. ${REP.line.plies[idx - 1].comment}`
          : `**Fin del libro**: tu línea esperaba ${fmtSan(REP.deviation.expected)}; a partir de aquí, aplica los planes.`) }) : '',
      INS?.endgame && INS.endgame.ply === idx
        ? h('div', { class: 'rep-note' }, h('strong', {}, `Empieza el final: ${INS.endgame.title}. `), INS.endgame.text, ' ', lessonBtn(INS.endgame.lesson)) : '',
      probeBox(),
    );
  }

  // ---------- preguntas al motor (fase 9) ----------
  let probeSeq = 0;
  function probeBox() {
    const i = idx - 1;
    const fen = fens[i];
    const best = A.bestLines[i]?.[0];
    const played = moves[i].from + moves[i].to + (moves[i].promotion || '');
    const out = h('div', { class: 'probe-out' });
    const asks = [];
    const ask = (label, title, fn) => asks.push(h('button', { class: 'chip-btn', title, onclick: async (e) => {
      const seq = ++probeSeq;
      const btn = e.currentTarget;
      btn.disabled = true;
      out.replaceChildren(h('p', { class: 'muted small' }, 'Preguntando al motor…'));
      try {
        const res = await fn();
        if (seq !== probeSeq || idx !== i + 1) return; // ya estás en otra jugada
        const list = Array.isArray(res) ? res : res ? [res] : [];
        out.replaceChildren(...(list.length ? list.map((r) => h('p', { class: 'small', html: rich(r.text) })) : [h('p', { class: 'muted small' }, 'Nada que destacar aquí.')]));
        const arrows = list.map((r) => r.arrow).filter(Boolean);
        if (arrows.length) board.setArrows(arrows);
      } catch (err) { console.error(err); out.replaceChildren(h('p', { class: 'muted small' }, 'El motor no pudo responder.')); }
      finally { btn.disabled = false; }
    } }, label));
    if (best) {
      const bestSan = uciLineToSan(fen, [best])[0];
      ask(best === played ? '¿Qué amenaza esta jugada?' : `¿Qué amenazaba ${fmtSan(bestSan)}?`, 'Qué harías después si el rival no respondiera', () => threatOf(fen, best));
      if (isSacrifice(fen, best)) ask(`¿Y si acepta el sacrificio?`, `Qué pasa si el rival captura tras ${fmtSan(bestSan)}`, () => ifAccepts(fen, best));
    }
    if (played !== best && isSacrifice(fen, played)) ask('¿Y si aceptaba tu sacrificio?', 'Qué pasaba si el rival capturaba', () => ifAccepts(fen, played));
    ask('¿Capturas o jaques tentadores?', 'Las capturas y jaques que parecen buenos aquí pero no lo son', () => temptations(fen, { skip: [played] }));
    // fase 10: leer la posición y al rival, y planes que el motor confirma
    const me = user || moves[i].color;
    const now = fens[i + 1];
    ask('Leer la posición', 'Quién está mejor en cada aspecto: rey, piezas, peones, casillas…', async () => {
      const R = positionReport(now, me);
      return R.lines.length ? R.lines.map((l) => ({ text: (l.good ? '✔ ' : '✖ ') + l.text })) : [{ text: 'Posición equilibrada en todos los aspectos.' }];
    });
    ask('¿Qué quiere el rival?', 'Sus puntos débiles, su plan y cómo impedirlo', async () => {
      const W = weaknesses(now, me === 'w' ? 'b' : 'w').slice(0, 3).map((w) => ({ text: '• ' + w.text }));
      const P = await rivalPlan(now, me);
      return [...(P ? [{ text: P.text, arrow: P.arrow }] : []), ...(P?.prophylaxis ? [{ text: P.prophylaxis.text }] : []), ...(W.length ? [{ text: '**Sus puntos débiles:**' }, ...W] : [])];
    });
    const planFen = new Chess(now).turn() === me ? now : fen;
    ask('Planes', 'Planes típicos de esta posición que el motor confirma', async () => {
      const V = await verifyPlans(planFen);
      const ok = V.plans.filter((p) => p.ok).slice(0, 3);
      const bad = V.plans.filter((p) => !p.ok && p.line).slice(0, 1);
      const res = ok.map((p) => ({ text: `✔ **${p.name}** (${p.label}): ${p.idea}${p.why ? '; con esto ' + p.why : ''}.`, arrow: { from: p.move.slice(0, 2), to: p.move.slice(2, 4), color: 'var(--good)' } }));
      if (!ok.length && V.best) res.push({ text: `Ningún plan típico encaja: aquí manda la jugada concreta **${V.best.label}**.` });
      for (const p of bad) res.push({ text: `✖ ${p.name}: ${whyNotPlan(planFen, p)}` });
      return res;
    });
    return h('div', { class: 'probe' }, h('div', { class: 'small muted' }, icon('search'), ' Preguntas al motor'), h('div', { class: 'probe-asks' }, ...asks), out);
  }

  function renderMoves() {
    const rows = [];
    for (const r of moveRows(game.startFen, moves.length)) {
      const cell = (j) => {
        if (j == null || j >= moves.length) return h('span', { class: 'mv' }, j == null && r.w == null ? '…' : '');
        const info = A?.moves[j];
        return h('span', { class: 'mv' + (idx === j + 1 && mode === 'main' ? ' cur' : ''), onclick: () => go(j + 1) }, fmtSan(moves[j].san), ' ', info ? badge(info.cls) : '');
      };
      rows.push(h('div', { class: 'mrow' }, h('span', { class: 'num' }, r.num + '.'), cell(r.w), cell(r.b)));
    }
    movesEl.replaceChildren(...rows);
    const cur = movesEl.querySelector('.cur');
    if (cur) movesEl.scrollTop = cur.offsetTop - movesEl.clientHeight / 2;
  }

  function renderGraph() {
    if (!A) { graph.replaceChildren(); return; }
    const W = 600, H = 120;
    const n = A.evals.length;
    const pts = A.evals.map((e, i) => {
      const cp = e.mate === 0 ? e.cp : evalToCp(e);
      return [(i / Math.max(1, n - 1)) * W, H - (winPct(cp ?? 0) / 100) * H];
    });
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    const area = document.createElementNS(ns, 'path');
    area.setAttribute('d', `M0,${H} ` + pts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ` L${W},${H} Z`);
    area.setAttribute('class', 'g-white');
    const mid = document.createElementNS(ns, 'line');
    Object.entries({ x1: 0, x2: W, y1: H / 2, y2: H / 2, class: 'g-mid' }).forEach(([k, v]) => mid.setAttribute(k, v));
    svg.append(area, mid);
    A.moves.forEach((m, i) => {
      if (m.cls !== 'error' && m.cls !== 'grave' && m.cls !== 'brillante' && m.cls !== 'unica') return;
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', pts[i + 1][0]); c.setAttribute('cy', pts[i + 1][1]); c.setAttribute('r', 4);
      c.setAttribute('class', 'g-dot c-' + m.cls);
      svg.append(c);
    });
    const cur = document.createElementNS(ns, 'line');
    const x = pts[idx]?.[0] ?? 0;
    Object.entries({ x1: x, x2: x, y1: 0, y2: H, class: 'g-cur' }).forEach(([k, v]) => cur.setAttribute(k, v));
    svg.append(cur);
    svg.addEventListener('click', (e) => {
      const r = svg.getBoundingClientRect();
      go(Math.round(((e.clientX - r.left) / r.width) * (n - 1)));
    });
    graph.replaceChildren(svg);
  }

  function renderExtra() {
    const btns = [];
    const info = A?.moves[idx - 1];
    if (mode === 'main' && info && ['imprecision', 'error', 'grave'].includes(info.cls) && (!user || info.color === user)) {
      btns.push(h('button', { class: 'primary', onclick: () => startRetry(idx - 1) }, icon('repeat'), 'Reintentar esta jugada'));
    }
    if (mode !== 'main') btns.push(h('button', { onclick: () => { stopModes(); render(); } }, icon('back'), 'Volver a la partida'));
    if (A) btns.push(h('button', { onclick: () => reanalyse() }, icon('refresh'), 'Reanalizar'));
    btns.push(h('button', { onclick: () => { navigator.clipboard?.writeText(game.pgn); playSound('good'); } }, icon('copy'), 'Copiar PGN'));
    extra.replaceChildren(...btns);
  }

  // ---------- reintentar ----------
  function startRetry(i) {
    if (liveToken) engine.cancel(liveToken);
    mode = 'retry';
    idx = i + 1;
    retry = { i, color: moves[i].color, tries: 0 };
    board.setPosition(fens[i]);
    board.setArrows([]);
    board.setMarks({});
    setEvalBar(A.evals[i]);
    coach.replaceChildren(h('div', { class: 'coach-title' }, icon('repeat'), 'Reintentar'),
      h('p', {}, `En la partida se jugó ${fmtSan(moves[i].san)}. Busca una jugada mejor.`));
    renderMoves(); renderExtra();
  }

  async function checkRetry(from, to, promotion) {
    const i = retry.i;
    const c = new Chess(fens[i]);
    const m = tryMove(c, { from, to, promotion });
    if (!m) return;
    board.setPosition(c.fen(), { lastMove: m });
    const uci = m.from + m.to + (m.promotion || '');
    const best = A.bestLines[i]?.[0];
    let ok = uci === best;
    let note = '';
    if (!ok) {
      coach.lastChild.textContent = 'Comprobando…';
      const res = await engine.analyse(c.fen(), { depth: 12 });
      const after = res?.lines[0];
      const cpAfter = c.isCheckmate() ? 10000 : after ? -evalToCp(after) : 0;
      const ev = A.evals[i];
      const s = retry.color === 'w' ? 1 : -1;
      const cpBest = (ev.mate === 0 ? ev.cp : evalToCp(ev)) * s;
      const loss = winPct(cpBest) - winPct(cpAfter);
      ok = loss < 5;
      note = ok ? ' No es la jugada del motor, pero es igual de buena.' : '';
    }
    retry.tries++;
    if (ok) {
      playSound('good');
      board.setMarks({ [m.to]: 'great' });
      coach.lastChild.textContent = `¡Correcto! ${fmtSan(m.san)} es una buena jugada.${note}`;
      if (best) board.setArrows([{ from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--good)' }]);
      mode = 'done-retry';
    } else {
      playSound('bad');
      board.setMarks({ [m.to]: 'bad' });
      if (retry.tries >= 3 && best) {
        const bs = uciLineToSan(fens[i], [best])[0];
        coach.lastChild.textContent = `Tampoco. La mejor era ${fmtSan(bs)}.`;
        board.setArrows([{ from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--good)' }]);
        mode = 'done-retry';
      } else {
        coach.lastChild.textContent = `${fmtSan(m.san)} no mejora la posición. Prueba otra vez (${3 - retry.tries} intentos).`;
        setTimeout(() => { if (mode === 'retry') { board.setPosition(fens[i]); board.setMarks({}); } }, 900);
      }
    }
    renderExtra();
  }

  // ---------- exploración libre ----------
  function onBoardMove(from, to, promotion) {
    if (mode === 'retry') return checkRetry(from, to, promotion);
    if (mode === 'main') {
      // ¿coincide con la jugada de la partida?
      const next = moves[idx];
      if (next && next.from === from && next.to === to && (next.promotion || undefined) === (promotion || undefined)) { go(idx + 1); return; }
      mode = 'explore';
      explore = { base: idx, chess: new Chess(fens[idx]), sans: [] };
    }
    if (mode !== 'explore') return;
    const m = tryMove(explore.chess, { from, to, promotion });
    if (!m) return;
    explore.sans.push(m.san);
    soundForMove(m, explore.chess);
    board.setPosition(explore.chess.fen(), { lastMove: m });
    board.setMarks({});
    liveEval();
    renderMoves(); renderExtra();
  }

  function liveEval() {
    if (liveToken) engine.cancel(liveToken);
    const fen = explore.chess.fen();
    const startFen = fens[explore.base];
    const tok = engine.token();
    liveToken = tok;
    const draw = (lines) => {
      if (mode !== 'explore' || tok.cancelled) return;
      const l = lines[0];
      const s = explore.chess.turn() === 'w' ? 1 : -1;
      const ev = l ? (l.mate != null ? { mate: l.mate * s } : { cp: l.cp * s }) : null;
      setEvalBar(ev);
      const best = l?.pv?.[0];
      board.setArrows(best ? [{ from: best.slice(0, 2), to: best.slice(2, 4), color: 'var(--arrow)' }] : []);
      coach.replaceChildren(h('div', { class: 'coach-title' }, icon('flask'), 'Explorando una variante'),
        h('p', {}, fmtLine(startFen, explore.sans)),
        l ? h('p', { class: 'muted' }, `${formatEval(ev)} · prof. ${l.depth} · ${fmtLine(fen, uciLineToSan(fen, l.pv, 6))}`) : h('p', { class: 'muted' }, 'Calculando…'));
    };
    draw([]);
    if (explore.chess.isGameOver()) { coach.lastChild.textContent = 'Fin de la partida en esta variante.'; return; }
    engine.analyse(fen, { depth: 18, token: tok, onInfo: draw });
  }

  // ---------- análisis ----------
  async function runAnalysis() {
    const depth = settings.get('depth');
    token = engine.token();
    render();
    const t0 = Date.now();
    const res = await analyseGame(engine, game, {
      depth, token,
      onProgress: (d, n) => {
        const bar = header.querySelector('#aprog .bar');
        const txt = header.querySelector('#aprogtxt');
        if (bar) bar.style.width = (100 * d) / n + '%';
        if (txt) txt.textContent = `Analizando posición ${d} de ${n} (profundidad ${depth})…`;
      },
    });
    if (!res) return;
    res.depth = depth;
    res.seconds = Math.round((Date.now() - t0) / 1000);
    A = res;
    game.analysis = res;
    await saveGame(game);
    // tus errores pasan al repaso de puzzles
    if (user) {
      for (const [i, m] of res.moves.entries()) {
        if ((m.cls === 'error' || m.cls === 'grave') && m.color === user && m.best) {
          await addCustomToReview({ id: `${game.id}-${i}`, fen: fens[i], moves: [m.best], rating: 1500, themes: [], startUser: true, source: `Tu partida: ${game.white} vs ${game.black}` });
        }
      }
    }
    render();
  }

  function reanalyse() { A = null; game.analysis = null; runAnalysis(); }

  render();
  if (!A || A.depth !== settings.get('depth')) {
    if (!A) runAnalysis();
  }

  return () => {
    window.removeEventListener('keydown', onKey);
    if (token) engine.cancel(token);
    if (liveToken) engine.cancel(liveToken);
  };
}
