// Cursos dedicados de apertura: uno por repertorio, una lección por capítulo.
// Cada lección: ideas del capítulo, todas sus líneas jugadas a jugada (tus
// jugadas las haces tú) y un resumen. El examen pregunta posiciones del capítulo.
import { REPERTOIRE, findLine, chapterSteps, chapterQuestions, chapterFen } from './aperturas.js';

const q = (text, options, explain) => ({ type: 'quiz', text, options, answer: 0, explain });
const fenAfter = (lineId, ply) => findLine(lineId).line.plies[ply].fen;

function lesson(repId, chapterId, { intro, summary, fen, quizzes }) {
  const rep = REPERTOIRE[repId];
  const ch = rep.chapters.find((c) => c.id === chapterId);
  const n = rep.lines.filter((l) => l.chapter === chapterId).length;
  return {
    id: 'curso-' + chapterId,
    title: ch.name,
    desc: `${ch.desc} ${n} ${n === 1 ? 'línea' : 'líneas'}.`,
    steps: [
      { type: 'info', fen: fen || chapterFen(repId, chapterId), orientation: rep.color, text: intro },
      { type: 'info', fen: chapterFen(repId, chapterId), orientation: rep.color, tree: { rep: repId, chapter: chapterId },
        text: `**El mapa del capítulo**\nEstas son las ramas que vas a aprender. Cada rama nueva es una respuesta distinta del ${rep.color === 'w' ? 'rival (negras)' : 'rival (blancas)'}. Toca un nodo para ver su posición en el tablero.` },
      ...chapterSteps(repId, chapterId),
      { type: 'info', text: summary },
      { type: 'info', fen: chapterFen(repId, chapterId), orientation: rep.color, tree: { rep: repId, chapter: chapterId, mastery: true },
        text: '**Repaso en el árbol**\nAsí queda el capítulo. El color de cada rama indica cómo la llevas en el entrenador: repasa las que estén sin aprender o pendientes.' },
    ],
    test: [...chapterQuestions(repId, chapterId), ...quizzes],
  };
}

