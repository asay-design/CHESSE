#!/usr/bin/env python3
"""Genera app/data/puzzles-aperturas.txt: puzzles de Lichess (CC0) sacados de
partidas de la Escocesa y la Caro-Kann, repartidos por los capítulos del repertorio.

Uso:
    python3 tools/build_opening_puzzles.py ruta/lichess_db_puzzle.csv.zst [--per-chapter 250]

Solo se guardan puzzles que resuelve el bando de tu repertorio (blancas en la
Escocesa, negras en la Caro-Kann) y que salen de las variantes que juegas
(se descartan, por ejemplo, el gambito escocés o la variante Karpov).

Formato (una línea por puzzle, ordenado por rating):
    id|fen|jugadas_uci|rating|indices_de_temas|capitulos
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
OUT = os.path.join(ROOT, "app", "data", "puzzles-aperturas.txt")
SKIP_THEMES = {"oneMove", "short", "long", "veryLong", "master", "masterVsMaster", "superGM"}

# Etiqueta de apertura de Lichess -> capítulos del repertorio (learn/content/lineas.js)
S, C = "Scotch_Game_", "Caro-Kann_Defense_"
CHAPTER_TAGS = {
    "e-clasica": [S + t for t in ("Classical_Variation", "Potter_Variation", "Blumenfeld_Attack", "Paulsen_Attack", "Meitner_Variation")],
    "e-schmidt": [S + t for t in ("Schmidt_Variation", "Mieses_Variation", "Tartakower_Variation")],
    "e-dama": [S + t for t in ("Steinitz_Variation", "Horwitz_Attack", "Fraser_Variation", "Braune_Variation", "Paulsen_Variation", "Vitzthum_Attack", "Cochrane_Variation", "Cochrane-Shumov_Defense")],
    "e-otras": [S + t for t in ("Malaniuk_Variation", "Modern_Defense", "Ghulam-Kassim_Variation", "Benima_Defense", "Romanishin_Variation", "Other_variations")],
    "e-desvios": [S + t for t in ("Lolli_Variation", "Other_variations")],
    "c-avance": [C + "Advance_Variation"],
    "c-avance2": [C + "Advance_Variation"],
    "c-clasica": [C + t for t in ("Classical_Variation", "Main_Line")],
    "c-cambio": [C + "Exchange_Variation"],
    "c-panov": [C + t for t in ("Panov_Attack", "Accelerated_Panov_Attack")],
    "c-sistemas": [C + t for t in ("Two_Knights_Attack", "Breyer_Variation", "Maroczy_Variation", "Other_variations")],
}
SOLVER = {"e": "w", "c": "b"}  # bando que resuelve: el de tu repertorio
TAG_CHAPTERS = defaultdict(list)
for ch, tags in CHAPTER_TAGS.items():
    for t in tags:
        TAG_CHAPTERS[t].append(ch)


def open_csv(path):
    if path.endswith(".zst"):
        try:
            import zstandard  # type: ignore
            return io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(open(path, "rb")), encoding="utf-8")
        except ImportError:
            if not shutil.which("zstd"):
                sys.exit("Necesitas `pip install zstandard` o el comando `zstd` (sudo apt install zstd)")
            proc = subprocess.Popen(["zstd", "-dc", path], stdout=subprocess.PIPE)
            return io.TextIOWrapper(proc.stdout, encoding="utf-8")
    return open(path, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--per-chapter", type=int, default=250)
    ap.add_argument("--min", type=int, default=600)
    ap.add_argument("--max", type=int, default=2100)
    args = ap.parse_args()

    by_chapter = defaultdict(list)
    with open_csv(args.source) as fh:
        for row in csv.DictReader(fh):
            tags = (row.get("OpeningTags") or "").split()
            if len(tags) < 2 or tags[1] not in TAG_CHAPTERS:
                continue
            try:
                rating, rd, pop, plays = int(row["Rating"]), int(row["RatingDeviation"]), int(row["Popularity"]), int(row["NbPlays"])
            except (KeyError, ValueError, TypeError):
                continue
            if rd > 90 or pop < 80 or plays < 100 or not args.min <= rating <= args.max:
                continue
            solver = "b" if row["FEN"].split()[1] == "w" else "w"  # el FEN es antes de la jugada del rival
            themes = [t for t in row["Themes"].split() if t not in SKIP_THEMES]
            for ch in TAG_CHAPTERS[tags[1]]:
                if SOLVER[ch[0]] == solver:
                    by_chapter[ch].append((hashlib.md5(row["PuzzleId"].encode()).hexdigest(), row["PuzzleId"], row["FEN"], row["Moves"], rating, themes))

    chosen = {}
    for ch, items in by_chapter.items():
        items.sort()  # orden pseudoaleatorio pero estable
        # reparto uniforme por tramos de 100 puntos para tener de todos los niveles
        buckets = defaultdict(list)
        for it in items:
            buckets[it[4] // 100].append(it)
        per = max(1, args.per_chapter // max(1, len(buckets)))
        picked = [it for b in sorted(buckets) for it in buckets[b][:per]]
        rest = [it for b in sorted(buckets) for it in buckets[b][per:]]
        picked += rest[: max(0, args.per_chapter - len(picked))]
        for it in picked:
            chosen.setdefault(it[1], [it, []])[1].append(ch)
        print(f"{ch}: {len(items)} disponibles, {len(picked)} elegidos", file=sys.stderr)

    rows = sorted(chosen.values(), key=lambda x: x[0][4])
    theme_list = sorted({t for it, _ in rows for t in it[5]})
    tidx = {t: i for i, t in enumerate(theme_list)}
    with open(OUT, "w", encoding="utf-8") as out:
        out.write("#temas|" + ",".join(theme_list) + "\n")
        for (_, pid, fen, moves, rating, themes), chs in rows:
            out.write(f"{pid}|{fen}|{moves}|{rating}|{','.join(str(tidx[t]) for t in themes)}|{','.join(chs)}\n")
    print(f"escritos {len(rows)} puzzles en {OUT} ({os.path.getsize(OUT) / 1e3:.0f} KB)", file=sys.stderr)


if __name__ == "__main__":
    main()
