// Unidades de nivel 1300-1600: Táctica avanzada, Estrategia avanzada y
// Finales avanzados. Los pasos { type:'puzzle' } se sustituyen por puzzles
// reales de Lichess del tema y nivel indicados (ver course.js: resolveSteps).

const P = (themes, text, hint, min = 1300, max = 1600, maxMoves = 8) => ({ type: 'puzzle', themes, text, hint, min, max, maxMoves });
const PZ = (themes, count = 3, min = 1300, max = 1600) => ({ themes, min, max, count, maxMoves: 8 });

export const TACTICA3 = {
  id: 'tactica3',
  title: 'Táctica avanzada',
  desc: 'Descubiertas, jaque doble, peones que coronan, mates largos y cálculo con candidatas.',
  icon: 'zap',
  examSize: 10,
  examPass: 7,
  examPuzzles: { themes: ['discoveredAttack', 'doubleCheck', 'advancedPawn', 'promotion', 'mateIn3', 'mateIn4', 'sacrifice', 'intermezzo', 'kingsideAttack'], min: 1300, max: 1650, count: 7, maxMoves: 8 },
  lessons: [
    {
      id: 'descubiertos',
      title: 'Descubiertas y jaque doble',
      desc: 'Una pieza se aparta y la de detrás ataca.',
      puzzles: PZ(['discoveredAttack', 'doubleCheck']),
      practiceTheme: 'discoveredAttack',
      steps: [
        { type: 'info', text: 'Un **ataque descubierto** ocurre cuando mueves una pieza y **destapas** otra que estaba detrás (torre, alfil o dama).\n\n• Si la pieza destapada da jaque, es un **jaque descubierto**: la pieza que se mueve puede ir donde quiera, incluso a capturar la dama, porque el rival tiene que atender al jaque.\n• Si las dos dan jaque a la vez, es un **jaque doble**: la única defensa es **mover el rey**.\n\nBusca siempre tus piezas alineadas con el rey o la dama rival con una pieza tuya en medio.' },
        P(['discoveredAttack'], 'Puzzle de **ataque descubierto**. ¿Qué pieza tuya tapa una línea hacia algo valioso?', 'Mueve la pieza de delante con amenaza propia.'),
        P(['doubleCheck'], 'Puzzle con **jaque doble**. Ante un jaque doble solo se puede mover el rey.', 'Busca una jugada que dé jaque con dos piezas a la vez.'),
      ],
      test: [
        { type: 'quiz', text: 'Ante un **jaque doble**, el rival…', options: ['Solo puede mover el rey', 'Puede tapar con una pieza', 'Puede capturar una de las piezas que dan jaque'], answer: 0 },
        { type: 'quiz', text: 'En un **jaque descubierto**, la pieza que se mueve…', options: ['Puede atacar lo que quiera: el rival tiene que salir del jaque', 'Tiene que dar jaque también', 'Debe volver a su casilla'], answer: 0 },
      ],
    },
    {
      id: 'peones-avanzados',
      title: 'Peones avanzados',
      desc: 'Coronar con tácticas: desviar, despejar, sacrificar.',
      puzzles: PZ(['advancedPawn', 'promotion']),
      practiceTheme: 'advancedPawn',
      steps: [
        { type: 'info', text: 'Un peón en la **séptima** (o en la sexta, bien apoyado) vale casi tanto como una pieza: el rival tiene que vigilar su casilla de coronación.\n\nTácticas típicas:\n• **Desviar** a la pieza que vigila la casilla de coronación.\n• **Sacrificar** una pieza para abrir paso al peón.\n• **Coronar con jaque** o con amenaza para ganar el tiempo que falta.' },
        P(['advancedPawn'], 'Puzzle con un **peón avanzado**. ¿Quién vigila su casilla de coronación?', 'Desvía o elimina a la pieza que impide coronar.'),
        P(['promotion'], 'Puzzle de **coronación**. Calcula hasta el final: a veces conviene coronar en otra pieza.', 'Antes de coronar, comprueba si hay jaque o ahogado.'),
      ],
      test: [
        { type: 'quiz', text: 'Tu peón está en séptima y una torre rival vigila su casilla de coronación. Una idea típica es…', options: ['Desviar esa torre con un ataque o un sacrificio', 'Retirar el peón', 'Cambiar damas sin más'], answer: 0 },
        { type: 'quiz', text: '¿Cuándo conviene coronar en caballo?', options: ['Cuando el caballo da jaque o evita un ahogado y la dama no', 'Nunca', 'Siempre que se pueda'], answer: 0 },
      ],
    },
    {
      id: 'mates-largos',
      title: 'Mates en 3 y en 4',
      desc: 'Atacar al rey calculando líneas forzadas.',
      puzzles: PZ(['mateIn3', 'mateIn4', 'smotheredMate']),
      practiceTheme: 'mateIn3',
      steps: [
        { type: 'info', text: 'En los mates largos casi todas las jugadas son **forzantes**: jaques, capturas y amenazas de mate.\n\nCómo calcularlos:\n1. Mira qué casillas le quedan al rey rival.\n2. Prueba primero los jaques, incluso los que entregan material.\n3. Tras cada jaque, comprueba **todas** las respuestas del rival: tapar, capturar y mover el rey.' },
        P(['mateIn3'], 'Puzzle: **mate en 3**.', 'Empieza por el jaque que deja al rey con menos casillas.'),
        P(['mateIn4'], 'Puzzle: **mate en 4**. Tómate tu tiempo antes de mover.', 'Jaques que obliguen al rey a ir hacia tus piezas.', 1300, 1700),
      ],
      test: [
        { type: 'quiz', text: 'En un mate largo, después de cada jaque tuyo debes comprobar…', options: ['Todas las respuestas del rival: tapar, capturar y mover el rey', 'Solo la respuesta que te parece más natural', 'Nada: el jaque siempre funciona'], answer: 0 },
        { type: 'quiz', text: 'El **mate de la coz** (ahogado del rey por sus propias piezas) lo da…', options: ['Un caballo', 'Una torre', 'Un peón'], answer: 0 },
      ],
    },
    {
      id: 'candidatas',
      title: 'Cálculo: jugadas candidatas',
      desc: 'Un método para no dejarte nada.',
      puzzles: PZ(['sacrifice', 'intermezzo', 'quietMove']),
      practiceTheme: 'sacrifice',
      steps: [
        { type: 'info', text: 'A partir de 1300, la mayoría de partidas se pierden por **no mirar una jugada** del rival. Método en cada turno:\n\n1. **¿Qué amenaza el rival?** con su última jugada.\n2. **Jugadas candidatas**: apunta 2-3 jugadas, empezando por jaques, capturas y amenazas (para ti **y** para el rival).\n3. Calcula cada una hasta una posición tranquila y compárala.\n4. **Comprobación final** antes de soltar la pieza: ¿qué jaques, capturas y amenazas tiene el rival después de mi jugada?' },
        P(['sacrifice'], 'Puzzle con **sacrificio**. Haz la lista de candidatas antes de mover.', 'Jaques y capturas primero, aunque entreguen material.'),
        P(['intermezzo'], 'Puzzle de **jugada intermedia**. La respuesta "obligada" no es la mejor.', 'Antes de recapturar, ¿tienes algo más fuerte?'),
      ],
      test: [
        { type: 'quiz', text: '¿Qué es lo **primero** que te preguntas en cada turno?', options: ['¿Qué amenaza el rival con su última jugada?', '¿Qué pieza es la más bonita?', '¿Cuánto tiempo me queda?'], answer: 0 },
        { type: 'quiz', text: 'La **comprobación final** antes de mover consiste en…', options: ['Mirar los jaques, capturas y amenazas del rival tras tu jugada', 'Volver a mirar tu jugada favorita', 'Contar las piezas'], answer: 0 },
      ],
    },
  ],
};