export const CURSO_ESCOCESA = {
  id: 'curso-escocesa',
  rep: 'escocesa',
  title: 'Curso: la Escocesa',
  desc: 'Todo tu repertorio con blancas, capítulo a capítulo, con cada jugada explicada.',
  icon: 'book',
  examSize: 10,
  examPass: 8,
  trainer: true,
  parallel: true,
  alwaysOpen: true,
  noPlacement: true,
  band: 'Cursos de apertura · tu repertorio',
  lessons: [
    lesson('escocesa', 'e-clasica', {
      intro: '**4…Ac5** es la defensa más popular: el alfil ataca tu caballo de d4.\n\nTu plan:\n1. **5.Ae3**: defiendes el caballo desarrollando.\n2. Si **…Df6**, refuerza con **c3**: tres defensores.\n3. **Ac4** y **enroque corto**.\n4. En el medio juego, ataque con **f4-f5**.\n\nTambién verás la alternativa **5.Cxc6**, que lleva a posiciones más tranquilas.',
      summary: '**Claves de la Clásica**\n• Ae3 y c3 sostienen el caballo de d4.\n• Si atacan tu alfil de c4 con …Ce5, retíralo a e2 y enroca.\n• Si la dama ataca g2 con …Dg6, Df3 lo defiende todo.\n• Contra …Ab6, el salto Cf5 es muy molesto.\n• Plan: enroque corto y f4-f5.',
      quizzes: [
        q('Tras 4…Ac5, ¿qué jugada defiende el caballo desarrollando una pieza?', ['5.Ae3', '5.Ac4', '5.a3']),
        q('En la Clásica, ¿qué peón refuerza el caballo de d4?', ['c3', 'a3', 'h3']),
        q('Tras enrocar en la Clásica, ¿cuál es el plan de ataque típico?', ['Avanzar f4-f5', 'Avanzar a4-a5', 'Cambiar las damas']),
      ],
    }),
    lesson('escocesa', 'e-schmidt', {
      fen: fenAfter('esc-schmidt', 8),
      intro: '**4…Cf6** (Schmidt) ataca tu peón de e4. La respuesta más fuerte es **5.Cxc6** y, tras **5…bxc6**, **6.e5** echando al caballo.\n\nIdeas:\n• Con **6…De7 7.De2 Cd5 8.c4** llegas a la **Mieses**: tienes espacio y sus peones del flanco de dama están rotos.\n• Sostén e5 (De2, Ab2) y apoya c4 con **b3**.\n• Si recapturan **5…dxc6**, cambia damas: final cómodo con su rey en el centro.',
      summary: '**Claves de la Schmidt y la Mieses**\n• 4…Cf6 → 5.Cxc6 y 6.e5.\n• …De7 → De2; …Cd5 → c4.\n• …Aa6 clava c4: defiéndelo con b3.\n• 5…dxc6 → 6.Dxd8+ y un final mejor para ti.',
      quizzes: [
        q('Tras 4…Cf6, ¿qué juegas?', ['5.Cxc6 y luego e5', '5.Cc3 siempre', '5.f3']),
        q('En la Mieses, la dama de e7 clava tu peón de e5. ¿Cómo lo resuelves?', ['Con De2', 'Con Rd2', 'Ignorándolo']),
        q('Si clavan tu peón de c4 con …Aa6, lo defiendes con…', ['b3', 'a3', 'Ad3']),
      ],
    }),
    lesson('escocesa', 'e-dama', {
      intro: 'A veces la **dama negra sale pronto** para atacar:\n• **4…Df6** ataca tu caballo de d4: **5.Ae3** y **c3**, como en la Clásica.\n• **4…Dh4** (Steinitz) ataca e4: **5.Cc3 Ab4 6.Ae2**. Puedes dejar que se coman e4: tras **7.Cb5** su rey se queda en el centro.\n\nRegla: contra la dama madrugadora, **desarrolla con tiempo** y no te obsesiones con un peón.',
      summary: '**Claves**\n• 4…Df6 → Ae3, c3, Ac4: estructura de la Clásica.\n• 4…Dh4 → Cc3, Ae2 y Cb5: desarrollo y ataque a cambio de un peón.',
      quizzes: [
        q('Contra 4…Dh4, ¿qué te importa más que el peón de e4?', ['Desarrollar rápido y enrocar', 'Defender e4 a toda costa con f3', 'Cambiar damas']),
        q('Tras 4…Df6, ¿cómo defiendes el caballo de d4?', ['5.Ae3 y c3', '5.Cf3', '5.Cb5']),
        q('Tras 4…Dh4 5.Cc3 Ab4 6.Ae2 Dxe4, ¿qué amenaza 7.Cb5?', ['Cxc7+, atacando rey y torre', 'Mate en f7', 'Nada especial']),
      ],
    }),
    lesson('escocesa', 'e-otras', {
      intro: 'Otras defensas menos comunes:\n• **4…Cxd4**: recaptura con la dama; si la atacan, responde con tiempo (**e5**, **Cc3**).\n• **4…Ab4+**: tapa con **5.c3**, ganando tiempo sobre el alfil.\n• **4…d6**: juego sólido. Desarrolla y enroca: tendrás más espacio.\n• **4…g6**: fianchetto. **Ae3, Dd2 y enroque largo** para atacar con h4-h5.',
      summary: '**Claves**\n• Dama fuerte en d4 tras 4…Cxd4.\n• 4…Ab4+ → 5.c3.\n• 4…d6 → Cc3, Ae2 y enroque.\n• 4…g6 → Ae3, Dd2, 0-0-0 y ataque con los peones.',
      quizzes: [
        q('Contra 4…Ab4+, ¿qué juegas?', ['5.c3, ganando tiempo', '5.Re2', '5.Dd2']),
        q('Contra 4…g6 con enroque corto negro, un buen plan es…', ['Enroque largo y avanzar h4-h5', 'Enrocar corto y esperar', 'Cambiar todas las piezas']),
        q('Tras 4…Cxd4 5.Dxd4 Df6, ¿qué hace 6.e5?', ['Ataca a la dama ganando tiempo', 'Pierde un peón', 'Defiende el rey']),
      ],
    }),
    lesson('escocesa', 'e-desvios', {
      fen: fenAfter('esc-3nxd4', 5),
      intro: 'Tras **3.d4** casi siempre capturan con 3…exd4, pero a tu nivel verás otras jugadas:\n• **3…Cxd4**: recaptura con el caballo y luego con la **dama**, que domina el centro.\n• **3…d6**: defensa pasiva. **4.d5** gana espacio atacando al caballo.\n• **3…Cf6**: ignoran el centro. **4.d5** y luego te comes e5.\n\nRegla: si no capturan en d4, **gana espacio con d5** o **centraliza la dama**.',
      summary: '**Claves**\n• 3…Cxd4 → 4.Cxd4 exd4 5.Dxd4.\n• 3…d6 → 4.d5, y c4 para dominar el centro.\n• 3…Cf6 → 4.d5 Ce7 5.Cxe5.',
      quizzes: [
        q('Tras 3.d4 juegan 3…d6. ¿Qué haces?', ['4.d5, ganando espacio con tiempo', '4.Ac4', '4.h3']),
        q('Tras 3…Cxd4 4.Cxd4 exd4, ¿con qué recapturas en d4?', ['Con la dama', 'Con el alfil', 'No recapturo']),
      ],
    }),
  ],
};

