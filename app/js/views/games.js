// Lista de partidas guardadas + importar PGN.
import { Chess, h, uid, fmtDate, download, tryMove } from '../util.js';
import { listGames, deleteGame, saveGame } from '../store.js';
import { icon } from '../icons.js';

export async function viewGames(root) {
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
        h('div', { class: 'muted small' }, `${fmtDate(g.date)} · ${Math.ceil(g.moves.length / 2)} jugadas${g.termination ? ' · ' + g.termination : ''}${acc ? ' · precisión ' + acc : ''}${g.analysis?.opening ? ' · ' + g.analysis.opening.name : ''}`)),
      h('a', { class: 'button primary', href: '#/analysis/' + g.id }, g.analysis ? 'Ver análisis' : 'Analizar'),
      h('button', { title: 'Descargar PGN', onclick: () => download(`chesse-${g.id}.pgn`, g.pgn) }, icon('download')),
      h('button', { title: 'Borrar', class: 'danger', onclick: async () => { if (confirm('¿Borrar esta partida?')) { await deleteGame(g.id); viewGames(root); } } }, icon('trash')),
    ));
  }

  const ta = h('textarea', { rows: 6, placeholder: 'Pega aquí un PGN (por ejemplo, una partida tuya de Lichess o Chess.com)…' });
  const side = h('select', {}, h('option', { value: 'w' }, 'Yo jugaba con blancas'), h('option', { value: 'b' }, 'Yo jugaba con negras'), h('option', { value: '' }, 'Ninguno / no lo sé'));
  const err = h('div', { class: 'error' });
  const fileIn = h('input', { type: 'file', accept: '.pgn,text/plain', onchange: async (e) => { ta.value = await e.target.files[0].text(); } });

  root.replaceChildren(
    h('div', { class: 'card' }, h('h2', {}, 'Mis partidas'), list),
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
}
