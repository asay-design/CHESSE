// Unidad 5: Aperturas. Repertorio: Escocesa con blancas y Caro-Kann con negras.
// Cada línea es una lista de [SAN, comentario]. Las mismas líneas alimentan las
// lecciones del curso y el entrenador de repertorio (views/openings.js).
import { Chess } from '../../util.js';

const ESC_TRONCO = [
  ['e4', 'Ocupas el centro y abres paso a la dama y al alfil de f1.'],
  ['e5', 'Las negras también ocupan el centro.'],
  ['Nf3', 'Desarrollas el caballo y atacas el peón de e5.'],
  ['Nc6', 'Defienden el peón desarrollando un caballo.'],
  ['d4', '¡La Escocesa! Atacas el centro enseguida: e5 queda atacado dos veces.'],
  ['exd4', 'Las negras casi siempre capturan.'],
  ['Nxd4', 'Recuperas el peón con un caballo bien centralizado.'],
];

const CARO_TRONCO = [
  ['e4', 'Las blancas ocupan el centro.'],
  ['c6', 'La Caro-Kann: preparas …d5 con un peón que lo apoya.'],
  ['d4', 'Las blancas ocupan todo el centro.'],
  ['d5', '¡Atacas el peón de e4! Es la idea de la Caro-Kann.'],
];

export const REPERTOIRE = {
  escocesa: {
    id: 'escocesa',
    name: 'Escocesa',
    color: 'w',
    desc: 'Con blancas: 1.e4 e5 2.Cf3 Cc6 3.d4. Juego abierto y activo desde la tercera jugada.',
    lines: [
      { id: 'esc-clasica', name: 'Clásica: 4…Ac5 5.Ae3', moves: [...ESC_TRONCO,
        ['Bc5', 'Variante clásica: el alfil ataca a tu caballo de d4.'],
        ['Be3', 'Defiendes el caballo desarrollando el alfil. Sólido y natural.'],
        ['Qf6', 'Las negras atacan d4 otra vez, con dama y alfil.'],
        ['c3', 'El peón de c3 refuerza el caballo de d4.'],
        ['Nge7', 'Desarrollan el caballo sin tapar a la dama.'],
        ['Bc4', 'Desarrollas el último alfil, apuntando a f7. Después, enroque corto.']] },
      { id: 'esc-nxc6', name: 'Clásica: 4…Ac5 5.Cxc6', moves: [...ESC_TRONCO,
        ['Bc5', 'El alfil ataca a tu caballo de d4.'],
        ['Nxc6', 'Cambias caballos y evitas la presión sobre d4.'],
        ['Qf6', '¡Amenazan mate en f2 con dama y alfil!'],
        ['Qd2', 'Defiendes f2 por la segunda fila y tu caballo sigue atacando.'],
        ['dxc6', 'Recuperan la pieza.'],
        ['Nc3', 'Desarrollas. Luego Ad3 y enroque.']] },
      { id: 'esc-schmidt', name: 'Schmidt: 4…Cf6', moves: [...ESC_TRONCO,
        ['Nf6', 'Variante Schmidt: el caballo ataca tu peón de e4.'],
        ['Nxc6', 'Primero cambias en c6…'],
        ['bxc6', 'Recapturan hacia el centro.'],
        ['e5', '…y ahora el peón ataca al caballo de f6 y gana espacio.'],
        ['Qe7', 'La dama clava tu peón de e5 contra el rey.'],
        ['Qe2', 'Defiendes e5 y anulas la clavada.'],
        ['Nd5', 'El caballo salta a una buena casilla central.'],
        ['c4', 'Lo expulsas de d5 ganando tiempo.']] },
      { id: 'esc-nxd4', name: '4…Cxd4', moves: [...ESC_TRONCO,
        ['Nxd4', 'Cambian caballos.'],
        ['Qxd4', 'La dama recupera la pieza y queda muy activa en el centro.'],
        ['Nf6', 'Desarrollan y atacan e4.'],
        ['e5', '¡El peón ataca al caballo y gana espacio! Está defendido por la dama.']] },
    ],
  },
  caro: {
    id: 'caro',
    name: 'Caro-Kann',
    color: 'b',
    desc: 'Con negras contra 1.e4: 1…c6 y 2…d5. Sólida, con un plan claro: sacar el alfil de c8 antes de …e6.',
    lines: [
      { id: 'caro-clasica', name: 'Clásica: 3.Cc3 dxe4 4.Cxe4 Af5', moves: [...CARO_TRONCO,
        ['Nc3', 'Defienden e4 con el caballo.'],
        ['dxe4', 'Capturas: así simplificas el centro.'],
        ['Nxe4', 'Recuperan el peón.'],
        ['Bf5', '¡La clave! Sacas el alfil antes de …e6 y atacas al caballo.'],
        ['Ng3', 'El caballo ataca a tu alfil.'],
        ['Bg6', 'Lo retiras a una buena diagonal.'],
        ['h4', 'Amenazan h5 para atrapar el alfil.'],
        ['h6', 'Das una casilla de escape (h7) a tu alfil.'],
        ['Nf3', 'Desarrollan.'],
        ['Nd7', 'Desarrollas y controlas e5.'],
        ['h5', 'Empujan para ganar espacio.'],
        ['Bh7', 'El alfil se queda a salvo en h7.']] },
      { id: 'caro-avance', name: 'Avance: 3.e5 Af5', moves: [...CARO_TRONCO,
        ['e5', 'Variante del avance: las blancas ganan espacio.'],
        ['Bf5', 'De nuevo, el alfil sale antes de …e6.'],
        ['Nf3', 'Desarrollo tranquilo.'],
        ['e6', 'Ahora sí: …e6 abre tu otro alfil.'],
        ['Be2', 'Se preparan para enrocar.'],
        ['c5', '¡Atacas la base de la cadena de peones (d4)!']] },
      { id: 'caro-cambio', name: 'Cambio: 3.exd5 cxd5 4.Ad3', moves: [...CARO_TRONCO,
        ['exd5', 'Variante del cambio: estructura simétrica.'],
        ['cxd5', 'Recapturas con el peón de c.'],
        ['Bd3', 'El alfil apunta a h7.'],
        ['Nc6', 'Desarrollas y presionas d4.'],
        ['c3', 'Defienden d4.'],
        ['Nf6', 'Desarrollas y controlas e4.'],
        ['Bf4', 'Desarrollan el alfil.'],
        ['Bg4', '¡Activas tu alfil antes de …e6!']] },
      { id: 'caro-panov', name: 'Panov: 3.exd5 cxd5 4.c4', moves: [...CARO_TRONCO,
        ['exd5', 'Cambian en d5…'],
        ['cxd5', 'Recapturas.'],
        ['c4', '…y atacan d5 con otro peón: el ataque Panov.'],
        ['Nf6', 'Defiendes d5 desarrollando.'],
        ['Nc3', 'Más presión sobre d5.'],
        ['e6', 'Refuerzas d5 y abres el alfil de f8.'],
        ['Nf3', 'Desarrollan.'],
        ['Be7', 'Desarrollas y te preparas para enrocar.']] },
      { id: 'caro-2cab', name: 'Dos caballos: 2.Cc3', moves: [
        ['e4', 'Las blancas ocupan el centro.'],
        ['c6', 'La Caro-Kann.'],
        ['Nc3', 'Las blancas desarrollan antes de jugar d4.'],
        ['d5', 'Como siempre: atacas e4.'],
        ['Nf3', 'Desarrollan el otro caballo.'],
        ['Bg4', 'Clavas el caballo de f3 contra la dama.'],
        ['h3', 'Preguntan al alfil.'],
        ['Bxf3', 'Cambias: así no pierdes tiempo retirándote.'],
        ['Qxf3', 'La dama recupera.'],
        ['e6', 'Sólido: refuerzas d5 y abres el alfil de f8.']] },
    ],
  },
};

