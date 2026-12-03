#!/usr/bin/env python3
"""Genera app/data/popularidad.json: lo que más se juega en cada variante de tu
repertorio, contado en la base de puzzles de Lichess (CC0).

Cada puzzle de Lichess sale de una partida real y lleva la etiqueta de su
apertura (familia y variante, p. ej. «Scotch_Game_Classical_Variation»). Contar
puzzles por variante da una idea de cuánto se juega cada una en Lichess. El
explorador de aperturas de Lichess pide iniciar sesión, así que esta es la
fuente sin cuenta.

Uso:
    python3 tools/build_popularity.py ruta/lichess_db_puzzle.csv.zst

Salida: [{"name": "Scotch Game: Classical Variation", "san": "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5", "n": 1234}, …]
(san = jugadas que definen la variante, sacadas de app/data/openings.json).
"""
import csv
import io
import json
import os
import shutil
import subprocess
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "app", "data", "popularidad.json")
OPENINGS = os.path.join(ROOT, "app", "data", "openings.json")
FAMILIES = ("Scotch Game", "Caro-Kann Defense")


def tag_of(name):
    """«Scotch Game: Classical Variation, Blumenfeld Attack» → «Scotch_Game_Classical_Variation»."""
    fam, _, var = name.partition(": ")
    var = var.split(", ")[0]
    t = fam if not var else fam + " " + var
    return t.replace(" ", "_").replace("'", "")


def open_csv(path):
    if path.endswith(".zst"):
        if not shutil.which("zstd"):
            sys.exit("Necesitas el comando `zstd` (sudo apt install zstd)")
        proc = subprocess.Popen(["zstd", "-dc", path], stdout=subprocess.PIPE)
        return io.TextIOWrapper(proc.stdout, encoding="utf-8")
    return open(path, encoding="utf-8")


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    counts = Counter()
    for row in csv.DictReader(open_csv(sys.argv[1])):
        for t in (row.get("OpeningTags") or "").split():
            if t.startswith("Scotch_Game") or t.startswith("Caro-Kann_Defense"):
                counts[t] += 1
    # jugadas que definen cada variante: la entrada más corta con esa etiqueta
    best = {}
    for eco, name, san in json.load(open(OPENINGS, encoding="utf-8")):
        if not name.startswith(FAMILIES):
            continue
        t = tag_of(name)
        if t not in best or len(san.split()) < len(best[t]["san"].split()):
            best[t] = {"name": name.split(", ")[0], "san": san, "n": counts.get(t, 0)}
    out = sorted((v for v in best.values() if v["n"]), key=lambda v: -v["n"])
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=0)
    print(f"{len(out)} variantes → {OUT}")
    for v in out[:12]:
        print(f"  {v['n']:6d}  {v['name']}  ({v['san']})")


if __name__ == "__main__":
    main()
