// Enrutado por hash y arranque.
import { $, $$ } from './util.js';
import { viewPlay } from './views/play.js';
import { viewAnalysis } from './views/analysis.js';
import { viewPuzzlesHome, viewPuzzlePlay } from './views/puzzles.js';
import { viewGames } from './views/games.js';
import { viewSettings } from './views/settings.js';
import { viewLearn, viewLesson, viewExam, viewReview, viewPlacement } from './views/learn.js';
import { dueLessonReviews } from './learn/progress.js';
import { viewOpenings, viewTrain, dueLines } from './views/openings.js';
import { viewTree } from './views/tree.js';
import { viewCalc } from './views/calc.js';
import { viewPlanPick } from './views/planpick.js';
import { viewMayhem } from './views/mayhem.js';
import { viewProgress } from './views/progress.js';
import { viewCoords } from './views/coords.js';
import { viewVisual } from './views/visual.js';
import { reviewCount } from './puzzles.js';
import { svgIcon } from './icons.js';
import { applyTheme } from './theme.js';

applyTheme();

$$('[data-icon]').forEach((el) => { el.innerHTML = svgIcon(el.dataset.icon); });

const main = $('#view');
let cleanup = null;

async function route() {
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
  cleanup = null;
  const hash = location.hash.slice(1) || '/learn';
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query || '');
  const seg = path.split('/').filter(Boolean);
  // Mayhem cambia el color de toda la app mientras estás en él
  if (seg[0] === 'mayhem') document.documentElement.dataset.mode = 'mayhem';
  else delete document.documentElement.dataset.mode;
  $$('nav a').forEach((a) => a.classList.toggle('on', a.dataset.sec === seg[0] || (seg[0] === 'analysis' && a.dataset.sec === 'games') || (seg[0] === 'mayhem' && a.dataset.sec === 'play') || ((seg[0] === 'openings' || seg[0] === 'progress') && a.dataset.sec === 'learn')));
  main.replaceChildren();
  window.scrollTo(0, 0);
  try {
    switch (seg[0]) {
      case 'learn':
        if (seg[1] === 'lesson') cleanup = await viewLesson(main, seg[2]);
        else if (seg[1] === 'exam') cleanup = await viewExam(main, seg[2]);
        else if (seg[1] === 'review') cleanup = await viewReview(main);
        else if (seg[1] === 'placement') cleanup = await viewPlacement(main);
        else if (seg[1] === 'coords') cleanup = await viewCoords(main);
        else if (seg[1] === 'visual') cleanup = await viewVisual(main);
        else cleanup = await viewLearn(main);
        break;
      case 'progress': cleanup = await viewProgress(main); break;
      case 'openings': cleanup = seg[1] === 'tree' ? await viewTree(main, seg[2], params) : seg[1] === 'plan' ? await viewPlanPick(main, seg[2]) : seg[1] ? await viewTrain(main, seg[1], seg[2]) : await viewOpenings(main); break;
      case 'play': cleanup = await viewPlay(main); break;
      case 'mayhem': cleanup = await viewMayhem(main); break;
      case 'analysis': cleanup = await viewAnalysis(main, seg[1]); break;
      case 'puzzles': cleanup = seg[1] === 'play' ? await viewPuzzlePlay(main, params) : seg[1] === 'calc' ? await viewCalc(main, seg[2]) : await viewPuzzlesHome(main); break;
      case 'games': cleanup = await viewGames(main); break;
      case 'settings': cleanup = viewSettings(main); break;
      default: location.hash = '#/learn';
    }
  } catch (e) {
    console.error(e);
    main.textContent = 'Error: ' + e.message;
  }
  updateBadge();
}

export function toast(text, ms = 3500) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

async function updateBadge() {
  const { due } = await reviewCount();
  const b = $('#review-badge');
  b.textContent = due || '';
  b.hidden = !due;
  const l = (await dueLessonReviews()).length + (await dueLines()).length;
  const lb = $('#learn-badge');
  lb.textContent = l || '';
  lb.hidden = !l;
}

window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
  // La primera vez que el service worker toma el control, recarga una vez para que
  // la página quede aislada (COOP/COEP) y Stockfish pueda usar varios hilos.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!self.crossOriginIsolated && !sessionStorage.getItem('chesse:coi')) {
      sessionStorage.setItem('chesse:coi', '1');
      location.reload();
    } else if (hadController) {
      toast('CHESSE se ha actualizado a la última versión.');
    }
  });
}
