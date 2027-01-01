#!/usr/bin/env python3
"""Draw the site icon in the sizes browsers ask for, from one drawing.

sites/root/assets/favicon.svg is the drawing: a monk on a 13 by 13 grid. Some
browsers don't take an SVG, and iPhones want a square picture for the home
screen, so this writes, for both sites:

  favicon.ico                  16, 32 and 48 px, also asked for without a link
  assets/apple-touch-icon.png  180 px, full square: the phone rounds it itself
  assets/favicon.svg           the drawing, copied for lab.monk97.me

and the first two again in deploy/names/icons, for resume, writing and
projects.monk97.me. Those names have no page that could link to an icon, so
browsers and phones ask each of them for one under the usual addresses.

Run it after a change to the drawing, before stamp-assets.py. With --check it
only compares and exits non-zero if a file is out of date.
"""
import pathlib, re, struct, sys, zlib

ROOT, LAB, NAMES = pathlib.Path('sites/root'), pathlib.Path('sites/lab'), pathlib.Path('deploy/names/icons')
SVG = ROOT / 'assets/favicon.svg'
GRID, FINE = 13, 8                       # squares a side; steps per pixel at the rounded corners


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def read(svg):
    """The background color and {(x, y): color} for every filled square."""
    back = re.search(r'<rect[^>]*fill="(#[0-9a-f]{6})"', svg).group(1)
    cells = {}
    for tag in re.findall(r'<path[^>]*>', svg):
        fill = rgb(re.search(r'fill="(#[0-9a-f]{6})"', tag).group(1))
        d = re.search(r' d="([^"]+)"', tag).group(1)
        runs = re.findall(r'M(\d+) (\d+)h(\d+)v1h-\3z', d)
        if ''.join('M%s %sh%sv1h-%sz' % (x, y, w, w) for x, y, w in runs) != d:
            sys.exit(f'{SVG}: a shape that is not a row of squares')
        for x, y, w in runs:
            for i in range(int(w)):
                cells[int(x) + i, int(y)] = fill
    return rgb(back), cells


def draw(back, cells, size, step, radius):
    """RGBA rows: the monk with step px a square, centered on a rounded tile."""
    gap = (size - GRID * step) // 2

    def cover(px, py):                    # how much of this pixel is inside the tile
        if not radius or radius <= px < size - radius or radius <= py < size - radius:
            return 255
        inside = 0
        for i in range(FINE):
            for j in range(FINE):
                x, y = px + (i + .5) / FINE, py + (j + .5) / FINE
                dx, dy = max(radius - x, x - size + radius, 0), max(radius - y, y - size + radius, 0)
                inside += dx * dx + dy * dy <= radius * radius
        return round(255 * inside / FINE ** 2)

    return [b''.join(bytes((*cells.get(((x - gap) // step, (y - gap) // step), back), cover(x, y)))
                     for x in range(size)) for y in range(size)]


def png(rows, alpha=True):
    size = len(rows)
    if not alpha:
        rows = [b''.join(r[i:i + 3] for i in range(0, len(r), 4)) for r in rows]
    part = lambda t, b: struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b))
    return (b'\x89PNG\r\n\x1a\n'
            + part(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6 if alpha else 2, 0, 0, 0))
            + part(b'IDAT', zlib.compress(b''.join(b'\0' + r for r in rows), 9))
            + part(b'IEND', b''))


def ico(pictures):
    head, body, at = struct.pack('<HHH', 0, 1, len(pictures)), b'', 6 + 16 * len(pictures)
    for size, p in pictures:
        head += struct.pack('<BBBBHHII', size, size, 0, 0, 1, 32, len(p), at + len(body))
        body += p
    return head + body


def pixels(data):
    """What a file shows. Two zlibs can pack the same picture differently, so
    the bytes alone can't say if a file is out of date."""
    if data[:4] == b'\0\0\1\0':
        n = struct.unpack_from('<H', data, 4)[0]
        spots = [struct.unpack_from('<II', data, 6 + 16 * i + 8) for i in range(n)]
        return [pixels(data[at:at + size]) for size, at in spots]
    if data[:4] != b'\x89PNG':
        return data
    at, packed = 8, b''
    while at < len(data):
        n, = struct.unpack_from('>I', data, at)
        if data[at + 4:at + 8] == b'IHDR':
            head = data[at + 8:at + 8 + n]
        if data[at + 4:at + 8] == b'IDAT':
            packed += data[at + 8:at + 8 + n]
        at += n + 12
    try:
        return head, zlib.decompress(packed)
    except zlib.error:                    # a damaged file is out of date too
        return None


back, cells = read(SVG.read_text())
icon = ico([(s, png(draw(back, cells, s, k, s / 5))) for s, k in ((16, 1), (32, 2), (48, 3))])
touch = png(draw(back, cells, 180, 10, 0), alpha=False)

check, stale = '--check' in sys.argv, 0
SITE = (('favicon.ico', icon), ('assets/apple-touch-icon.png', touch), ('assets/favicon.svg', SVG.read_bytes()))
ALONE = (('favicon.ico', icon), ('apple-touch-icon.png', touch), ('apple-touch-icon-precomposed.png', touch))
for site, files in ((ROOT, SITE), (LAB, SITE), (NAMES, ALONE)):
    for name, data in files:
        f = site / name
        if f.exists() and pixels(f.read_bytes()) == pixels(data):
            continue
        stale += 1
        if check:
            print(f'  out of date: {f}')
        else:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(data)
            print(f'  wrote {f}')
print('icons are up to date' if not stale else f'{stale} icon(s) ' + ('out of date' if check else 'written'))
sys.exit(1 if check and stale else 0)
