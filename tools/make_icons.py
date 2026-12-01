#!/usr/bin/env python3
"""Genera app/assets/icon-192.png e icon-512.png (mismo dibujo que icon.svg) sin dependencias."""
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG = (0x7F, 0xB0, 0x4A)
FG = (0x10, 0x20, 0x0A)


def inside(x, y):
    """Coordenadas en el espacio 0..64 del SVG."""
    if (x - 32) ** 2 + (y - 17) ** 2 <= 64:  # cabeza
        return True
    if 27 <= y <= 30 and 25 <= x <= 39:  # collar
        return True
    if 30 <= y <= 46:  # cuerpo trapezoidal: de 28..36 a 24..40
        t = (y - 30) / 16
        return 28 - 4 * t <= x <= 36 + 4 * t
    if 46 <= y <= 53 and 17 <= x <= 47:  # base
        return True
    return False


def rounded(x, y, r=14):
    cx = min(max(x, r), 64 - r)
    cy = min(max(y, r), 64 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def png(size, path):
    ss = 3  # supermuestreo para suavizar bordes
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    x = (px + (sx + 0.5) / ss) * 64 / size
                    y = (py + (sy + 0.5) / ss) * 64 / size
                    if not rounded(x, y):
                        continue
                    c = FG if inside(x, y) else BG
                    acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; acc[3] += 255
            n = ss * ss
            a = acc[3] // n
            if a:
                k = acc[3] / 255
                row += bytes([int(acc[0] / k), int(acc[1] / k), int(acc[2] / k), a])
            else:
                row += bytes([0, 0, 0, 0])
        rows.append(bytes(row))
    raw = zlib.compress(b"".join(rows), 9)

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)))
        f.write(chunk(b"IDAT", raw))
        f.write(chunk(b"IEND", b""))


for s in (192, 512):
    png(s, os.path.join(ROOT, "app", "assets", f"icon-{s}.png"))
print("iconos generados")