/** Añade a cada jugada: fen (antes), uci y color. Lanza si una línea es ilegal. */
function expand(line) {
  const c = new Chess();
  return line.moves.map(([san, comment], i) => {
    const fen = c.fen();
    const m = c.move(san);
    return { ply: i, san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to, color: m.color, fen, fenAfter: c.fen(), comment };
  });
}
for (const rep of Object.values(REPERTOIRE)) for (const l of rep.lines) { l.plies = expand(l); l.rep = rep.id; }

export function findLine(id) {
  for (const rep of Object.values(REPERTOIRE)) { const l = rep.lines.find((x) => x.id === id); if (l) return { rep, line: l }; }
  return null;
}

/** Pasos de lección que recorren una línea: tus jugadas las haces tú. */
export function lineSteps(lineId, intro, fromPly = 0) {
  const { rep, line } = findLine(lineId);
  const steps = [];
  if (intro) steps.push({ type: 'info', fen: line.plies[fromPly].fen, orientation: rep.color, text: intro });
  let pending = [];
  for (const p of line.plies.slice(fromPly)) {
    if (p.color !== rep.color) { pending.push(p); continue; }
    const opp = pending.map((q) => `**${q.san}**: ${q.comment}`).join('\n');
    pending = [];
    steps.push({
      type: 'move', fen: p.fen, orientation: rep.color, moves: [p.uci], mateOk: false, repertoire: true,
      text: (opp ? opp + '\n\n' : '') + `Ahora juegas tú. **Pista:** ${p.comment}`,
      success: p.comment,
    });
  }
  return steps;
}