export const CURSO_CARO = {
  id: 'curso-caro',
  rep: 'caro',
  title: 'Curso: la Caro-Kann',
  desc: 'Todo tu repertorio con negras, capítulo a capítulo, con cada jugada explicada.',
  icon: 'book',
  examSize: 10,
  examPass: 8,
  trainer: true,
  parallel: true,
  alwaysOpen: true,
  noPlacement: true,
  lessons: [
    lesson('caro', 'c-avance', {
      intro: 'Contra **3.e5** (avance) el plan es siempre el mismo:\n1. **3…Af5**: alfil fuera antes de …e6.\n2. **…e6** y **…c5**: atacas la base de la cadena (d4).\n3. Caballos a **c6** y **e7** (o d7): f6 está prohibido por el peón de e5.\n4. Maniobra típica: **…Ce7-c8-b6**.\n\nSi te ofrecen cambiar alfiles con **Ad3**, acepta: el alfil que más sufre en tu estructura desaparece.',
      summary: '**Claves del avance**\n• Af5, e6, c5: siempre.\n• Presiona d4 con …Cc6, …Db6 y …cxd4.\n• Contra Ae3 (sistema Short): …Cd7 y …Ce7.\n• Contra 4.Ad3: …Axd3 y …c5.',
      quizzes: [
        q('En el avance, ¿por qué tu caballo de g8 sale por e7?', ['Porque f6 está atacado por el peón de e5', 'Porque es la única casilla legal', 'Para enrocar largo']),
        q('¿Qué peón blanco atacas con …c5?', ['d4, la base de la cadena', 'e5', 'h2']),
        q('Te ofrecen cambiar alfiles con 4.Ad3. ¿Qué haces?', ['Cambiar con …Axd3', 'Retirar el alfil a g6', 'Jugar …g6']),
      ],
    }),
    lesson('caro', 'c-avance2', {
      intro: 'Las blancas también pueden atacar tu alfil con los peones:\n• **4.Cc3 e6 5.g4 Ag6 6.Cge2 c5**: contraataca en el centro mientras ellos empujan en el flanco.\n• **4.h4**: responde **…h5** para frenar el peón; luego **…e6**.\n• **4.c4**: sostén d5 con **…e6 y …Ce7**.\n\nRegla: cuando atacan en un flanco, **contraataca en el centro** (…c5).',
      summary: '**Claves**\n• g4 → …Ag6 y …c5.\n• h4 y h5 → el alfil a h7.\n• 4.h4 h5 5.Ad3 → …Axd3 y …Da5+-Da6 para cambiar damas.\n• 4.c4 → …e6, …Ce7 y …dxc4.',
      quizzes: [
        q('Juegan 4.h4 para atrapar tu alfil. ¿Respuesta típica?', ['…h5, frenando el peón', '…g5', 'Ignorarlo']),
        q('Cuando el rival ataca en un flanco, lo mejor suele ser…', ['Contraatacar en el centro', 'Llevar todas tus piezas a ese flanco', 'Enrocar en ese lado']),
      ],
    }),
    lesson('caro', 'c-clasica', {
      fen: fenAfter('caro-clasica', 8),
      intro: 'Contra **3.Cc3** (o 3.Cd2) capturas **3…dxe4** y tras **4.Cxe4 Af5** atacas al caballo.\n\nIdeas:\n• Tras **5.Cg3 Ag6**, si **h4**, responde **…h6** (y …Ah7 si h5).\n• Desarrollo: **…Cd7, …Cgf6, …e6, …Ae7** y enroque.\n• Acepta el cambio de alfiles en d3.\n• Ojo al error **5.Ad3?**: ¡te comes d4!',
      summary: '**Claves de la Clásica**\n• …dxe4 y …Af5 siempre.\n• h4 → …h6; h5 → …Ah7.\n• 6.Ac4 o 6.C1e2 → …e6, …Cf6 y …Ad6.\n• 5.Cc5 → …b6.\n• 3.Cd2 lleva a lo mismo.',
      quizzes: [
        q('Tras 5.Cg3 Ag6 6.h4, ¿qué juegas?', ['…h6, preparando una casilla para el alfil', '…e5', '…Dd6']),
        q('Tras 4…Af5 juegan 5.Ad3?. ¿Qué haces?', ['…Dxd4, ganando un peón', '…Axe4', '…e6']),
        q('Si atacan b7 con 5.Cc5, respondes…', ['…b6', '…Dc8', '…Cd7']),
      ],
    }),
    lesson('caro', 'c-cambio', {
      intro: 'En el **cambio (3.exd5 cxd5)** la estructura es simétrica y tranquila.\n\nTu plan:\n• **…Cc6 y …Cf6**, y saca el alfil a **g4** antes de …e6.\n• Si la dama ataca b7 (**Db3**), defiende con **…Dd7**.\n• Ofrece cambiar alfiles con **…Ad6**.\n• En el medio juego: **ataque de minorías** (…b5-b4) contra sus peones del flanco de dama.',
      summary: '**Claves del cambio**\n• …Cc6, …Cf6, …Ag4, …e6, …Ad6 y enroque.\n• Db3 → …Dd7.\n• Ataque de minorías: …b5-b4.',
      quizzes: [
        q('En el cambio, ¿dónde sacas el alfil de c8 antes de jugar …e6?', ['A g4', 'A d7', 'Se queda en c8']),
        q('¿Qué es el ataque de minorías?', ['Avanzar tus peones b y a contra la mayoría rival del flanco de dama', 'Atacar al rey con piezas menores', 'Cambiar todas las piezas menores']),
        q('Las blancas atacan b7 con Db3. ¿Cómo lo defiendes?', ['…Dd7', '…b6 siempre', '…Tb8']),
      ],
    }),
    lesson('caro', 'c-panov', {
      fen: fenAfter('caro-panov', 7),
      intro: 'En la **Panov (4.c4)** atacan d5 enseguida. Juega **…Cf6, …e6, …Ae7** y enroca.\n\nCasi siempre acabarán con un **peón aislado en d4**:\n• En el medio juego da espacio y casillas (e5, c5) a las blancas.\n• En el final es débil: **bloquéalo en d5**, cambia piezas y atácalo con …Cc6, …Af6 y …Td8.\n\n**2.c4** suele llevar a lo mismo.',
      summary: '**Claves de la Panov**\n• …Cf6, …e6, …Ae7 y enroque.\n• Contra el peón aislado: bloquear en d5 y cambiar piezas.\n• 6.Ag5 → …Ae7 rompe la clavada.',
      quizzes: [
        q('Contra un peón aislado rival, ¿qué te conviene?', ['Bloquearlo y cambiar piezas', 'Dejar que avance', 'Cambiar tus peones centrales']),
        q('¿En qué casilla bloqueas el peón aislado de d4?', ['d5', 'd6', 'e5']),
      ],
    }),
    lesson('caro', 'c-sistemas', {
      intro: 'Algunas blancas evitan **2.d4**:\n• **2.Cc3 d5 3.Cf3 Ag4**: clavas y, tras h3, cambias en f3.\n• **2.Cf3 d5**: suele llevar al avance o a los dos caballos.\n• **2.d3** (ataque indio de rey): ocupa el centro con **…d5 y …e5**.\n• **3.f3** (Fantasía): **…e6** y **…Ab4**.\n\nSi su jugada te lleva a una línea que ya conoces (transposición), sigue el mismo plan.',
      summary: '**Claves**\n• Dos caballos: …Ag4, …Axf3 y …e6.\n• 2.d3: …d5 y …e5.\n• Fantasía: …e6 y …Ab4.\n• Las transposiciones te llevan a líneas que ya conoces.',
      quizzes: [
        q('Contra 2.Cc3 d5 3.Cf3, ¿dónde va tu alfil?', ['A g4, clavando el caballo', 'A f5', 'A e6']),
        q('Contra 2.d3, ¿qué centro construyes?', ['…d5 y …e5', '…d6 y …e6', 'Ninguno']),
        q('¿Qué es una transposición?', ['Llegar a la misma posición con otro orden de jugadas', 'Cambiar la dama por dos torres', 'Enrocar largo']),
      ],
    }),
  ],
};

