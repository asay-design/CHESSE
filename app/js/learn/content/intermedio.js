// Unidades de nivel 800-1300: Táctica intermedia, Estrategia del medio juego
// y Finales de torres. Los pasos { type:'puzzle' } se sustituyen por puzzles
// reales de Lichess del tema y nivel indicados (ver course.js: resolveSteps).

const P = (themes, text, hint, min = 900, max = 1300, maxMoves = 6) => ({ type: 'puzzle', themes, text, hint, min, max, maxMoves });

export const TACTICA2 = {
  id: 'tactica2',
  title: 'Táctica intermedia',
  desc: 'Desviación, atracción, eliminar al defensor, jugada intermedia, sacrificios y mate en 3.',
  icon: 'zap',
  examSize: 10,
  examPass: 7,
  examPuzzles: { themes: ['deflection', 'attraction', 'capturingDefender', 'intermezzo', 'xRayAttack', 'sacrifice', 'mateIn3', 'quietMove'], min: 900, max: 1400, count: 7, maxMoves: 6 },
  lessons: [
    {
      id: 'desviacion',
      title: 'Desviación y atracción',
      desc: 'Obligar a una pieza a ir donde tú quieres.',
      puzzles: { themes: ['deflection', 'attraction'], min: 900, max: 1300, count: 3, maxMoves: 6 },
      practiceTheme: 'deflection',
      steps: [
        { type: 'info', text: 'En el nivel intermedio, las tácticas se esconden detrás de **piezas con trabajo**.\n\n**Desviación**: una pieza rival defiende algo importante (una casilla de mate, otra pieza). Le ofreces algo o la atacas para **sacarla de su puesto**.\n\n**Atracción**: al revés, **obligas** a una pieza (a menudo el rey) a ir a una casilla mala, normalmente con un sacrificio, para luego aprovecharlo.' },
        P(['deflection'], 'Puzzle de **desviación**. Pregúntate: ¿qué pieza rival defiende algo importante?', 'Ataca o captura con jaque para desviar al defensor.'),
        P(['attraction'], 'Puzzle de **atracción**. Busca un sacrificio que lleve al rey o a una pieza rival a una casilla peor.', 'A menudo empieza con un jaque que obliga a capturar.'),
      ],
      test: [
        { type: 'quiz', text: 'La **desviación** consiste en…', options: ['Sacar a una pieza rival de su tarea de defensa', 'Mover tu rey lejos del peligro', 'Cambiar damas'], answer: 0 },
        { type: 'quiz', text: 'En una **atracción** normalmente…', options: ['Sacrificas para llevar al rey o una pieza a una casilla mala', 'Avanzas un peón pasado', 'Enrocas largo'], answer: 0 },
      ],
    },
    {
      id: 'defensor',
      title: 'Eliminar al defensor',
      desc: 'Captura la pieza que lo sostiene todo.',
      puzzles: { themes: ['capturingDefender', 'clearance'], min: 900, max: 1300, count: 3, maxMoves: 6 },
      practiceTheme: 'capturingDefender',
      steps: [
        { type: 'info', text: '**Eliminar al defensor**: si una pieza rival está defendida solo por otra, **captura la defensora** (aunque pierdas material) y la primera queda colgada.\n\n**Despeje**: a veces tu propia pieza estorba. La mueves con amenaza para **dejar libre** una casilla o una línea para otra pieza.' },
        P(['capturingDefender'], 'Puzzle: **elimina al defensor**. Busca la pieza rival que protege algo valioso.', 'Cuenta atacantes y defensores de cada pieza rival.'),
        P(['clearance'], 'Puzzle de **despeje**: alguna de tus piezas estorba a otra.', '¿Qué pieza tuya, al moverse con amenaza, abre una línea?'),
      ],
      test: [
        { type: 'quiz', text: 'Si una torre rival solo está defendida por un caballo, una buena idea es…', options: ['Capturar el caballo para que la torre quede colgada', 'Ignorarlo', 'Cambiar damas'], answer: 0 },
        { type: 'quiz', text: 'Un **despeje** es…', options: ['Mover una pieza tuya que estorba para liberar una casilla o línea', 'Cambiar todas las piezas', 'Avanzar los peones del enroque'], answer: 0 },
      ],
    },
    {
      id: 'intermedia',
      title: 'Jugada intermedia y rayos X',
      desc: 'No respondas siempre lo que se espera.',
      puzzles: { themes: ['intermezzo', 'xRayAttack', 'interference'], min: 900, max: 1300, count: 3, maxMoves: 6 },
      practiceTheme: 'intermezzo',
      steps: [
        { type: 'info', text: '**Jugada intermedia** (zwischenzug): el rival captura y esperas recapturar… pero antes juegas otra jugada con **amenaza más fuerte** (un jaque, un ataque a la dama). Luego recapturas igualmente.\n\n**Rayos X**: una pieza ataca o defiende **a través** de otra.\n\n**Interferencia**: pones una pieza **entre** dos piezas rivales que se defienden para cortar su conexión.' },
        P(['intermezzo'], 'Puzzle de **jugada intermedia**. Antes de recapturar, ¿hay algo más fuerte?', 'Busca jaques y ataques a piezas grandes antes de recuperar el material.'),
        P(['xRayAttack', 'interference'], 'Puzzle de **rayos X o interferencia**. Mira las líneas que atraviesan varias piezas.', 'Fíjate en columnas, filas y diagonales con varias piezas en fila.'),
      ],
      test: [
        { type: 'quiz', text: 'Una **jugada intermedia** es…', options: ['Una jugada con amenaza fuerte antes de la respuesta "obligada"', 'Una jugada a mitad de partida', 'Una jugada de peón tranquila'], answer: 0 },
        { type: 'quiz', text: 'Un ataque en **rayos X** es cuando…', options: ['Una pieza ataca o defiende a través de otra', 'Das jaque con dos piezas', 'Atacas con un peón'], answer: 0 },
      ],
    },
    {
      id: 'combinaciones',
      title: 'Sacrificios y mate en 3',
      desc: 'Calcular líneas forzadas.',
      puzzles: { themes: ['sacrifice', 'mateIn3'], min: 900, max: 1400, count: 3, maxMoves: 6 },
      practiceTheme: 'mateIn3',
      steps: [
        { type: 'info', text: 'Una **combinación** es una serie de jugadas forzadas (jaques, capturas, amenazas) que gana algo. A menudo empieza con un **sacrificio**.\n\nCómo calcular:\n1. Haz la lista de jugadas forzantes.\n2. Para cada una, mira **todas** las respuestas del rival.\n3. Sigue solo las líneas forzadas; si el rival tiene una respuesta tranquila buena, la combinación no funciona.' },
        P(['mateIn3'], 'Puzzle: **mate en 3**. Empieza por los jaques.', 'Jaques primero; luego capturas; luego amenazas.', 900, 1400),
        P(['sacrifice'], 'Puzzle con **sacrificio**. Entrega material si la línea es forzada.', '¿Qué jaque o captura deja al rival sin buenas respuestas?', 900, 1400),
      ],
      test: [
        { type: 'quiz', text: 'Al calcular una combinación, ¿qué jugadas miras primero?', options: ['Jaques, capturas y amenazas', 'Jugadas de peón', 'Jugadas de rey'], answer: 0 },
        { type: 'quiz', text: 'Un sacrificio es bueno si…', options: ['Lleva a una línea forzada que gana más de lo que entregas', 'Es bonito', 'El rival tiene poco tiempo'], answer: 0 },
      ],
    },
    {
      id: 'calculo',
      title: 'Jugadas tranquilas y defensa',
      desc: 'Cuando no hay jaques: amenazas silenciosas y defenderse bien.',
      puzzles: { themes: ['quietMove', 'trappedPiece', 'defensiveMove'], min: 900, max: 1400, count: 3, maxMoves: 6 },
      practiceTheme: 'quietMove',
      steps: [
        { type: 'info', text: 'No todas las tácticas empiezan con jaque. Una **jugada tranquila** puede crear una amenaza imparable (por ejemplo, encerrar una pieza: **pieza atrapada**).\n\nY a veces lo importante es **defender**: antes de cada jugada, pregúntate qué quiere hacer el rival.' },
        P(['trappedPiece'], 'Puzzle: hay una **pieza rival atrapada**. Quítale las casillas de escape.', '¿Qué pieza rival tiene pocas casillas? Atácala.', 900, 1400),
        P(['defensiveMove'], 'Puzzle de **defensa**: encuentra la única jugada que te salva.', 'Primero mira qué amenaza el rival.', 900, 1400),
      ],
      test: [
        { type: 'quiz', text: 'Una **jugada tranquila** es…', options: ['Una jugada sin jaque ni captura que crea una amenaza fuerte', 'Una jugada que no hace nada', 'Un enroque'], answer: 0 },
        { type: 'quiz', text: 'Antes de cada jugada conviene preguntarse…', options: ['¿Qué amenaza el rival?', '¿Cuánto tiempo me queda?', '¿Qué pieza es más bonita?'], answer: 0 },
      ],
    },
  ],
};

