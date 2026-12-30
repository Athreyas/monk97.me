#!/usr/bin/env python3
"""reading-time.py — how long each piece takes to read, beside it in the list and at its top,
and all of them together at the head of the writing page.

    python3 scripts/reading-time.py            # write it into the pages
    python3 scripts/reading-time.py --check    # only say which pages are behind

Counted from the words of the piece itself, commands included, at 220 a minute and to the
nearest minute. Drawings don't count. The total is the sum of the minutes shown, so it adds up.
Run it after any change to a piece's words.
"""
import html, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'sites/root'
LIST = ROOT / 'writing/index.html'
PACE = 220

def minutes(page):
    body = re.search(r'<article\b.*?</article>', page, re.S)[0]
    body = re.sub(r'<(svg|script|style)\b.*?</\1>', ' ', body, flags=re.S)
    return max(1, int(len(html.unescape(re.sub(r'<[^>]+>', ' ', body)).split()) / PACE + .5))

behind = []
def put(path, before, after):
    if before == after: return
    behind.append(path.relative_to(ROOT.parent.parent))
    if '--check' not in sys.argv: path.write_text(after)

before = listing = LIST.read_text()
total = count = 0
for link in re.findall(r'<a class="row" href="([^"]+)"', listing):
    path = ROOT / (link.lstrip('/') + '.html')
    page = path.read_text()
    n = minutes(page); total += n; count += 1

    clean = re.sub(r'\s*<span class="mins">[^<]*</span>', '', page)
    done, k = re.subn(r'(<div class="meta">\s*<span>[^<]*</span>)', rf'\1\n<span class="mins">{n} min read</span>', clean, count=1)
    assert k == 1, f'{path}: no <div class="meta"> to put it in'
    put(path, page, done)

    row = re.compile(rf'(<a class="row" href="{re.escape(link)}">(?:(?!</a>).)*?)(?:<span class="mins">[^<]*</span>)?(<time>)', re.S)
    listing, k = row.subn(rf'\1<span class="mins">{n} min</span>\2', listing)
    assert k == 1, f'{link}: no row with a <time>'

long = f'{total // 60} h {total % 60} min' if total >= 60 else f'{total} min'
listing = re.sub(r'<p class="total">.*?</p>', '', listing)
listing, k = re.subn(r'(<div class="top">.*?</p>)', rf'\1<p class="total"><b>{long}</b> to read all {count}</p>', listing, count=1, flags=re.S)
assert k == 1, 'no <div class="top"> on the writing page'
put(LIST, before, listing)

print(f'{count} pieces, {long}')
if '--check' in sys.argv and behind:
    print('behind:', *behind); sys.exit(1)
print(f'{len(behind)} file(s) updated' if behind else 'reading times are up to date')
