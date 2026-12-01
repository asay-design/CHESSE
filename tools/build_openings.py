#!/usr/bin/env python3
"""Genera app/data/openings.json desde el repositorio chess-openings de Lichess (CC0).

Uso:
    python3 tools/build_openings.py a.tsv b.tsv c.tsv d.tsv e.tsv
    (o un único fichero con todos concatenados)

Fuente: https://github.com/lichess-org/chess-openings
Salida: lista de [eco, nombre, "e4 e5 Nf3 ..."] con las jugadas en SAN sin números.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "app", "data", "openings.json")


def main():
    rows = []
    for path in sys.argv[1:]:
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                parts = line.rstrip("\n").split("\t")
                if len(parts) < 3 or parts[0] == "eco":
                    continue
                eco, name, pgn = parts[:3]
                sans = [t for t in pgn.split() if not re.match(r"^\d+\.+$", t)]
                rows.append([eco, name, " ".join(sans)])
    rows.sort(key=lambda r: (len(r[2]), r[2]))
    with open(OUT, "w", encoding="utf-8") as out:
        json.dump(rows, out, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(rows)} aperturas -> {OUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
