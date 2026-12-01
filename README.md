# CHESSE ♟

Ajedrez personal, gratuito y **sin conexión**, para el ordenador y el móvil Android:

- **Juega contra un bot** de 12 niveles (de ~400 a 3000+ Elo), con reloj, deshacer y guardado automático.
- **Análisis post-partida** al estilo de chess.com: precisión, gráfica de evaluación, jugadas clasificadas (brillante, mejor, imprecisión, error grave…), momentos clave y botón **Reintentar**.
- **Profesor local**: explica cada jugada en español ("deja el alfil de c4 sin defensa…", "había mate en 2…", "era un ataque doble…") y te recomienda qué temas practicar. **No usa ninguna IA ni internet**: todo sale de Stockfish y de reglas de ajedrez.
- **Puzzles**: 39.000 puzzles de Lichess (de 400 a 2900), rating Glicko-2, ruta por temas con tu % de acierto, **repaso con repetición espaciada** (incluye los errores de tus propias partidas) y **contrarreloj**.

Todo se ejecuta en el dispositivo: el motor es Stockfish 19 compilado a WebAssembly, y los datos se guardan en el navegador (IndexedDB).

---

## Cómo usarla en el ordenador

Solo necesitas Python 3 (ya viene en Ubuntu) y un navegador.

```bash
python3 serve.py
```

Se abre `http://localhost:8765` en el navegador. Deja la terminal abierta mientras juegas (`Ctrl+C` para cerrar).

**Para tenerla como una app más:**

- En el menú de aplicaciones de Linux: ejecuta una vez `tools/instalar-lanzador.sh`. Aparecerá "CHESSE" en el menú.
- En una ventana propia: en Chrome, Chromium o Edge, pulsa el icono **Instalar** de la barra de direcciones. Firefox no instala apps web en Linux, pero funciona igual en una pestaña.

## Cómo usarla en el móvil (Android)

La app es una **PWA**: Chrome la instala como una app normal (icono, pantalla completa) y después funciona **sin conexión**. Para instalarla, el móvil tiene que abrirla una vez desde una dirección segura (`https://` o `localhost`). Hay tres formas:

### Opción A: GitHub Pages (la más cómoda)

1. Sube este repositorio a GitHub (gratis) y activa **Settings → Pages**. Elige la rama `main` y la carpeta `/ (root)`. La app quedará en `https://TU-USUARIO.github.io/CHESSE/app/`.
2. Abre esa dirección en Chrome para Android, menú ⋮ → **Instalar aplicación** (o "Añadir a pantalla de inicio").
3. Ya está. A partir de aquí funciona en modo avión. Tus datos siguen solo en el móvil: GitHub solo sirve los ficheros.

### Opción B: 100 % local con Termux (sin subir nada a internet)

1. Instala **Termux** desde F-Droid y copia la carpeta del proyecto al móvil (por USB, por ejemplo a `Descargas/CHESSE`).
2. En Termux:
   ```bash
   pkg install python
   termux-setup-storage
   cd ~/storage/downloads/CHESSE
   python serve.py --no-browser
   ```
3. Abre `http://localhost:8765` en Chrome y pulsa ⋮ → **Instalar aplicación**.
4. Tras la primera carga ya no hace falta Termux: la app instalada funciona sola, sin conexión.

### Opción C: prueba rápida por Wi-Fi (sin modo offline)

En el ordenador ejecuta `python3 serve.py --lan` y abre en el móvil la dirección que aparece (`http://192.168.x.x:8765`), con los dos en la misma Wi-Fi. Funciona todo, pero no se puede instalar ni usar sin conexión, porque no es una dirección segura.

### Pasar el progreso entre ordenador y móvil

Cada dispositivo guarda sus propios datos. Para moverlos, usa **Ajustes → Copia de seguridad → Exportar**, que genera un `.json`, y luego **Importar** en el otro dispositivo.

---

## Qué hay dentro

