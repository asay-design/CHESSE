#!/usr/bin/env python3
"""Genera app/data/puzzles.txt a partir de la base de puzzles de Lichess (CC0).

Uso:
    python3 tools/build_puzzles.py ruta/lichess_db_puzzle.csv.zst [--per-bucket 1600]

La base se descarga de https://database.lichess.org/#puzzles
Para descomprimir usa el módulo `zstandard` si está instalado, o el comando `zstd`.

Formato de salida (una línea por puzzle, ordenado por rating):
    id|fen|jugadas_uci|rating|indices_de_temas
La primera línea es la lista de temas: #temas|tema0,tema1,...
"""
import argparse
import csv
import hashlib
import io
import os
import shutil
import subprocess
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "app", "data", "puzzles.txt")

# Temas que no aportan nada al jugador (metadatos de longitud, etc.)
SKIP_THEMES = {"oneMove", "short", "long", "veryLong", "master", "masterVsMaster", "superGM"}


def open_csv(path):
    if path.endswith(".zst"):
        try:
            import zstandard  # type: ignore
            fh = open(path, "rb")
            reader = zstandard.ZstdDecompressor().stream_reader(fh)
            return io.TextIOWrapper(reader, encoding="utf-8")
        except ImportError:
            if not shutil.which("zstd"):
                sys.exit("Necesitas `pip install zstandard` o el comando `zstd` (sudo apt install zstd)")
            proc = subprocess.Popen(["zstd", "-dc", path], stdout=subprocess.PIPE)
            return io.TextIOWrapper(proc.stdout, encoding="utf-8")
    return open(path, encoding="utf-8")


def stable_rank(pid):
    return hashlib.md5(pid.encode()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--per-bucket", type=int, default=1600,
                    help="puzzles por tramo de 100 puntos de rating")
    args = ap.parse_args()

    buckets = defaultdict(list)
    seen = 0
    with open_csv(args.source) as fh:
        for row in csv.DictReader(fh):
            seen += 1
            try:
                rating = int(row["Rating"])
                rd = int(row["RatingDeviation"])
                pop = int(row["Popularity"])
                plays = int(row["NbPlays"])
            except (KeyError, ValueError, TypeError):  # fila incompleta
                continue
            if rd > 90 or pop < 85 or plays < 250:
                continue
            b = max(4, min(30, rating // 100))
            themes = [t for t in row["Themes"].split() if t not in SKIP_THEMES]
            buckets[b].append((stable_rank(row["PuzzleId"]), row["PuzzleId"], row["FEN"],
                               row["Moves"], rating, themes))
    print(f"leídos {seen} puzzles", file=sys.stderr)

    chosen = []
    for b in sorted(buckets):
        items = sorted(buckets[b])  # orden pseudoaleatorio pero estable
        # garantiza variedad de temas: primero un cupo por tema, luego relleno
        per_theme = defaultdict(int)
        picked, rest = [], []
        cap = max(20, args.per_bucket // 25)
        for it in items:
            if any(per_theme[t] < cap for t in it[5]) and len(picked) < args.per_bucket:
                picked.append(it)
                for t in it[5]:
                    per_theme[t] += 1
            else:
                rest.append(it)
        picked += rest[: max(0, args.per_bucket - len(picked))]
        chosen += picked

    chosen.sort(key=lambda it: it[4])
    theme_list = sorted({t for it in chosen for t in it[5]})
    tidx = {t: i for i, t in enumerate(theme_list)}
    with open(OUT, "w", encoding="utf-8") as out:
        out.write("#temas|" + ",".join(theme_list) + "\n")
        for _, pid, fen, moves, rating, themes in chosen:
            out.write(f"{pid}|{fen}|{moves}|{rating}|{','.join(str(tidx[t]) for t in themes)}\n")
    print(f"escritos {len(chosen)} puzzles en {OUT} ({os.path.getsize(OUT)/1e6:.1f} MB)", file=sys.stderr)


if __name__ == "__main__":
    main()
