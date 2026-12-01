// Herramienta de desarrollo: resuelve automáticamente la sesión de lección /
// examen / repaso / prueba de nivel que haya en pantalla, usando el contenido
// del curso. Sirve para comprobar que todo el contenido es jugable.
//   const { drive } = await import('./js/dev/drive.js'); await drive({ max: 40 })
import { Chess } from '../util.js';
import { allLessons } from '../learn/course.js';
import { rich } from '../learn/player.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function click(sq) {
  const el = document.querySelector(`.sq[data-sq="${sq}"]`).getBoundingClientRect();
  const o = { clientX: el.left + el.width / 2, clientY: el.top + el.height / 2, button: 0, bubbles: true, pointerId: 1 };
  document.querySelector('.board').dispatchEvent(new PointerEvent('pointerdown', o));
  window.dispatchEvent(new PointerEvent('pointerup', o));
}

async function move(u) {
  click(u.slice(0, 2)); await sleep(30); click(u.slice(2, 4)); await sleep(60);
  if (u[4]) [...document.querySelectorAll('.promo button')].find((b) => b.querySelector('img').alt === u[4])?.click();
}

const piecesOnBoard = () => [...document.querySelectorAll('.sq img')].map((i) => i.closest('.sq').dataset.sq).sort().join();
const fenSquares = (fen) => new Chess(fen, { skipValidation: true }).board().flat().filter(Boolean).map((p) => p.square).sort().join();

export async function drive({ max = 40, wrongFirst = false, extraPool = [] } = {}) {
  const pool = [...allLessons().flatMap((l) => [...l.steps, ...l.test]), ...extraPool];
  const btn = (t) => [...document.querySelectorAll('.lesson-panel button, .lesson-panel a')].find((b) => b.textContent.includes(t));
  const log = [];
  for (let n = 0; n < max; n++) {
    await sleep(200);
    const rc = document.querySelector('.result-card');
    if (rc) { log.push('RESULT: ' + rc.innerText.replace(/\n+/g, ' | ')); break; }
    const st = document.querySelector('.step-text');
    if (!st) {
      const e = btn('Empezar');
      if (e) { log.push('start: ' + (document.querySelector('.stitle')?.textContent || '')); e.click(); continue; }
      log.push('no step'); break;
    }
    const step = document.querySelector('.lesson-panel').__step || (() => {
      const here = piecesOnBoard();
      const cands = pool.filter((s) => rich(s.text) === st.innerHTML);
      return cands.find((s) => !s.fen || fenSquares(s.fen) === here) || cands[0];
    })();
    if (!step) { log.push('unknown: ' + st.textContent.slice(0, 60)); break; }
    log.push(step.type + ': ' + st.textContent.slice(0, 50));
    if (step.type === 'info') { btn('Siguiente').click(); continue; }
    if (step.type === 'quiz') {
      const opts = document.querySelectorAll('.opt');
      opts[wrongFirst && opts.length > 1 ? (step.answer + 1) % opts.length : step.answer].click();
    }
    if (step.type === 'square') {
      if (wrongFirst) {
        const all = 'abcdefgh'.split('').flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => f + r));
        click(all.find((s) => !step.answer.includes(s))); await sleep(80);
      }
      for (const a of step.any ? step.answer.slice(0, 1) : step.answer) { click(a); await sleep(60); }
    }
    if (step.type === 'stars') {
      const ws = new Chess(step.fen, { skipValidation: true }).board().flat().filter((p) => p && p.color === 'w');
      let sq = (ws.find((p) => p.type !== 'k') || ws[0]).square;
      for (const s of step.stars) { await move(sq + s); sq = s; await sleep(80); }
    }
    if (step.type === 'move') for (let i = 0; i < step.moves.length; i += 2) { await move(step.moves[i]); await sleep(700); }
    if (step.type === 'play') {
      const player = document.querySelector('.lesson-panel').__player;
      const { analysisEngine } = await import('../engine.js');
      const eng = await analysisEngine();
      const user = new Chess(step.fen).turn();
      for (let k = 0; k < 200 && !btn('Continuar') && !document.querySelector('.fb.bad'); k++) {
        if (player.board.chess.turn() !== user) { await sleep(120); continue; }
        const r = await eng.analyse(player.board.fen, { depth: 16 });
        await move(r.bestmove + (r.bestmove?.length === 4 && /7$/.test(r.bestmove.slice(1, 2)) ? '' : ''));
        await sleep(350);
      }
      if (document.querySelector('.fb.bad')) log.push('  play falló: ' + document.querySelector('.fb.bad').textContent);
    }
    await sleep(250);
    const c = btn('Continuar');
    if (c) c.click(); else log.push('  (sin Continuar) fb=' + (document.querySelector('.fb')?.textContent || ''));
  }
  return log;
}