export const ESTRATEGIA = {
  id: 'estrategia',
  title: 'Estrategia del medio juego',
  desc: 'Qué hacer cuando no hay táctica: piezas activas, columnas, peones y cambios.',
  icon: 'target',
  examSize: 8,
  examPass: 6,
  lessons: [
    {
      id: 'actividad',
      title: 'Actividad de las piezas',
      desc: 'Puestos avanzados y tu peor pieza.',
      steps: [
        { type: 'info', text: 'Cuando no hay táctica, juega para **mejorar tus piezas**:\n• Busca tu **peor pieza** (la que hace menos) y mejórala.\n• Un **puesto avanzado** es una casilla protegida por tus peones donde ningún peón rival puede echar a tu pieza. Es ideal para un caballo.\n• "Caballo en el borde, caballo muerto": en el borde controla pocas casillas.' },
        { type: 'square', fen: 'r2q1rk1/pp2bppp/3p4/8/2P1P3/2N2P2/PP4PP/R2Q1RK1 w - - 0 1', answer: ['d5'], text: 'Toca la casilla a la que debería ir el caballo blanco: un **puesto avanzado** (protegido por tus peones, sin peones rivales que lo puedan echar).', hint: 'Está entre tus peones de c4 y e4.' },
        { type: 'move', fen: 'r2q1rk1/pp2bppp/3p4/8/2P1P3/2N2P2/PP4PP/R2Q1RK1 w - - 0 1', moves: ['c3d5'], accept: 'engine', text: 'Lleva el caballo a su puesto avanzado.' },
        { type: 'square', fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/N1P1PN2/PP2BPPP/R1BQK2R w KQ - 0 1', answer: ['a3'], text: 'Toca la **peor pieza** blanca.', hint: 'Caballo en el borde…' },
        { type: 'move', fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/N1P1PN2/PP2BPPP/R1BQK2R w KQ - 0 1', moves: ['a3c2'], accept: 'engine', text: 'Mejora esa pieza o pon el rey a salvo: busca una jugada útil.' },
      ],
      test: [
        { type: 'quiz', text: '¿Qué es un **puesto avanzado**?', options: ['Una casilla protegida por tus peones donde ningún peón rival puede atacarte', 'Cualquier casilla del campo rival', 'La casilla del rey enrocado'], answer: 0 },
        { type: 'quiz', text: 'Un caballo en el borde del tablero…', options: ['Suele ser débil: controla pocas casillas', 'Es la mejor casilla posible', 'No se puede capturar'], answer: 0 },
        { type: 'square', fen: 'r4rk1/pp4pp/2n2p2/2p1p3/4P3/3P1N2/PP3PPP/R4RK1 b - - 0 1', orientation: 'b', answer: ['d4'], text: 'Juegas con negras. Toca la casilla a la que debería ir tu caballo (un puesto avanzado).' },
        { type: 'move', fen: 'r4rk1/pp4pp/2n2p2/2p1p3/4P3/3P1N2/PP3PPP/R4RK1 b - - 0 1', moves: ['c6d4'], accept: 'engine', text: 'Juegas con negras. Lleva el caballo a su puesto avanzado.' },
        { type: 'quiz', text: 'Si no hay ninguna táctica, un buen plan es…', options: ['Mejorar tu peor pieza', 'Mover un peón al azar', 'Sacar el rey al centro'], answer: 0 },
      ],
    },
    {
      id: 'columnas',
      title: 'Columnas abiertas y séptima fila',
      desc: 'Dónde poner las torres.',
      steps: [
        { type: 'info', text: 'Las **torres** necesitan líneas abiertas:\n• Una **columna abierta** no tiene peones: es la autopista de las torres.\n• Una **columna semiabierta** solo tiene peones del rival: presiona sobre ellos.\n• La **séptima fila** (la segunda del rival) es el objetivo: allí la torre ataca peones y encierra al rey.' },
        { type: 'move', fen: 'r4rk1/pp3ppp/4pn2/3p4/3P4/4PN2/PP3PPP/R4RK1 w - - 0 1', moves: ['f1c1'], alts: ['a1c1'], accept: 'engine', text: 'Lleva una torre a la **columna abierta**.', hint: '¿Qué columna no tiene peones?' },
        { type: 'move', fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/2R3K1 w - - 0 1', moves: ['c1c7'], accept: 'engine', text: 'Mete la torre en la **séptima fila**.' },
      ],
      test: [
        { type: 'quiz', text: 'Una columna **abierta** es…', options: ['Una columna sin peones', 'Una columna con un peón tuyo', 'La columna del rey'], answer: 0 },
        { type: 'quiz', text: '¿Por qué es fuerte una torre en la séptima fila?', options: ['Ataca los peones rivales y encierra al rey', 'Porque no se puede capturar', 'Porque protege a tu rey'], answer: 0 },
        { type: 'move', fen: '2r3k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 1', moves: ['d1d7'], accept: 'engine', text: 'Usa la columna abierta para llegar a la séptima.' },
        { type: 'quiz', text: 'En una columna **semiabierta** (solo hay un peón rival) tu torre…', options: ['Presiona ese peón', 'No sirve para nada', 'Debe salir de allí'], answer: 0 },
        { type: 'quiz', text: 'Dos torres en la misma columna (doblarlas)…', options: ['Multiplican su fuerza', 'Se estorban siempre', 'Están prohibidas'], answer: 0 },
      ],
    },
    {
      id: 'peones-estructura',
      title: 'Estructura de peones',
      desc: 'Peones aislados, doblados y pasados.',
      steps: [
        { type: 'info', text: 'Los peones no vuelven atrás, así que sus debilidades son **para siempre**:\n• **Aislado**: sin peones propios en las columnas vecinas. Nadie lo puede defender con peones.\n• **Doblado**: dos peones en la misma columna. Se estorban.\n• **Pasado**: ningún peón rival puede pararlo. ¡Es un tesoro! "Los peones pasados deben avanzar."' },
        { type: 'square', fen: '6k1/pp3ppp/4p3/8/3P4/8/PP3PPP/6K1 w - - 0 1', answer: ['d4'], text: 'Toca el **peón aislado** blanco.' },
        { type: 'square', fen: '6k1/pp3ppp/8/3P4/8/8/PP4PP/6K1 w - - 0 1', answer: ['d5'], text: 'Toca el **peón pasado** blanco.' },
        { type: 'square', fen: '6k1/pp3p1p/5p2/8/8/8/PP3PPP/6K1 w - - 0 1', answer: ['f7', 'f6'], any: true, text: 'Toca un **peón doblado** negro.' },
      ],
      test: [
        { type: 'quiz', text: 'Un peón **aislado** es débil porque…', options: ['Ningún peón propio puede defenderlo', 'No puede avanzar', 'Vale menos de un punto'], answer: 0 },
        { type: 'quiz', text: 'Con un peón **pasado** lo normal es…', options: ['Empujarlo, apoyado por tus piezas', 'Dejarlo quieto siempre', 'Cambiarlo cuanto antes'], answer: 0 },
        { type: 'square', fen: '6k1/p4ppp/8/8/2P5/8/P4PPP/6K1 w - - 0 1', answer: ['c4'], text: 'Toca el **peón pasado** blanco.' },
        { type: 'square', fen: '6k1/pp4pp/8/8/4p3/8/PP3PPP/6K1 b - - 0 1', orientation: 'b', answer: ['e4'], text: 'Juegas con negras. Toca tu **peón aislado**.' },
        { type: 'quiz', text: 'Los peones **doblados**…', options: ['Se estorban y suelen ser una debilidad', 'Son siempre buenos', 'No se pueden capturar'], answer: 0 },
      ],
    },
    {
      id: 'cambios',
      title: 'Cuándo cambiar piezas',
      desc: 'Simplificar con ventaja y el alfil malo.',
      steps: [
        { type: 'info', text: 'Reglas sencillas para los cambios:\n• **Con ventaja de material, cambia piezas** (no peones): cuanto menos material queda, más pesa tu ventaja.\n• Con **menos material**, evita los cambios y busca complicaciones.\n• Cambia tus piezas **malas** por las **buenas** del rival.\n• Un **alfil malo** está bloqueado por sus propios peones (en casillas de su color).' },
        { type: 'move', fen: '3r4/pp2kppp/8/8/8/8/PP3PPP/3R1RK1 w - - 0 1', moves: ['d1d8'], accept: 'engine', text: 'Tienes una torre de más. **Cambia torres** para simplificar.' },
        { type: 'square', fen: '6k1/pp3ppp/3p4/2pPp3/2P1P3/4B3/PP2BPPP/6K1 w - - 0 1', answer: ['e2'], text: 'Toca el **alfil malo** de las blancas (bloqueado por sus propios peones).', hint: 'Mira de qué color son las casillas de tus peones centrales.' },
      ],
      test: [
        { type: 'quiz', text: 'Tienes una torre de ventaja. ¿Te conviene cambiar damas?', options: ['Sí: con menos piezas tu ventaja pesa más', 'No, nunca'], answer: 0 },
        { type: 'quiz', text: 'Vas perdiendo material. ¿Qué te conviene?', options: ['Evitar cambios y buscar complicaciones', 'Cambiar todas las piezas'], answer: 0 },
        { type: 'quiz', text: 'Un **alfil malo** es el que…', options: ['Está bloqueado por sus propios peones', 'Está en el borde', 'Ya se ha cambiado'], answer: 0 },
        { type: 'move', fen: '2r5/pp1k1ppp/8/8/8/8/PP3PPP/2R1R1K1 w - - 0 1', moves: ['c1c8'], accept: 'engine', text: 'Tienes una torre de más. Simplifica.' },
        { type: 'quiz', text: 'Con ventaja de material conviene cambiar…', options: ['Piezas', 'Peones'], answer: 0 },
      ],
    },
  ],
};

export const FINALES2 = {
  id: 'finales2',
  title: 'Finales de torres y peones',
  desc: 'Lucena, Philidor y finales de peones con rey activo.',
  icon: 'flag',
  examSize: 8,
  examPass: 6,
  examPuzzles: { themes: ['rookEndgame', 'pawnEndgame'], min: 900, max: 1400, count: 5, maxMoves: 6 },
  lessons: [
    {
      id: 'lucena',
      puzzles: { themes: ['rookEndgame'], min: 900, max: 1400, count: 2, maxMoves: 6 },
      practiceTheme: 'rookEndgame',
      title: 'Posición de Lucena',
      desc: 'Ganar con torre y peón: construir el puente.',
      steps: [
        { type: 'info', fen: '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', text: 'La **posición de Lucena** es la más importante de los finales de torres: tu rey está delante de tu peón en séptima, el rey rival está **cortado** y la torre rival da jaques por el lado.\n\nLa técnica es **construir el puente**:\n1. Echa al rey rival un poco más lejos con un jaque.\n2. Sube tu torre a la **cuarta fila**.\n3. Sal con el rey; cuando la torre rival dé jaques, **tapa con tu torre** en la cuarta.' },
        { type: 'play', fen: '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', goal: 'promote', maxMoves: 20, text: 'Corona el peón contra el motor (máximo 20 jugadas).', hint: 'Jaque en f1, torre a la cuarta fila y saca el rey.', success: '¡Puente construido y peón coronado!' },
      ],
      test: [
        { type: 'quiz', text: 'En la posición de Lucena, ¿cómo se llama la técnica para ganar?', options: ['Construir el puente', 'La escalera', 'El ahogado'], answer: 0 },
        { type: 'quiz', text: 'Para construir el puente, la torre sube a…', options: ['La cuarta fila, para tapar los jaques', 'La octava fila', 'La columna a'], answer: 0 },
        { type: 'play', fen: '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', goal: 'promote', maxMoves: 20, text: 'Corona el peón (máximo 20 jugadas).' },
      ],
    },
    {
      id: 'philidor',
      puzzles: { themes: ['rookEndgame'], min: 900, max: 1400, count: 2, maxMoves: 6 },
      practiceTheme: 'rookEndgame',
      title: 'Defensa de Philidor',
      desc: 'Aguantar las tablas con torre contra torre y peón.',
      steps: [
        { type: 'info', fen: '4k3/8/r7/4PK2/8/8/8/1R6 b - - 0 1', text: 'Defendiendo torre contra torre y peón, la **defensa de Philidor** hace tablas:\n1. Tu rey delante del peón.\n2. Tu torre en la **tercera fila** (aquí la sexta) para impedir que el rey rival avance.\n3. Cuando el peón avance a esa fila, tu torre se va **atrás del todo** y da jaques desde lejos: el rey rival ya no tiene dónde esconderse.' },
        { type: 'play', fen: '4k3/8/r7/4PK2/8/8/8/1R6 b - - 0 1', goal: 'hold', maxMoves: 12, text: 'Juegas con negras. **Aguanta las tablas** 12 jugadas con la defensa de Philidor.', hint: 'Torre en la sexta fila; si el peón llega a la sexta, torre a la primera y jaques por detrás.', success: '¡Tablas! Has dominado la defensa de Philidor.' },
      ],
      test: [
        { type: 'quiz', text: 'En la defensa de Philidor, tu torre se coloca primero en…', options: ['La tercera fila (desde tu lado)', 'La última fila del rival', 'Delante de tu rey'], answer: 0 },
        { type: 'quiz', text: 'Cuando el peón rival llega a tu tercera fila, la torre…', options: ['Se va atrás del todo para dar jaques desde lejos', 'Se queda quieta', 'Captura el peón aunque pierda la torre'], answer: 0 },
        { type: 'play', fen: '4k3/8/r7/4PK2/8/8/8/1R6 b - - 0 1', goal: 'hold', maxMoves: 10, text: 'Juegas con negras: aguanta las tablas 10 jugadas.' },
      ],
    },
    {
      id: 'finales-peones',
      title: 'Finales de peones: rey activo',
      desc: 'El rey ataca y el peón pasado decide.',
      puzzles: { themes: ['pawnEndgame'], min: 900, max: 1400, count: 3, maxMoves: 6 },
      practiceTheme: 'pawnEndgame',
      steps: [
        { type: 'info', text: 'En los finales de peones:\n• **El rey es una pieza de ataque**: llévalo al centro y hacia los peones rivales.\n• Un **peón pasado alejado** desvía al rey rival, y mientras tu rey se come los peones del otro lado.\n• Cuenta casillas: muchas veces todo depende de quién llega antes (regla del cuadrado, oposición).' },
        P(['pawnEndgame'], 'Puzzle real de **final de peones**.', 'Activa el rey o crea un peón pasado.', 900, 1300),
        P(['rookEndgame'], 'Puzzle real de **final de torres**.', 'Torre activa, rey activo… y vigila los peones pasados.', 900, 1300),
      ],
      test: [
        { type: 'quiz', text: 'En un final de peones, tu rey debe…', options: ['Ir al centro y atacar', 'Quedarse en la esquina', 'Esconderse detrás de los peones'], answer: 0 },
        { type: 'quiz', text: 'Un **peón pasado alejado** es fuerte porque…', options: ['Desvía al rey rival lejos de los otros peones', 'No se puede capturar nunca', 'Corona solo'], answer: 0 },
      ],
    },
  ],
};