export const CURSO_DAMA = {
  id: 'curso-dama',
  rep: 'dama',
  title: 'Curso: el Gambito de Dama',
  desc: 'Con blancas contra 1…d5: la Ortodoxa, el Aceptado, la Eslava y las defensas raras.',
  icon: 'book',
  examSize: 10,
  examPass: 8,
  trainer: true,
  parallel: true,
  alwaysOpen: true,
  noPlacement: true,
  band: 'Cursos de apertura · gambitos',
  lessons: [
    lesson('dama', 'gd-ortodoxa', {
      intro: '**2…e6** (Ortodoxa) sostiene d5, pero encierra el alfil de c8.\n\nTu sistema es el **Cambio**:\n1. **3.Cc3 Cf6 4.cxd5 exd5**: aclaras el centro y fijas su estructura.\n2. **5.Ag5**, luego **e3, Ad3, Dc2, Cf3** y enroque.\n3. Plan: el **ataque de minorías**, **Tab1, b4 y b5**, contra sus peones de c6 y d5.\n\nTambién verás **4…Cxd5** (gran centro con **e4**), **3…Ae7** (alfil a **f4**) y la **Tarrasch 3…c5**, donde las negras aceptan un peón aislado.',
      summary: '**Claves de la Ortodoxa**\n• Cambio en d5 y Ag5; después e3, Ad3, Dc2, Cf3 y enroque.\n• Ataque de minorías: b4-b5 para dejarle un peón débil en c6.\n• 4…Cxd5 → 5.e4: gran centro.\n• Tarrasch: fianchetto (g3, Ag2) y presión contra el peón aislado de d5.',
      quizzes: [
        q('En el Cambio, ¿qué plan sigues después de enrocar?', ['El ataque de minorías: b4 y b5', 'Enroque largo y g4', 'Cambiar las damas enseguida']),
        q('Tras 4.cxd5 recapturan 4…Cxd5. ¿Qué haces?', ['5.e4, ocupando el centro con tiempo', '5.Ag5', '5.g3']),
        q('Contra la Tarrasch, ¿dónde colocas el alfil de f1?', ['En g2, presionando el peón de d5', 'En d3', 'En b5']),
      ],
    }),
    lesson('dama', 'gd-aceptado', {
      intro: '**2…dxc4** (Aceptado): se comen el peón, pero no podrán quedárselo.\n\nTu respuesta: **3.e4**, todo el centro. Luego recuperas el peón con **Axc4**.\n• **3…e5**: **4.Cf3 exd4 5.Axc4**, enroque y **Db3** contra b7.\n• **3…Cf6**: **4.e5 Cd5 5.Axc4**: espacio y tiempo.\n• **3…c5**: **4.d5**, un peón incómodo en el centro.\n• **3…b5?!**: **a4** y **Cc3**: el peón de b5 cae.',
      summary: '**Claves del Aceptado**\n• 3.e4 y Axc4: el peón vuelve siempre.\n• Db3 ataca b7 (y f7).\n• Si sostienen c4 con …b5, ataca la cadena con a4.',
      quizzes: [
        q('Contra 2…dxc4, ¿qué juegas?', ['3.e4, ocupando todo el centro', '3.Da4+ siempre', '3.b3']),
        q('Si intentan sostener c4 con …b5, ¿cómo atacas la cadena?', ['Con a4', 'Con h4', 'Con Ae3']),
        q('Tras 3…Cf6, ¿qué haces con el peón de e4?', ['Lo avanzas a e5 echando al caballo', 'Lo defiendes con f3', 'Lo cambias']),
      ],
    }),
    lesson('dama', 'gd-eslava', {
      intro: '**2…c6** (Eslava) sostiene d5 sin encerrar el alfil de c8.\n\nTu sistema es la **Eslava lenta**: **3.Cf3 Cf6 4.e3**. Sólido y fácil:\n• **4…Af5**: **cxd5** y **Db3**: sin el alfil en c8, el peón de b7 sufre.\n• **4…Ag4**: **h3**, y te quedas la pareja de alfiles.\n• **4…e6** (Semieslava): **Cc3, Dc2, Ad3** y luego **e4**.\n• **3…dxc4**: **e3**, y si lo defienden con …b5, **a4** y **b3**.',
      summary: '**Claves de la Eslava**\n• 4.e3: sólido; el alfil de f1 recupera c4.\n• Si su alfil sale (…Af5, …Ag4): ataca b7 con Db3 o pide la pareja de alfiles con h3.\n• Semieslava: Dc2 y el avance e4.\n• Contra …b5: a4 y b3.',
      quizzes: [
        q('En la Eslava, cuando el alfil negro sale a f5, ¿qué peón suyo queda débil?', ['b7', 'h7', 'e6']),
        q('Contra 4…Ag4, ¿qué consigues con h3?', ['La pareja de alfiles', 'Ganar un peón', 'Enrocar antes']),
        q('En la Semieslava, ¿qué avance central preparas con Dc2?', ['e4', 'f4', 'b4']),
      ],
    }),
    lesson('dama', 'gd-otras', {
      intro: 'Defensas menos comunes:\n• **Albin 2…e5**: acepta con **3.dxe5**. Tras **3…d4 4.Cf3 Cc6 5.g3**, fianchetto y enroque: tienes un peón de más. ¡No juegues **4.e3?**: tras …Ab4+ y …dxe3 hay una trampa que acaba en coronación!\n• **Chigorin 2…Cc6**: **3.Cf3 Ag4 4.cxd5**, y te quedas la pareja de alfiles.\n• **Báltica 2…Af5**: **3.cxd5**, y su alfil acaba cambiado por tu caballo.\n• **Marshall 2…Cf6**: **3.cxd5** y luego **Cf3, Cbd2 y e4**.',
      summary: '**Claves**\n• Albin: 3.dxe5, Cf3, g3 y enroque. Nunca 4.e3.\n• Chigorin y Báltica: la pareja de alfiles es tuya.\n• Marshall: te comes d5 y preparas e4.\n\n(Este curso empieza con 1…d5. Si contestan a 1.d4 con 1…Cf6 u otra jugada, hará falta otro sistema.)',
      quizzes: [
        q('Contra el Contragambito Albin, ¿qué jugada debes evitar tras 3.dxe5 d4?', ['4.e3, por una trampa', '4.Cf3', '5.g3']),
        q('Contra la Chigorin y la Báltica, ¿qué ventaja suele quedarte?', ['La pareja de alfiles', 'Un peón de más', 'El enroque largo']),
      ],
    }),
  ],
};

