// Panel de progreso: objetivo diario, racha, actividad semanal, estadísticas y medallas.
import { h } from '../util.js';
import { icon } from '../icons.js';
import { DAILY_GOAL, today } from '../learn/progress.js';
import { UNITS, computeStatus } from '../learn/course.js';
import { BADGES, progressContext, checkBadges, toastBadges } from '../learn/badges.js';

const GOAL_LABEL = { lessons: ['cap', 'Lección o repaso'], puzzles: ['puzzle', 'Puzzles'], games: ['pawn', 'Partida'] };

/** Tarjeta del objetivo diario (se usa también en el mapa de Aprender). */
export function dailyGoalCard(learn, streak, compact = false) {
  const d = learn.daily[today()] || {};
  const items = Object.entries(DAILY_GOAL).map(([k, n]) => {
    const v = Math.min(n, d[k] || 0);
    const done = v >= n;
    return h('div', { class: 'goal' + (done ? ' done' : '') },
      h('span', { class: 'goal-ic' }, icon(done ? 'check' : GOAL_LABEL[k][0])),
      h('span', { class: 'goal-txt' }, h('span', { class: 'small' }, GOAL_LABEL[k][1]), h('strong', {}, `${v}/${n}`)),
      h('span', { class: 'meter' }, h('span', { style: { width: (100 * v) / n + '%' } })));
  });
  const all = Object.entries(DAILY_GOAL).every(([k, n]) => (d[k] || 0) >= n);
  return h('div', { class: 'daily' + (compact ? ' compact' : '') },
    h('div', { class: 'daily-head' },
      h('strong', {}, all ? '¡Objetivo de hoy cumplido!' : 'Objetivo de hoy'),
      h('span', { class: 'streak' }, icon('flame'), `${streak} ${streak === 1 ? 'día' : 'días'}`)),
    h('div', { class: 'goals' }, ...items));
}

function weekChart(learn) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const t = Date.now() - i * 86400000;
    const k = today(t);
    days.push({ k, label: new Date(t).toLocaleDateString('es-ES', { weekday: 'short' }).slice(0, 2), xp: learn.daily[k]?.xp || 0 });
  }
  const max = Math.max(30, ...days.map((d) => d.xp));
  return h('div', { class: 'week' }, ...days.map((d) => h('div', { class: 'wday' + (d.k === today() ? ' today' : '') },
    h('span', { class: 'wxp small' }, d.xp ? String(d.xp) : ''),
    h('span', { class: 'wbar' }, h('span', { style: { height: Math.round((100 * d.xp) / max) + '%' } })),
    h('span', { class: 'muted small' }, d.label))));
}

function stat(label, value, sub) {
  return h('div', { class: 'stat' }, h('div', { class: 'muted small' }, label), h('div', { class: 'big' }, value), sub ? h('div', { class: 'muted small' }, sub) : '');
}

export async function viewProgress(root) {
  const ctx = await progressContext();
  toastBadges(await checkBadges(ctx));
  const S = computeStatus(ctx.learn);
  const hist = ctx.puzzleHistory.filter((x) => x.rated !== false);
  const weekAgo = hist.filter((x) => x.date < Date.now() - 7 * 86400000).at(-1)?.r;
  const ratingDelta = weekAgo != null ? ctx.puzzleRating - weekAgo : null;
  const avgAcc = ctx.accuracies.length ? Math.round(ctx.accuracies.slice(0, 10).reduce((a, b) => a + b, 0) / Math.min(10, ctx.accuracies.length)) : null;
  const stars = Object.values(ctx.learn.lessons).reduce((a, l) => a + (l.stars || 0), 0);

  root.replaceChildren(h('div', { class: 'learn' },
    h('div', { class: 'card' }, h('h2', {}, icon('target'), 'Mi progreso'), dailyGoalCard(ctx.learn, ctx.streak)),
    h('div', { class: 'card' }, h('h3', {}, 'Esta semana (XP)'), weekChart(ctx.learn), h('div', { class: 'muted small' }, `Total: ${ctx.learn.xp} XP`)),
    h('div', { class: 'card' }, h('h3', {}, 'Estadísticas'),
      h('div', { class: 'stats' },
        stat('Curso', `${Math.round((100 * S.done) / S.total)}%`, `${S.done}/${S.total} lecciones · ${stars} estrellas`),
        stat('Unidades', `${UNITS.filter((u) => ctx.learn.units[u.id]?.passed).length}/${UNITS.length}`, 'superadas'),
        stat('Puzzles', String(ctx.puzzleRating), ratingDelta != null ? `${ratingDelta >= 0 ? '+' : ''}${ratingDelta} en 7 días · ${ctx.puzzlesSolved} resueltos` : `${ctx.puzzlesSolved} resueltos`),
        stat('Partidas', `${ctx.record.w}-${ctx.record.d}-${ctx.record.l}`, 'ganadas · tablas · perdidas'),
        stat('Precisión media', avgAcc != null ? avgAcc + '%' : '–', 'últimas partidas analizadas'),
        stat('Escalera', `${ctx.botsBeaten}/11`, 'rivales vencidos'),
        stat('Repertorio', `${ctx.linesLearned}/${ctx.linesTotal}`, 'líneas aprendidas'),
        stat('Coordenadas', String(ctx.learn.coordsBest || 0), 'récord en 30 s'))),
    h('div', { class: 'card' }, h('h3', {}, icon('trophy'), 'Medallas'),
      h('div', { class: 'badges' }, ...BADGES.map((b) => {
        const got = ctx.learn.badges[b.id];
        return h('div', { class: 'badge-card' + (got ? ' got' : ''), title: b.desc },
          h('span', { class: 'bdg' }, icon(got ? b.icon : 'lock')),
          h('strong', { class: 'small' }, b.name),
          h('span', { class: 'muted small' }, got ? new Date(got).toLocaleDateString('es-ES') : b.desc));
      }))),
    h('div', { class: 'card' }, h('h3', {}, icon('zap'), 'Minijuegos'),
      h('p', { class: 'muted' }, 'Coordenadas: toca la casilla que se pide en 30 segundos. Visualización: calcula jugadas sin mover las piezas, como en una partida de verdad.'),
      h('div', { class: 'actions' },
        h('a', { class: 'button primary', href: '#/learn/coords' }, icon('target'), 'Coordenadas'),
        h('a', { class: 'button', href: '#/learn/visual' }, icon('eye'), 'Visualización'))),
  ));
}