// Posición de referencia: caballo fuerte en d4 contra alfil malo (peones negros en casillas claras).
const FEN_ALFIL_MALO = '8/p2b1k1p/1p2p1p1/3pP3/3N1P2/1P4P1/P4K1P/8 w - - 0 1';
const FEN_RETRASADO = '6k1/pp3ppp/3p4/4p3/4P3/8/PP3PPP/6K1 w - - 0 1';

export const ESTRATEGIA2 = {
  id: 'estrategia2',
  title: 'Estrategia avanzada',
  desc: 'Alfil contra caballo, casillas débiles, ataque al rey y profilaxis.',
  icon: 'target',
  examSize: 8,
  examPass: 6,
  examPuzzles: { themes: ['kingsideAttack', 'exposedKing', 'defensiveMove', 'quietMove'], min: 1300, max: 1600, count: 3, maxMoves: 8 },
  lessons: [
    {
      id: 'alfil-caballo',
      title: 'Alfil contra caballo',
      desc: 'Qué pieza es mejor según la posición.',
      steps: [
        { type: 'info', text: 'Alfil y caballo valen lo mismo (3), pero no son iguales:\n• El **alfil** prefiere posiciones **abiertas** y peones en los **dos flancos**: llega lejos rápido.\n• El **caballo** prefiere posiciones **cerradas** y **puestos avanzados**: salta por encima de los peones.\n• La **pareja de alfiles** es una ventaja en posiciones abiertas.\n• Un **alfil malo** tiene sus peones en casillas de su color: se bloquea solo.' },
        { type: 'quiz', fen: FEN_ALFIL_MALO, text: '¿Quién está mejor en este final?', options: ['Las blancas: caballo fuerte contra alfil malo', 'Las negras: el alfil siempre es mejor', 'Están exactamente igual'], answer: 0, explain: 'Los peones negros d5, e6 y b6 están en casillas claras, como su alfil: el alfil no tiene objetivos. El caballo de d4 no puede ser expulsado por ningún peón.' },
        { type: 'square', fen: FEN_ALFIL_MALO, answer: ['d5', 'e6'], any: true, text: 'Toca un peón negro que **bloquea a su propio alfil**.', hint: 'Mira los peones centrales en casillas claras.' },
        { type: 'quiz', text: 'Posición abierta con peones en los dos flancos. ¿Qué prefieres?', options: ['El alfil', 'El caballo'], answer: 0 },
      ],
      test: [
        { type: 'quiz', text: 'Posición cerrada, con cadenas de peones bloqueadas. ¿Qué pieza suele ser mejor?', options: ['El caballo', 'El alfil'], answer: 0 },
        { type: 'quiz', text: 'La **pareja de alfiles** es especialmente fuerte en…', options: ['Posiciones abiertas', 'Posiciones cerradas', 'Ninguna: es igual que un alfil y un caballo'], answer: 0 },
        { type: 'square', fen: FEN_ALFIL_MALO, orientation: 'b', answer: ['d7'], text: 'Juegas con negras. Toca tu **alfil malo**.' },
        { type: 'quiz', text: 'Para mejorar un alfil malo, puedes…', options: ['Poner tus peones en casillas del otro color o cambiar el alfil', 'Ponerle más peones delante', 'Dejarlo en su casilla inicial'], answer: 0 },
        { type: 'quiz', fen: FEN_ALFIL_MALO, text: '¿Por qué es tan fuerte el caballo de d4?', options: ['Ningún peón negro puede atacarlo', 'Está defendido por la dama', 'Da jaque'], answer: 0 },
      ],
    },
    {
      id: 'debilidades',
      title: 'Casillas débiles y peones retrasados',
      desc: 'Huecos que duran toda la partida.',
      steps: [
        { type: 'info', text: 'Una **casilla débil** (o hueco) es una casilla que **ningún peón tuyo puede defender ya**. El rival puede instalar allí una pieza para siempre.\n\nUn **peón retrasado** se ha quedado atrás respecto a sus vecinos: no lo puede defender ningún peón y la casilla de delante es un hueco.\n\n**Principio de las dos debilidades**: una sola debilidad se defiende; ataca una, crea otra en el otro flanco y el rival no podrá con las dos.' },
        { type: 'square', fen: 'r4rk1/pp3p1p/6p1/8/8/8/PP3PPP/R4RK1 w - - 0 1', answer: ['f6', 'h6'], any: true, text: 'Toca un **hueco** del enroque negro: una casilla cerca del rey que ya no puede defender ningún peón negro.', hint: 'El peón de g7 ya no está: ¿qué casillas protegía?' },
        { type: 'square', fen: FEN_RETRASADO, answer: ['d6'], text: 'Toca el **peón retrasado** negro.' },
        { type: 'square', fen: FEN_RETRASADO, answer: ['d5'], text: 'Toca la **casilla débil** que deja delante de él (ningún peón negro puede atacarla).' },
      ],
      test: [
        { type: 'quiz', text: 'Una **casilla débil** es una casilla que…', options: ['Ningún peón tuyo puede defender ya', 'Está vacía', 'Está en el borde'], answer: 0 },
        { type: 'square', fen: FEN_RETRASADO, orientation: 'b', answer: ['d6'], text: 'Juegas con negras. Toca tu **peón retrasado**.' },
        { type: 'quiz', text: 'El **principio de las dos debilidades** dice que…', options: ['Con dos debilidades en flancos distintos, el rival no puede defender ambas', 'Hay que tener dos peones pasados', 'Hay que cambiar dos piezas'], answer: 0 },
        { type: 'quiz', fen: FEN_RETRASADO, text: '¿Qué pieza blanca querrías instalar en d5?', options: ['Un caballo: allí no lo puede echar ningún peón', 'El rey', 'Ninguna'], answer: 0 },
        { type: 'quiz', text: 'Mover los peones de tu enroque…', options: ['Crea casillas débiles cerca de tu rey', 'Siempre lo hace más seguro', 'No cambia nada'], answer: 0 },
      ],
    },
    {
      id: 'ataque-rey',
      title: 'Ataque al rey',
      desc: 'Enroques opuestos, abrir líneas y llevar piezas.',
      puzzles: PZ(['kingsideAttack', 'exposedKing']),
      practiceTheme: 'kingsideAttack',
      steps: [
        { type: 'info', text: 'Para atacar al rey necesitas **más piezas** cerca de él que el rival defendiendo.\n\n• Con **enroques opuestos** (uno corto y otro largo), lanza los **peones** contra el enroque rival: tu rey no se debilita. Es una carrera: el primero que abre líneas gana.\n• Con **enroques al mismo lado**, ataca con **piezas** y deja quietos los peones de tu enroque.\n• Abre **líneas** (columnas y diagonales) hacia el rey: a veces con un sacrificio.' },
        P(['kingsideAttack'], 'Puzzle de **ataque al rey**. Cuenta atacantes y defensores.', 'Busca el sacrificio que abre el enroque.'),
        P(['exposedKing'], 'Puzzle con el **rey expuesto**. Ya no tiene peones delante: aprovéchalo.', 'Jaques que lo lleven hacia el centro o hacia tus piezas.'),
      ],
      test: [
        { type: 'quiz', text: 'Con **enroques opuestos**, lo típico es…', options: ['Lanzar los peones contra el enroque rival', 'Cambiar todas las piezas', 'Llevar el rey al centro'], answer: 0 },
        { type: 'quiz', text: 'Con los dos reyes enrocados en corto, ¿con qué atacas?', options: ['Con piezas, sin debilitar los peones de tu enroque', 'Con los peones de tu enroque', 'Con el rey'], answer: 0 },
      ],
    },
    {
      id: 'profilaxis',
      title: 'Profilaxis',
      desc: 'Pensar qué quiere el rival y evitarlo.',
      puzzles: PZ(['defensiveMove', 'quietMove']),
      practiceTheme: 'defensiveMove',
      steps: [
        { type: 'info', text: '**Profilaxis** es preguntarse: *si ahora pudiera jugar el rival dos veces, ¿qué haría?* Y evitarlo antes de que ocurra.\n\nEjemplos: dar una salida al rey (h3) antes de que llegue un mate del pasillo, quitarle una buena casilla a un caballo, o defender una pieza que va a quedar atacada.\n\nLos jugadores fuertes no solo atacan: **reducen las opciones** del rival.' },
        P(['defensiveMove'], 'Puzzle de **defensa**: el rival amenaza algo serio.', 'Primero encuentra la amenaza; luego la jugada que la para.'),
        P(['quietMove'], 'Puzzle de **jugada tranquila**: sin jaque ni captura, pero decisiva.', 'Quítale casillas o defensas al rival.'),
      ],
      test: [
        { type: 'quiz', text: 'La **profilaxis** consiste en…', options: ['Adivinar el plan del rival y evitarlo antes de que ocurra', 'Atacar siempre', 'Cambiar damas pronto'], answer: 0 },
        { type: 'quiz', text: 'Jugar h3 para dar una salida a tu rey es un ejemplo de…', options: ['Profilaxis contra el mate del pasillo', 'Ataque al rey', 'Pérdida de tiempo siempre'], answer: 0 },
      ],
    },
  ],
};