| Fase | Funcionalidad | Dónde |
|---|---|---|
| 1. Bot | 12 niveles. Los bajos usan MultiPV y eligen jugadas "humanas" ponderadas por pérdida, con algún despiste. Los altos usan `UCI_LimitStrength`/`UCI_Elo`. Reloj (3+2 a 30 min), deshacer, tablas, rendirse, revancha y PGN. | `app/js/bot.js`, `app/js/views/play.js` |
| 2. Análisis | Stockfish evalúa cada posición (profundidad configurable, MultiPV 2). La evaluación se convierte en probabilidad de ganar (fórmula de Lichess). Cada jugada se clasifica y se calcula la precisión por jugador y por fase. Incluye gráfica, momentos clave, reintentar, explorar variantes con el motor en vivo e importar PGN de Lichess o chess.com. | `app/js/analysis.js`, `app/js/views/analysis.js` |
| 2. Profesor | Reglas sobre las líneas del motor: mates perdidos o permitidos, material colgado (con el balance de la secuencia de capturas), ataques dobles, ocasiones perdidas, castigar errores del rival y principios de apertura. Al final resume qué practicar y enlaza a los puzzles de ese tema. | `app/js/teacher.js` |
| 3. Puzzles | Rating Glicko-2, selección según tu nivel y la dificultad elegida, 60+ temas agrupados (fundamentos, tácticas, mates, finales), repaso espaciado (1, 3, 7, 16 y 35 días), contrarreloj y racha diaria. | `app/js/puzzles.js`, `app/js/views/puzzles.js` |

**Notación:** española (C, A, T, D, R) por defecto. En Ajustes puedes cambiar a figurines o a la inglesa.

### Estructura

```
serve.py                 servidor local (solo biblioteca estándar)
app/                     la app (HTML + JS sin compilación)
  index.html, sw.js, manifest.webmanifest
  js/                    lógica (motor, tablero, bot, análisis, profesor, puzzles)
  js/views/              pantallas
  vendor/stockfish/      Stockfish 19 lite (WASM, un hilo, 1,8 MB)
  vendor/chessjs/        reglas del ajedrez
  data/puzzles.txt       39k puzzles (generado)
  data/openings.json     3.865 aperturas ECO (generado)
tools/                   scripts para regenerar datos e iconos
```

No hay paso de compilación: editas un `.js` y recargas la página.

### Regenerar los datos

```bash
# Puzzles (base de Lichess, ~300 MB comprimida):
curl -LO https://database.lichess.org/lichess_db_puzzle.csv.zst
python3 tools/build_puzzles.py lichess_db_puzzle.csv.zst --per-bucket 1600   # necesita `zstd` o `pip install zstandard`

# Aperturas:
for f in a b c d e; do curl -sLO https://raw.githubusercontent.com/lichess-org/chess-openings/master/$f.tsv; done
python3 tools/build_openings.py a.tsv b.tsv c.tsv d.tsv e.tsv
```

Si cambias ficheros pesados (puzzles, motor), sube `VERSION` en `app/sw.js` para que los dispositivos instalados los descarguen otra vez. El código (`.js`/`.css`/`.html`) se actualiza solo cuando hay conexión.

---

## Decisiones

- **PWA en vez de Flutter.** Un mismo código sirve para el ordenador y Android, no requiere SDKs (Android Studio, NDK, compiladores) y se prueba con recargar la página. Si algún día quieres un APK de verdad, esta misma carpeta se puede empaquetar con Capacitor.
- **Stockfish "lite" de un hilo.** Pesa 1,8 MB, no necesita cabeceras especiales del servidor y, aun así, juega muy por encima de cualquier humano. Al nivel máximo y en el análisis es más que suficiente.
- **Profesor sin LLM.** Las explicaciones se generan con reglas verificadas por el motor, así que nunca se inventan jugadas. Más adelante se podría añadir, como opción, un modelo pequeño local que redacte los textos.

## Próximos pasos (fases 4 y 5)

- Entrenador de aperturas con árbol de repertorio y repetición espaciada, a partir de `openings.json`.
- Currículo estructurado: lecciones cortas por niveles (fundamentos, tácticas, finales básicos) que enlazan con los temas de puzzles.

## Licencias

- CHESSE: GPLv3 (ver `LICENSE`), obligatoria por incluir Stockfish.
- [Stockfish](https://stockfishchess.org) 19 (GPLv3), en la versión WebAssembly de [stockfish.js](https://github.com/nmrugg/stockfish.js).
- [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause).
- Puzzles y aperturas: [base de datos de Lichess](https://database.lichess.org) y [chess-openings](https://github.com/lichess-org/chess-openings) (CC0).
- Piezas "cburnett" de Colin M.L. Burnett (CC BY-SA 3.0), tomadas de Lichess.