/** Preguntas "¿qué juegas aquí en tu repertorio?" sacadas de las líneas. */
export function lineQuestions(repId) {
  const rep = REPERTOIRE[repId];
  const seen = new Set();
  const out = [];
  for (const l of rep.lines) for (const p of l.plies) {
    if (p.color !== rep.color || p.ply < 4 || seen.has(p.fen)) continue;
    seen.add(p.fen);
    out.push({ type: 'move', fen: p.fen, orientation: rep.color, moves: [p.uci], mateOk: false, repertoire: true, text: `${rep.name}: ¿qué juegas aquí según tu repertorio?`, explain: p.comment, success: p.comment });
  }
  return out;
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const APERTURAS = {
  id: 'aperturas',
  title: 'Aperturas',
  desc: 'Principios de apertura, la Escocesa con blancas y la Caro-Kann con negras.',
  icon: 'book',
  examSize: 10,
  examPass: 8,
  trainer: true,
  parallel: true,      // no bloquea las unidades siguientes
  noPlacement: true,   // el repertorio se aprende, no se convalida
  lessons: [
    {
      id: 'principios',
      title: 'Principios de apertura',
      desc: 'Centro, desarrollo y rey a salvo.',
      steps: [
        { type: 'info', fen: START, marks: { d4: 'hint', e4: 'hint', d5: 'hint', e5: 'hint' }, text: 'En la apertura tienes **tres objetivos**:\n1. **Controlar el centro** (las casillas marcadas).\n2. **Desarrollar** caballos y alfiles.\n3. **Enrocar** para poner el rey a salvo.\n\nY dos cosas a evitar: sacar la dama pronto y mover la misma pieza dos veces.' },
        { type: 'quiz', fen: START, text: '¿Cuál de estas primeras jugadas sigue mejor los principios?', options: ['1.e4', '1.h4', '1.a3'], answer: 0 },
        { type: 'move', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['g1f3'], accept: 'engine', text: 'Desarrolla una pieza hacia el centro.', success: 'Eso es desarrollo.' },
        { type: 'quiz', fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', text: 'Las blancas han sacado la dama en la segunda jugada. ¿Por qué no suele ser buena idea?', options: ['El rival la ataca mientras desarrolla sus piezas y gana tiempo', 'La dama no puede moverse en la apertura', 'No hay ningún problema'], answer: 0 },
        { type: 'move', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', moves: ['e1g1'], accept: 'engine', text: 'Ya has desarrollado. Pon tu rey a salvo.', hint: 'Enroque corto.' },
      ],
      test: [
        { type: 'quiz', text: '¿Qué casillas forman el centro?', options: ['d4, d5, e4 y e5', 'a1, h1, a8 y h8', 'c3, f3, c6 y f6'], answer: 0 },
        { type: 'quiz', text: '¿Qué conviene hacer en la apertura?', options: ['Desarrollar las piezas menores y enrocar', 'Mover muchas veces la dama', 'Avanzar los peones de los lados'], answer: 0 },
        { type: 'move', fen: 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', moves: ['b1c3'], accept: 'engine', text: 'Desarrolla una pieza.' },
        { type: 'quiz', text: '¿Por qué se enroca?', options: ['Para poner el rey a salvo y activar la torre', 'Para capturar una pieza', 'Porque es obligatorio'], answer: 0 },
        { type: 'move', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', moves: ['b8c6'], accept: 'engine', text: 'Juegas con negras: tu peón de e5 está atacado. Defiéndelo desarrollando.' },
      ],
    },
    {
      id: 'escocesa',
      title: 'La Escocesa',
      desc: 'Abrir el centro con 3.d4.',
      steps: lineSteps('esc-clasica', 'Con blancas jugarás la **Escocesa**: tras 1.e4 e5 2.Cf3 Cc6 juegas **3.d4**, abriendo el centro enseguida.\n\nVamos a recorrer la línea principal. Las jugadas de las negras te las explico; las tuyas las haces tú.'),
      test: lineQuestions('escocesa'),
    },
    {
      id: 'escocesa-2',
      title: 'Escocesa: otras defensas',
      desc: '4…Cf6 y qué hacer si te cambian caballos.',
      steps: [...lineSteps('esc-schmidt', 'Si las negras atacan tu peón de e4 con **4…Cf6**, la mejor respuesta es cambiar en c6 y avanzar el peón: **5.Cxc6 bxc6 6.e5**.', 7), ...lineSteps('esc-nxd4', 'Y si cambian caballos con **4…Cxd4**, recupera con la dama: queda muy activa en el centro.', 7)],
      test: lineQuestions('escocesa'),
    },
    {
      id: 'caro',
      title: 'La Caro-Kann',
      desc: '1…c6, 2…d5 y el alfil fuera antes de …e6.',
      steps: lineSteps('caro-clasica', 'Con negras contra 1.e4 jugarás la **Caro-Kann**: **1…c6** y **2…d5**.\n\nLa gran idea: sacar el alfil de c8 (a f5 o g4) **antes** de jugar …e6, para que no se quede encerrado.'),
      test: lineQuestions('caro'),
    },
    {
      id: 'caro-2',
      title: 'Caro-Kann: avance y cambio',
      desc: 'Qué hacer contra 3.e5 y 3.exd5.',
      steps: [...lineSteps('caro-avance', 'Contra **3.e5** (avance), mismo plan: **3…Af5**, luego **…e6** y **…c5** para atacar la cadena de peones.', 4), ...lineSteps('caro-cambio', 'Contra **3.exd5** (cambio), recaptura con el peón de c y saca el alfil a **g4** antes de …e6.', 4)],
      test: lineQuestions('caro'),
    },
  ],
};
