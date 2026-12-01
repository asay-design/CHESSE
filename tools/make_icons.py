#!/usr/bin/env python3
"""Dibuja el icono de CHESSE (una cuña de queso) en SVG y PNG 192/512, sin dependencias.

Las formas se definen una sola vez (en coordenadas 0..64) y se usan para el SVG
y para rasterizar los PNG con supermuestreo.
"""
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "app", "assets")

BG = "#2f6f69"          # turquesa apagado
TOP = "#f8ecc0"         # cara superior (amarillo pastel claro)
FRONT = "#f2d67f"       # cara frontal
SIDE = "#e3bf5e"        # lateral (corteza)
HOLE = "#d1a949"        # agujeros
HOLE_TOP = "#e8cf86"

TIP = (11, 33)
P1 = (43, 17)           # esquina trasera izquierda (arriba)
P2 = (53, 24)           # esquina trasera derecha (arriba)
B2 = (53, 45)           # abajo derecha
B1 = (11, 47)           # abajo, punta

FRONT_FACE = [TIP, P2, B2, B1]
TOP_FACE = [TIP, P1, P2]
SIDE_FACE = [P1, (P1[0], P1[1] + 4), P2]  # pequeño bisel trasero

# (cx, cy, rx, ry, color, cara donde recortar)
HOLES = [
    (21, 40, 3.6, 3.6, HOLE, FRONT_FACE),
    (35, 36.5, 4.6, 4.6, HOLE, FRONT_FACE),
    (46, 41, 2.6, 2.6, HOLE, FRONT_FACE),
    (28, 44.5, 2.0, 2.0, HOLE, FRONT_FACE),
    (33, 25, 3.2, 1.5, HOLE_TOP, TOP_FACE),
    (42, 22, 1.8, 0.9, HOLE_TOP, TOP_FACE),
]


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def in_poly(x, y, pts):
    inside = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def in_round_rect(x, y, r=14):
    cx = min(max(x, r), 64 - r)
    cy = min(max(y, r), 64 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def color_at(x, y, maskable=False):
    if not maskable and not in_round_rect(x, y):
        return None
    c = BG
    for face, col in ((SIDE_FACE, SIDE), (TOP_FACE, TOP), (FRONT_FACE, FRONT)):
        if in_poly(x, y, face):
            c = col
    for cx, cy, rx, ry, col, clip in HOLES:
        if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 and in_poly(x, y, clip):
            c = col
    return c


def png(size, path, maskable=False):
    ss = 3
    cache = {}
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    x = (px + (sx + 0.5) / ss) * 64 / size
                    y = (py + (sy + 0.5) / ss) * 64 / size
                    c = color_at(x, y, maskable)
                    if c is None:
                        continue
                    rgb = cache.get(c) or cache.setdefault(c, hexrgb(c))
                    acc[0] += rgb[0]; acc[1] += rgb[1]; acc[2] += rgb[2]; acc[3] += 255
            if acc[3]:
                k = acc[3] / 255
                row += bytes([int(acc[0] / k), int(acc[1] / k), int(acc[2] / k), acc[3] // (ss * ss)])
            else:
                row += bytes(4)
        rows.append(bytes(row))

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)))
        f.write(chunk(b"IDAT", zlib.compress(b"".join(rows), 9)))
        f.write(chunk(b"IEND", b""))


def svg():
    pts = lambda p: " ".join(f"{x},{y}" for x, y in p)  # noqa: E731
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
           f'  <rect width="64" height="64" rx="14" fill="{BG}"/>',
           '  <defs>',
           f'    <clipPath id="f"><polygon points="{pts(FRONT_FACE)}"/></clipPath>',
           f'    <clipPath id="t"><polygon points="{pts(TOP_FACE)}"/></clipPath>',
           '  </defs>',
           f'  <polygon points="{pts(SIDE_FACE)}" fill="{SIDE}"/>',
           f'  <polygon points="{pts(TOP_FACE)}" fill="{TOP}"/>',
           f'  <polygon points="{pts(FRONT_FACE)}" fill="{FRONT}"/>']
    for cx, cy, rx, ry, col, clip in HOLES:
        cid = "f" if clip is FRONT_FACE else "t"
        out.append(f'  <ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{col}" clip-path="url(#{cid})"/>')
    out.append("</svg>")
    with open(os.path.join(ASSETS, "icon.svg"), "w") as f:
        f.write("\n".join(out) + "\n")


svg()
for s in (192, 512):
    png(s, os.path.join(ASSETS, f"icon-{s}.png"))
png(512, os.path.join(ASSETS, "icon-maskable.png"), maskable=True)
print("iconos generados")
