// Lista de partidas guardadas + importar PGN.
import { Chess, h, uid, fmtDate, download, tryMove } from '../util.js';
import { listGames, deleteGame, saveGame, settings } from '../store.js';
import { icon } from '../icons.js';
import { importOnline } from '../online.js';
import { analysisEngine } from '../engine.js';
import { analyseGame } from '../analysis.js';

export async function viewGames(root) {
  let token = null;
  let engine = null;
  const games = await listGames();
  const list = h('div', { class: 'games' });
  if (!games.length) list.append(h('p', { class: 'muted' }, 'Aún no hay partidas. Juega contra el bot o importa un PGN.'));
  for (const g of games) {
    const userWon = (g.result === '1-0' && g.userColor === 'w') || (g.result === '0-1' && g.userColor === 'b');
    const draw = g.result === '1/2-1/2';
    const cls = g.userColor ? (userWon ? 'win' : draw ? 'draw' : 'loss') : '';
    const acc = g.analysis && g.userColor ? `${g.analysis.accuracy[g.userColor]}%` : g.analysis ? `${g.analysis.accuracy.w}% / ${g.analysis.accuracy.b}%` : '';
    list.append(h('div', { class: 'game-row ' + cls },
      h('div', { class: 'grow' },
        h('div', {}, h('strong', {}, `${g.white} – ${g.black}`), ' ', h('span', { class: 'res' }, g.result)),
        h('div', { class: 'muted small' }, `${g.source ? g.source + ' · ' : ''}${fmtDate(g.date)} · ${Math.ceil(g.moves.length / 2)} jugadas${g.termination ? ' · ' + g.termination : ''}${acc ? ' · precisión ' + acc : ''}${g.analysis?.opening ? ' · ' + g.analysis.opening.name : ''}`)),
      h('a', { class: 'button primary', href: '#/analysis/' + g.id }, g.analysis ? 'Ver análisis' : 'Analizar'),
      h('button', { title: 'Descargar PGN', onclick: () => download(`chesse-${g.id}.pgn`, g.pgn) }, icon('download')),
      h('button', { title: 'Borrar', class: 'danger', onclick: async () => { if (confirm('¿Borrar esta partida?')) { await deleteGame(g.id); viewGames(root); } } }, icon('trash')),
    ));
  }

  const ta = h('textarea', { rows: 6, placeholder: 'Pega aquí un PGN (por ejemplo, una partida tuya de Lichess o Chess.com)…' });
  const side = h('select', {}, h('option', { value: 'w' }, 'Yo jugaba con blancas'), h('option', { value: 'b' }, 'Yo jugaba con negras'), h('option', { value: '' }, 'Ninguno / no lo sé'));
  const err = h('div', { class: 'error' });
  const fileIn = h('input', { type: 'file', accept: '.pgn,text/plain', onchange: async (e) => { ta.value = await e.target.files[0].text(); } });

  // --- importar de Lichess / Chess.com
  let src = settings.get('onlineSrc');
  const srcSeg = h('div', { class: 'seg' });
  const drawSrc = () => srcSeg.replaceChildren(...[['lichess', 'Lichess'], ['chesscom', 'Chess.com']].map(([k, v]) =>
    h('button', { class: src === k ? 'on' : '', onclick: () => { src = k; settings.set('onlineSrc', k); drawSrc(); } }, v)));
  drawSrc();
  const userIn = h('input', { type: 'text', placeholder: 'Tu nombre de usuario', value: settings.get('onlineUser'), autocapitalize: 'off', spellcheck: 'false' });
  const countSel = h('select', {}, ...[10, 20, 50].map((n) => h('option', { value: n, selected: n === 20 }, `Últimas ${n}`)));
  const onlineMsg = h('div', { class: 'small' });
  const importBtn = h('button', { class: 'primary', onclick: async () => {
    settings.set('onlineUser', userIn.value.trim());
    importBtn.disabled = true;
    onlineMsg.className = 'small muted';
    onlineMsg.textContent = 'Descargando partidas…';
    try {
      const r = await importOnline(src, userIn.value, +countSel.value);
      onlineMsg.className = 'small';
      onlineMsg.textContent = r.total ? `${r.added} ${r.added === 1 ? 'partida nueva' : 'partidas nuevas'}` + (r.known ? ` · ${r.known} ya estaban` : '') + (r.failed ? ` · ${r.failed} no se pudieron leer` : '') + '.' : 'Ese usuario no tiene partidas.';
      if (r.added) setTimeout(() => viewGames(root), 1200);
    } catch (e) { onlineMsg.className = 'small error'; onlineMsg.textContent = e.message; }
    importBtn.disabled = false;
  } }, icon('download'), 'Importar');

  // --- analizar todas las pendientes
  const pending = games.filter((g) => !g.analysis);
  const batchMsg = h('div', { class: 'small muted' });
  const batchBtn = h('button', { onclick: async () => {
    if (token) { token.cancelled = true; engine?.cancel?.(token); return; }
    engine = await analysisEngine();
    const depth = settings.get('batchDepth');
    batchBtn.textContent = 'Parar';
    let done = 0;
    for (const g of pending) {
      token = engine.token();
      batchMsg.textContent = `Analizando ${done + 1} de ${pending.length}: ${g.white} – ${g.black}…`;
      const res = await analyseGame(engine, g, { depth, token, onProgress: (d, n) => { batchMsg.textContent = `Analizando ${done + 1} de ${pending.length} · posición ${d} de ${n}`; } });
      if (!res || token.cancelled) break;
      res.depth = depth;
      g.analysis = res;
      await saveGame(g);
      done++;
    }
    token = null;
    batchMsg.textContent = `${done} ${done === 1 ? 'partida analizada' : 'partidas analizadas'}.`;
    setTimeout(() => viewGames(root), 1200);
  } }, icon('search'), `Analizar las ${pending.length} pendientes`);

  root.replaceChildren(
    h('div', { class: 'card' }, h('h2', {}, 'Mis partidas'),
      pending.length > 1 ? h('div', { class: 'batch' }, batchBtn, h('span', { class: 'muted small' }, ' Tus errores repetidos alimentan el plan personalizado de Aprender.'), batchMsg) : '',
      list),
    h('div', { class: 'card' }, h('h3', {}, icon('download'), ' Importar de Lichess o Chess.com'),
      h('p', { class: 'muted small' }, 'Trae tus últimas partidas por nombre de usuario para analizarlas con el profesor. Es lo único de CHESSE que necesita internet; no hace falta contraseña.'),
      srcSeg, h('div', { class: 'row-inline' }, userIn, countSel, importBtn), onlineMsg),
    h('div', { class: 'card' }, h('h3', {}, 'Importar PGN para analizar'), ta, fileIn, side, err,
      h('button', { class: 'primary', onclick: async () => {
        err.textContent = '';
        try {
          const c = new Chess();
          c.loadPgn(ta.value.trim());
          const hd = c.getHeaders();
          const verbose = c.history({ verbose: true });
          if (!verbose.length) throw new Error('El PGN no tiene jugadas');
          const startFen = hd.FEN || undefined;
          const check = new Chess(startFen);
          for (const m of verbose) if (!tryMove(check, m.lan || { from: m.from, to: m.to, promotion: m.promotion })) throw new Error('Jugada ilegal en el PGN');
          const g = {
            id: uid(), date: Date.now(), white: hd.White || 'Blancas', black: hd.Black || 'Negras',
            userColor: side.value || null, result: hd.Result || '*', termination: '', startFen,
            moves: verbose.map((m) => m.from + m.to + (m.promotion || '')), pgn: c.pgn(), analysis: null, imported: true,
          };
          await saveGame(g);
          location.hash = '#/analysis/' + g.id;
        } catch (e) { err.textContent = 'No se pudo leer el PGN: ' + e.message; }
      } }, 'Importar y analizar')),
  );
  return () => { if (token) { token.cancelled = true; engine?.cancel?.(token); } };
}