const FEN_CLAVE = '8/8/4k3/8/3K4/4P3/8/8 w - - 0 1';
const FEN_ALFIL_EQUIV = '7k/8/6K1/7P/8/8/8/5B2 b - - 0 1';
const FEN_ALEJADO = '8/6pp/8/4k3/P7/3K4/6PP/8 w - - 0 1';

export const FINALES3 = {
  id: 'finales3',
  title: 'Finales avanzados',
  desc: 'Casillas clave, alfiles, zugzwang y el peón pasado alejado.',
  icon: 'flag',
  examSize: 8,
  examPass: 6,
  examPuzzles: { themes: ['pawnEndgame', 'bishopEndgame', 'knightEndgame', 'zugzwang', 'rookEndgame'], min: 1300, max: 1650, count: 5, maxMoves: 8 },
  lessons: [
    {
      id: 'casillas-clave',
      title: 'Casillas clave',
      desc: 'Dónde tiene que llegar tu rey para coronar.',
      steps: [
        { type: 'info', fen: '7k/8/8/8/4P3/8/8/4K3 w - - 0 1', marks: { d6: 'hint', e6: 'hint', f6: 'hint' }, text: 'Las **casillas clave** de un peón son las casillas a las que, si llega tu rey, **el peón corona siempre**, juegue lo que juegue el rival.\n\nPara un peón en su 2ª, 3ª o 4ª fila (aquí e4), son las **tres casillas dos filas por delante** del peón (d6, e6 y f6).\n\nAsí que la pregunta no es "¿puedo empujar el peón?", sino "¿puede mi rey llegar a una casilla clave?". Para conseguirlo, usa la **oposición**.' },
        { type: 'square', fen: '7k/8/8/8/2P5/8/8/2K5 w - - 0 1', answer: ['b6', 'c6', 'd6'], any: true, text: 'Toca una **casilla clave** del peón de c4.', hint: 'Dos filas por delante del peón: la casilla de delante y sus vecinas.' },
        { type: 'play', fen: FEN_CLAVE, goal: 'promote', maxMoves: 15, text: 'Corona contra el motor (máximo 15 jugadas). Las casillas clave del peón de e3 son d5, e5 y f5: llévale el rey.', hint: 'Primero Re4 para tomar la oposición; cuando el rey negro se aparte, entra por el otro lado.', success: '¡Coronado! Tu rey llegó a una casilla clave.' },
      ],
      test: [
        { type: 'quiz', text: 'Si tu rey llega a una **casilla clave** de tu peón…', options: ['El peón corona juegue lo que juegue el rival', 'Son tablas', 'Tienes que empujar el peón enseguida'], answer: 0 },
        { type: 'square', fen: '7k/8/8/8/8/5P2/8/K7 w - - 0 1', answer: ['e5', 'f5', 'g5'], any: true, text: 'Toca una **casilla clave** del peón de f3.' },
        { type: 'play', fen: FEN_CLAVE, goal: 'promote', maxMoves: 15, text: 'Corona el peón (máximo 15 jugadas).' },
        { type: 'quiz', fen: FEN_CLAVE, text: 'Juegan las blancas. ¿Qué jugada toma la oposición?', options: ['Re4', 'e4', 'Rc4'], answer: 0 },
        { type: 'quiz', text: 'Para que tu rey llegue a una casilla clave, la técnica principal es…', options: ['La oposición', 'Avanzar el peón primero', 'El enroque'], answer: 0 },
      ],
    },
    {
      id: 'finales-alfiles',
      puzzles: PZ(['bishopEndgame'], 2),
      practiceTheme: 'bishopEndgame',
      title: 'Finales de alfiles',
      desc: 'El alfil del color equivocado y los alfiles de distinto color.',
      steps: [
        { type: 'info', fen: FEN_ALFIL_EQUIV, text: 'Dos excepciones muy útiles para **salvar** finales perdidos:\n\n• **Alfil del color equivocado**: con peón de **torre** (a o h) y un alfil que **no controla** la casilla de coronación, el rey defensor se mete en la esquina y son **tablas**, aunque haya una pieza de más.\n• **Alfiles de distinto color**: si a cada bando le queda un alfil y son de colores distintos, muchas veces son tablas incluso con uno o dos peones de menos: el defensor bloquea los peones en las casillas de su alfil.' },
        { type: 'quiz', fen: FEN_ALFIL_EQUIV, text: 'El peón blanco corona en h8. ¿Controla esa casilla el alfil blanco?', options: ['No: h8 es oscura y el alfil va por casillas claras', 'Sí'], answer: 0 },
        { type: 'play', fen: FEN_ALFIL_EQUIV, goal: 'hold', maxMoves: 10, text: 'Juegas con negras. **Aguanta las tablas** 10 jugadas: no salgas de la esquina.', hint: 'Mueve entre h8 y g8. Si te dan jaque en g8, vuelve a h8.', success: '¡Tablas! El alfil no puede echarte de la esquina.' },
      ],
      test: [
        { type: 'quiz', text: 'Rey, alfil de casillas claras y peón de h contra rey solo en h8. Resultado normal:', options: ['Tablas', 'Ganan siempre las blancas'], answer: 0 },
        { type: 'quiz', text: 'Final de alfiles de **distinto color** con un peón de diferencia. Lo más habitual es…', options: ['Tablas', 'Victoria segura del que tiene el peón'], answer: 0 },
        { type: 'play', fen: FEN_ALFIL_EQUIV, goal: 'hold', maxMoves: 10, text: 'Juegas con negras: aguanta las tablas 10 jugadas.' },
        { type: 'quiz', text: 'Defendiendo con alfiles de distinto color, ¿dónde bloqueas los peones rivales?', options: ['En casillas del color de tu alfil', 'En casillas del color del alfil rival', 'Da igual'], answer: 0 },
      ],
    },
    {
      id: 'zugzwang',
      title: 'Zugzwang y triangulación',
      desc: 'Cuando mover es lo peor que te puede pasar.',
      puzzles: PZ(['zugzwang', 'bishopEndgame', 'knightEndgame']),
      practiceTheme: 'zugzwang',
      steps: [
        { type: 'info', text: '**Zugzwang**: el rival está obligado a mover y **cualquier jugada empeora su posición**. En los finales es una de las armas principales.\n\n**Triangulación**: si necesitas que le toque mover al rival en la misma posición, mueve tu rey en un **triángulo** de tres casillas mientras el rey rival solo puede ir y volver entre dos. Así "pierdes" un tiempo y le pasas el turno.' },
        P(['zugzwang'], 'Puzzle de **zugzwang**. A veces la mejor jugada es una que no hace nada.', '¿Qué pasaría si fuera el turno del rival en esta misma posición?'),
        P(['bishopEndgame', 'knightEndgame'], 'Puzzle de **final de piezas menores**.', 'Rey activo y peones pasados: ¡cuenta los tiempos!'),
      ],
      test: [
        { type: 'quiz', text: 'El **zugzwang** es cuando…', options: ['Cualquier jugada empeora tu posición, pero estás obligado a mover', 'Das jaque perpetuo', 'Te quedas sin tiempo'], answer: 0 },
        { type: 'quiz', text: 'La **triangulación** sirve para…', options: ['Perder un tiempo y pasarle el turno al rival', 'Dar mate con tres piezas', 'Coronar más rápido'], answer: 0 },
      ],
    },
    {
      id: 'peon-alejado',
      title: 'El peón pasado alejado',
      desc: 'Desviar al rey rival y comerse el otro flanco.',
      puzzles: PZ(['pawnEndgame'], 2),
      practiceTheme: 'pawnEndgame',
      steps: [
        { type: 'info', fen: FEN_ALEJADO, text: 'Un **peón pasado alejado** (lejos del resto de peones) es la ventaja más fuerte de los finales de peones:\n1. Lo empujas y el rey rival **tiene que ir a pararlo**.\n2. Mientras tanto, tu rey se va al **otro flanco** y se come los peones.\n\nAquí el peón de a4 va a desviar al rey negro; tu rey irá a por g7 y h7.' },
        { type: 'play', fen: FEN_ALEJADO, goal: 'promote', maxMoves: 30, text: 'Corona un peón contra el motor (máximo 30 jugadas).', hint: 'Empuja el peón de a; cuando el rey negro se vaya a por él, tu rey va hacia g7 y h7.', success: '¡Coronado! Así se usa un peón pasado alejado.' },
      ],
      test: [
        { type: 'quiz', text: 'Un **peón pasado alejado** es fuerte porque…', options: ['Desvía al rey rival lejos del resto de peones', 'No se puede capturar', 'Corona en una sola jugada'], answer: 0 },
        { type: 'quiz', text: 'Mientras el rey rival persigue tu peón alejado, tu rey debe…', options: ['Ir a comerse los peones del otro flanco', 'Quedarse quieto', 'Perseguir también al peón'], answer: 0 },
        { type: 'play', fen: FEN_ALEJADO, goal: 'promote', maxMoves: 30, text: 'Corona un peón (máximo 30 jugadas).' },
      ],
    },
  ],
};