export const CURSO_ALIEN = {
  id: 'curso-alien',
  rep: 'alien',
  title: 'Curso: el Gambito Alien',
  desc: 'Con blancas contra la Caro-Kann: el sacrificio 6.Cxf7!?, sus trampas y qué hacer si lo evitan.',
  icon: 'book',
  examSize: 10,
  examPass: 8,
  trainer: true,
  parallel: true,
  alwaysOpen: true,
  noPlacement: true,
  band: 'Cursos de apertura · gambitos',
  lessons: [
    lesson('alien', 'al-sacrificio', {
      fen: fenAfter('al-main', 10),
      intro: '**El Gambito Alien.** Tras **4…Cf6 5.Cg5 h6** sacrificas el caballo: **6.Cxf7!? Rxf7 7.Cf3**.\n\n**Aviso honesto:** Stockfish dice que las negras están mejor (unos dos peones). Es un **arma de sorpresa**: su rey queda al descubierto y defenderse cuesta mucho, sobre todo con poco tiempo.\n\nContra **7…c5**, la defensa principal:\n• **8.Ac4+** y, tras **8…e6**, **De2, Ad2 y enroque largo**; luego **h4** contra el rey.\n• **8…Re8**: **Dd3** y **Dg6+**.\n• **8…Cd5**: **Ce5+** y **Dh5**.\n• **8…Ae6??**: **Ce5+** y **Axe6**: ¡ganas!',
      summary: '**Claves del sacrificio**\n• 6.Cxf7 Rxf7 7.Cf3: desarrollo antes que material.\n• 8.Ac4+: el alfil en la diagonal de su rey.\n• Enroque largo y los peones del flanco de rey al ataque.\n• Los saltos del caballo a e5 con jaque castigan cualquier imprecisión.',
      quizzes: [
        q('¿Qué dice Stockfish del sacrificio 6.Cxf7?', ['Que es dudoso: las negras están mejor si se defienden bien', 'Que gana a la fuerza', 'Que es un error de principiante']),
        q('Tras 7…c5 8.Ac4+ Ae6??, ¿cómo lo castigas?', ['9.Ce5+ y luego Axe6', '9.Axe6+', '9.dxc5']),
        q('En la línea principal, ¿dónde enrocas?', ['Largo, para atacar con los peones del flanco de rey', 'Corto', 'No enrocas']),
      ],
    }),
    lesson('alien', 'al-defensas', {
      intro: 'Si en vez de 7…c5 se defienden de otra forma, el plan es el mismo: **desarrollo rápido** y **líneas abiertas** contra un rey sin enroque.\n• **7…e6**: **Ae3, Ad3, De2** y enroque largo.\n• **7…Ae6**: **Ad3**; si atacan tu centro, **dxc5**; luego enroque y **Af4**.\n• **7…Af5**: **Ce5+**, **g4** persiguiendo al alfil y **Ac4** contra e6.',
      summary: '**Claves**\n• Rey en el centro → abre columnas (dxc5, Te1).\n• Cada jaque de caballo en e5 gana tiempo.\n• Persigue a sus piezas con los peones (g4).',
      quizzes: [
        q('Contra un rey sin enroque, ¿qué te conviene?', ['Abrir líneas', 'Cerrar el centro', 'Cambiar las damas']),
        q('Tras 7…Af5 8.Ce5+ Re8, ¿cómo persigues al alfil?', ['9.g4', '9.Ad3', '9.h3']),
      ],
    }),
    lesson('alien', 'al-quinta', {
      intro: 'Tras **5.Cg5** no todos juegan …h6 enseguida. Si **defienden f7 antes de echar al caballo**, no hay sacrificio: lo retiras a **f3** y juegas normal.\n• **5…e6**: **Ad3** y, tras …h6, **C5f3**.\n• **5…Af5** o **5…Ag4**: cambia alfiles con **Ad3** y recaptura con la dama.\n• **5…c5**: **Ac4** contra f7 y **Ce2**.',
      summary: '**Claves**\n• Sin …h6 con f7 débil no hay Cxf7: el sacrificio necesita un rey sin defensores.\n• Cambia alfiles con Ad3 y saca la dama.\n• Cuando echen al caballo de g5, retíralo a f3.',
      quizzes: [
        q('Tras 5…e6 6.Ad3 h6, ¿sacrificas en f7?', ['No: f7 está defendido; retiras el caballo a f3', 'Sí, siempre', 'Sí, pero con el alfil']),
        q('Contra 5…Af5, ¿qué juegas?', ['6.Ad3, ofreciendo cambiar alfiles', '6.g4', '6.Cxf7']),
      ],
    }),
    lesson('alien', 'al-otras', {
      intro: 'Si no juegan 4…Cf6 no hay Gambito Alien, pero tienes planes claros:\n• **4…Af5**: **Cg3** atacando al alfil, **h4-h5** para ganar espacio y **Ad3** para cambiarlo.\n• **4…Cd7**: ¡también **5.Cg5**! Con **Ad3**, **C1f3** y **De2** presionas e6.\n\n**La trampa:** tras **5.Cg5 Cgf6 6.Ad3**, si juegan **6…h6??**, **7.Ce6!**: si toman con **…fxe6**, **Ag6** es mate.',
      summary: '**Claves**\n• 4…Af5 → Cg3, h4-h5 y Ad3.\n• 4…Cd7 → Cg5, Ad3, C1f3 y De2.\n• La trampa: 6…h6?? 7.Ce6! y Ag6#.',
      quizzes: [
        q('Tras 4…Cd7 5.Cg5 Cgf6 6.Ad3 h6??, ¿qué juegas?', ['7.Ce6!, y si …fxe6, Ag6 mate', '7.C5f3', '7.Cxf7']),
        q('Contra 4…Af5 5.Cg3 Ag6, ¿qué avance de peón gana espacio?', ['6.h4', '6.f4', '6.c4']),
      ],
    }),
  ],
};
