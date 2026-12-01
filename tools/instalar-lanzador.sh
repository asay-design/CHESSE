#!/usr/bin/env bash
# Añade CHESSE al menú de aplicaciones de Linux (sin root).
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$HOME/.local/share/applications/chesse.desktop"
mkdir -p "$(dirname "$DEST")"
cat > "$DEST" <<EOF
[Desktop Entry]
Type=Application
Name=CHESSE
Comment=Ajedrez sin conexión: bot, análisis y puzzles
Exec=python3 "$DIR/serve.py"
Icon=$DIR/app/assets/icon-512.png
Terminal=false
Categories=Game;BoardGame;
EOF
chmod +x "$DEST"
echo "Lanzador instalado en $DEST"
echo "Búscalo como 'CHESSE' en el menú de aplicaciones."
